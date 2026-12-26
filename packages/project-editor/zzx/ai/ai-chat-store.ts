import * as crypto from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import {
    action,
    makeObservable,
    observable,
    reaction,
    runInAction
} from "mobx";

import type { ProjectStore } from "project-editor/store";

import { getAiProviderConfig, isAiProviderUsable } from "./ai-config";
import { runAiConversation, type AiMessage } from "./ai-client";
import {
    executeAiTool,
    getAiSystemPrompt,
    getAiToolDefs,
    runWithUndoTransaction
} from "./ai-tools";
import { getCurrentFlow, getFlowName } from "./ai-current-flow";
import {
    getProjectConventions,
    getZzxKnowledge
} from "./ai-knowledge";
import {
    type AiChatEntry,
    type AiSession,
    type AiViewCommand,
    type AiViewState
} from "./ai-view-types";

////////////////////////////////////////////////////////////////////////////////
// AI 会话控制器：握着工程和模型请求，状态推给浮动窗口。
// 会话按页面分；切页面时把上一页的会话压成一条摘要，不额外调模型。
////////////////////////////////////////////////////////////////////////////////

const PROJECT_LEVEL_KEY = "__project__";

/** 请求里原文保留的最近几条消息，更早的裁剪 */
const VERBATIM_TAIL = 6;
/** 旧工具结果保留的字符数 */
const TOOL_RESULT_KEEP = 160;
/** 压缩后保留的最初请求字符数 */
const FIRST_REQUEST_KEEP = 300;
/** 压缩后保留的最后一轮结论字符数 */
const DIGEST_KEEP = 600;

function getIpc(): any {
    try {
        return require("electron").ipcRenderer;
    } catch (err) {
        return undefined;
    }
}

function blockText(block: any): string {
    if (!block) return "";
    if (typeof block == "string") return block;
    if (block.type == "text") return block.text || "";
    if (block.type == "tool_result") {
        return typeof block.content == "string" ? block.content : "";
    }
    return "";
}

function messageText(message: AiMessage | undefined): string {
    if (!message) return "";
    if (typeof message.content == "string") return message.content;
    if (!Array.isArray(message.content)) return "";
    return message.content.map(blockText).join("");
}

function countToolResults(messages: AiMessage[]): number {
    let count = 0;
    for (const message of messages) {
        if (!Array.isArray(message.content)) continue;
        for (const block of message.content) {
            if (block?.type == "tool_result") count++;
        }
    }
    return count;
}

/** 发请求前裁剪：旧消息去掉 thinking，长工具结果换成一行说明 */
export function trimMessagesForRequest(messages: AiMessage[]): AiMessage[] {
    const tailStart = Math.max(0, messages.length - VERBATIM_TAIL);

    return messages.map((message, index) => {
        if (index >= tailStart || !Array.isArray(message.content)) {
            return message;
        }

        const content = message.content
            .map((block: any) => {
                if (
                    block?.type == "thinking" ||
                    block?.type == "redacted_thinking"
                ) {
                    return undefined;
                }
                if (
                    block?.type == "tool_result" &&
                    typeof block.content == "string" &&
                    block.content.length > TOOL_RESULT_KEEP
                ) {
                    return {
                        ...block,
                        content:
                            block.content.slice(0, TOOL_RESULT_KEEP) +
                            `…（旧工具结果已省略，原 ${block.content.length} 字符）`
                    };
                }
                return block;
            })
            .filter(block => block !== undefined);

        if (content.length == 0) {
            return message;
        }

        return { role: message.role, content };
    });
}

/** 把一页的会话压成「最初请求 + 最后一轮结论」两条消息 */
function compactSession(session: AiSession) {
    if (session.messages.length == 0) {
        return;
    }
    if (session.compacted && session.messages.length <= 2) {
        return;
    }

    const toolCount = countToolResults(session.messages);
    const firstText = messageText(
        session.messages.find(message => message.role == "user")
    ).slice(0, FIRST_REQUEST_KEEP);

    let lastText = "";
    for (let i = session.messages.length - 1; i >= 0; i--) {
        if (session.messages[i].role != "assistant") continue;
        const text = messageText(session.messages[i]);
        if (text) {
            lastText = text.slice(0, DIGEST_KEEP);
            break;
        }
    }

    session.messages = [
        {
            role: "user",
            content: [{ type: "text", text: firstText || "（之前的请求）" }]
        },
        {
            role: "assistant",
            content: [
                {
                    type: "text",
                    text:
                        `（本页之前的会话已压缩：${toolCount} 条工具结果已省略）\n` +
                        lastText
                }
            ]
        }
    ];
    session.compacted = true;

    for (const entry of session.entries) {
        if (entry.role == "tool" && entry.text.length > 200) {
            entry.text = entry.text.slice(0, 200) + "…（已压缩）";
        }
    }

    session.entries = [
        ...session.entries,
        {
            role: "assistant",
            text: `（切换页面：本页会话已压缩，省掉 ${toolCount} 条工具结果）`
        }
    ];
}

////////////////////////////////////////////////////////////////////////////////

export class AiChatStore {
    readonly projectStore: ProjectStore;

    sessions = new Map<string, AiSession>();
    activeKey: string = PROJECT_LEVEL_KEY;
    pageName: string = "";

    entries: AiChatEntry[] = [];
    isBusy: boolean = false;
    errorText: string = "";

    private abortController: AbortController | undefined;
    private saveTimer: any;
    private disposeReaction: (() => void) | undefined;

    constructor(projectStore: ProjectStore) {
        this.projectStore = projectStore;

        makeObservable(this, {
            activeKey: observable,
            pageName: observable,
            entries: observable,
            isBusy: observable,
            errorText: observable,
            setBusy: action,
            setError: action
        });

        this.loadFromDisk();

        this.disposeReaction = reaction(
            () => this.getSessionKey().key,
            key => this.switchSession(key),
            { fireImmediately: true }
        );
    }

    dispose() {
        this.disposeReaction?.();
        this.abortController?.abort();
        this.flushSave();
    }

    get providerConfig() {
        return getAiProviderConfig();
    }

    /** 发给模型的系统提示：基础规则 + ZZX 领域知识 + 本工程约定 */
    get systemPrompt() {
        const parts = [
            getAiSystemPrompt(this.providerConfig.model),
            getZzxKnowledge(this.projectStore)
        ];

        const conventions = getProjectConventions(this.projectStore.filePath);
        if (conventions) {
            parts.push(
                "【本工程的约定（工程目录下的 .zzx-ai.md，优先于上面的通用规则）】\n" +
                    conventions
            );
        }

        return parts.join("\n\n");
    }

    getSessionKey(): { key: string; pageName: string } {
        const flow = getCurrentFlow(this.projectStore);
        if (!flow) {
            return { key: PROJECT_LEVEL_KEY, pageName: "" };
        }
        const id = (flow as any).id || (flow as any).name || "page";
        return { key: "page:" + id, pageName: getFlowName(flow) };
    }

    private getOrCreateSession(key: string, pageName: string): AiSession {
        let session = this.sessions.get(key);
        if (!session) {
            session = {
                key,
                pageName,
                entries: [],
                messages: [],
                compacted: false
            };
            this.sessions.set(key, session);
        }
        return session;
    }

    get activeSession(): AiSession {
        const { key, pageName } = this.getSessionKey();
        return this.getOrCreateSession(key, pageName);
    }

    /** 页面换了：上一页的会话压缩掉，再切到新页 */
    switchSession = (key: string) => {
        if (key == this.activeKey && this.entries.length > 0) {
            return;
        }

        const previous = this.sessions.get(this.activeKey);
        // 正在跑的那一轮还会往里写，先不压，等它收尾
        if (previous && !this.isBusy) {
            compactSession(previous);
        }

        const { pageName } = this.getSessionKey();
        const session = this.getOrCreateSession(key, pageName);

        runInAction(() => {
            this.activeKey = key;
            this.pageName = session.pageName;
            this.entries = session.entries;
            this.errorText = "";
        });

        this.pushState();
        this.scheduleSave();
    };

    /** 发消息前再对一次页面，reaction 没跟上时兜底 */
    private syncSessionKey() {
        const { key } = this.getSessionKey();
        if (key != this.activeKey) {
            this.switchSession(key);
        }
    }

    private appendEntry(session: AiSession, entry: AiChatEntry) {
        session.entries = [...session.entries, entry];
        if (session.key == this.activeKey) {
            runInAction(() => {
                this.entries = session.entries;
            });
        }
    }

    setBusy = (value: boolean) => {
        this.isBusy = value;
    };

    setError = (value: string) => {
        this.errorText = value;
    };

    clear = () => {
        const session = this.activeSession;
        session.entries = [];
        session.messages = [];
        session.compacted = false;

        runInAction(() => {
            this.entries = session.entries;
            this.errorText = "";
        });

        this.pushState();
        this.scheduleSave();
    };

    cancel = () => {
        this.abortController?.abort();
    };

    send = async (text: string) => {
        const trimmed = (text || "").trim();
        if (!trimmed || this.isBusy) {
            return;
        }

        this.syncSessionKey();

        const config = this.providerConfig;
        if (!isAiProviderUsable(config)) {
            this.setError(
                config.warning ||
                    "读不到 CCSwitch 的模型配置（~/.claude/settings.json）"
            );
            this.pushState();
            return;
        }

        const flow = getCurrentFlow(this.projectStore);
        if (!flow) {
            this.setError("打开一个页面后 AI 才能操作界面");
            this.pushState();
            return;
        }

        const session = this.activeSession;

        this.appendEntry(session, { role: "user", text: trimmed });
        session.messages.push({
            role: "user",
            content: [{ type: "text", text: trimmed }]
        });

        runInAction(() => {
            this.errorText = "";
            this.isBusy = true;
        });
        this.pushState();
        this.scheduleSave();

        this.abortController = new AbortController();
        const abortController = this.abortController;

        try {
            const result = await runWithUndoTransaction(
                this.projectStore,
                () =>
                    runAiConversation(
                        {
                            messages: trimMessagesForRequest(session.messages),
                            tools: getAiToolDefs(),
                            system: this.systemPrompt,
                            signal: abortController.signal
                        },
                        async toolUse =>
                            executeAiTool(
                                {
                                    projectStore: this.projectStore,
                                    flow: getCurrentFlow(this.projectStore) || flow
                                },
                                toolUse.name,
                                toolUse.input
                            ),
                        step => {
                            if (step.response.text) {
                                this.appendEntry(session, {
                                    role: "assistant",
                                    text: step.response.text
                                });
                            }
                            for (const toolResult of step.toolResults) {
                                this.appendEntry(session, {
                                    role: "tool",
                                    text: toolResult.result,
                                    toolName: toolResult.name,
                                    isError: toolResult.isError
                                });
                            }
                            this.pushState();
                        }
                    )
            );

            // 这一轮模型和工具产生的消息要并回会话，下一轮才有上下文
            session.messages = result.messages;

            if (!result.text && session.entries.length > 0) {
                const last = session.entries[session.entries.length - 1];
                if (last.role == "tool") {
                    this.appendEntry(session, {
                        role: "assistant",
                        text: "已完成。"
                    });
                }
            }
        } catch (err: any) {
            if (err?.name == "AbortError") {
                this.appendEntry(session, {
                    role: "assistant",
                    text: "（已取消）"
                });
            } else {
                this.setError(err?.message || String(err));
            }
        } finally {
            runInAction(() => {
                this.isBusy = false;
            });
            this.pushState();
            this.scheduleSave();
        }
    };

    handleCommand = (command: AiViewCommand) => {
        switch (command.type) {
            case "send":
                this.send(command.text);
                break;
            case "cancel":
                this.cancel();
                break;
            case "clear":
                this.clear();
                break;
        }
    };

    getViewState(): AiViewState {
        const config = this.providerConfig;
        return {
            projectName: this.projectStore.filePath || "未保存的工程",
            pageName: this.pageName,
            // 走 IPC 不能带 mobx 代理，这里拷成普通对象
            entries: this.entries.map(entry => ({
                role: entry.role,
                text: entry.text,
                toolName: entry.toolName,
                isError: entry.isError
            })),
            isBusy: this.isBusy,
            errorText: this.errorText,
            providerBaseUrl: config.baseUrl,
            providerModel: config.model,
            providerWarning: config.warning || "",
            providerUsable: isAiProviderUsable(config)
        };
    }

    pushState() {
        const ipc = getIpc();
        if (!ipc || activeStore !== this) {
            return;
        }

        // reaction 没跟上页面切换时，这里再对一次
        this.syncSessionKey();

        try {
            ipc.send("zzx-ai-view-state", this.getViewState());
        } catch (err: any) {
            // 推不过去也要让窗口里看得见原因
            try {
                ipc.send("zzx-ai-view-state", {
                    projectName: this.projectStore.filePath || "",
                    pageName: this.pageName,
                    entries: [],
                    isBusy: false,
                    errorText: "状态推送失败：" + (err?.message || err),
                    providerBaseUrl: "",
                    providerModel: "",
                    providerWarning: "",
                    providerUsable: false
                });
            } catch (err2) {}
        }
    }

    ////////////////////////////////////////////////////////////////////////////
    // 落盘：每个工程一个文件，里面按页面存会话
    ////////////////////////////////////////////////////////////////////////////

    private getChatFilePath(): string | undefined {
        const filePath = this.projectStore.filePath;
        if (!filePath) {
            return undefined;
        }

        let dir: string;
        try {
            dir = path.join(
                require("@electron/remote").app.getPath("userData"),
                "zzx-ai-chats"
            );
        } catch (err) {
            dir = path.join(os.tmpdir(), "zzx-ai-chats");
        }

        const hash = crypto
            .createHash("sha1")
            .update(filePath)
            .digest("hex")
            .slice(0, 16);

        return path.join(dir, hash + ".json");
    }

    private loadFromDisk() {
        const filePath = this.getChatFilePath();
        if (!filePath) {
            return;
        }

        try {
            const json = JSON.parse(fs.readFileSync(filePath, "utf8"));
            for (const item of json.sessions || []) {
                if (!item || !item.key) continue;
                this.sessions.set(item.key, {
                    key: item.key,
                    pageName: item.pageName || "",
                    entries: item.entries || [],
                    messages: item.messages || [],
                    compacted: !!item.compacted
                });
            }
        } catch (err) {
            // 没有存档或存档坏了，当空的开始
        }
    }

    private scheduleSave() {
        if (this.saveTimer) {
            return;
        }
        this.saveTimer = setTimeout(() => {
            this.saveTimer = undefined;
            this.flushSave();
        }, 300);
    }

    private flushSave() {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
            this.saveTimer = undefined;
        }

        const filePath = this.getChatFilePath();
        if (!filePath) {
            return;
        }

        try {
            fs.mkdirSync(path.dirname(filePath), { recursive: true });
            fs.writeFileSync(
                filePath,
                JSON.stringify({
                    version: 1,
                    projectFilePath: this.projectStore.filePath,
                    sessions: [...this.sessions.values()]
                }),
                "utf8"
            );
        } catch (err) {
            // 存不进去就算了，不影响对话
        }
    }
}

////////////////////////////////////////////////////////////////////////////////

const stores = new WeakMap<ProjectStore, AiChatStore>();
let activeStore: AiChatStore | undefined;

/** 取某个工程的会话控制器，一个工程一个 */
export function getAiChatStore(projectStore: ProjectStore): AiChatStore {
    let store = stores.get(projectStore);
    if (!store) {
        store = new AiChatStore(projectStore);
        stores.set(projectStore, store);
    }
    return store;
}

/** 浮动窗口当前跟的是哪个工程的会话 */
export function setActiveAiChatStore(store: AiChatStore) {
    activeStore = store;
}

/** 点工具栏的 3D logo：打开 / 收起浮动窗口 */
export function toggleAiWindow(projectStore: ProjectStore) {
    const store = getAiChatStore(projectStore);
    setActiveAiChatStore(store);

    const ipc = getIpc();
    if (ipc) {
        ipc.send("zzx-ai-window-toggle");
    }
    store.pushState();
}

const ipc = getIpc();
if (ipc) {
    ipc.on("zzx-ai-view-cmd", (_event: any, command: AiViewCommand) => {
        activeStore?.handleCommand(command);
    });
    ipc.on("zzx-ai-view-request-state", () => {
        activeStore?.pushState();
    });
}
