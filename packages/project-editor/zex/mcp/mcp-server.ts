import * as crypto from "crypto";
import * as http from "http";

import type { ProjectStore } from "project-editor/store";
import type { Flow } from "project-editor/flow/flow";
import {
    executeAiTool,
    getAiToolDefs,
    runWithUndoTransaction
} from "project-editor/zex/ai/ai-tools";
import type { AiToolSession } from "project-editor/zex/ai/ai-tools";
import { getCurrentFlow } from "project-editor/zex/ai/ai-current-flow";
import { McpProtocol } from "project-editor/zex/mcp/mcp-protocol";
import type {
    McpToolDef,
    McpToolResult
} from "project-editor/zex/mcp/mcp-protocol";

////////////////////////////////////////////////////////////////////////////////
// MCP 服务：把 AI 助手的工具集原样开成 MCP，外部 AI 就能改当前工程。
// 只监听 127.0.0.1，工具执行落在 Studio 内存里的工程上，改完可以 Ctrl+Z。
////////////////////////////////////////////////////////////////////////////////

const DEFAULT_PORT = 17890;
const PORT_SCAN_COUNT = 20;

export interface McpProjectProvider {
    getActiveProjectStore(): ProjectStore | undefined;
}

let projectProvider: McpProjectProvider | undefined;

export function setMcpProjectProvider(provider: McpProjectProvider) {
    projectProvider = provider;
}

function textResult(text: string, isError = false): McpToolResult {
    return { content: [{ type: "text", text }], isError };
}

function listTools(): McpToolDef[] {
    return getAiToolDefs().map(def => ({
        name: def.name,
        description: def.description,
        inputSchema: def.input_schema
    }));
}

function getFirstPage(projectStore: ProjectStore): Flow | undefined {
    const pages = (projectStore.project as any).userPages;
    return pages && pages.length > 0 ? pages[0] : undefined;
}

/** 会话状态：switch_page 指定的页面优先于画布当前打开的页 */
const mcpSession: AiToolSession = {};

async function callTool(name: string, args: any): Promise<McpToolResult> {
    const projectStore = projectProvider?.getActiveProjectStore();

    if (!projectStore || !projectStore.project) {
        return textResult("没有打开 ZEX 工程。先在 Studio 里打开一个再调用。", true);
    }

    if (!projectStore.projectTypeTraits?.isZEX) {
        return textResult("当前打开的不是 ZEX 工程，这套工具只对 ZEX 工程有效。", true);
    }

    const flow =
        mcpSession.flow ||
        getCurrentFlow(projectStore) ||
        getFirstPage(projectStore);
    if (!flow) {
        return textResult("工程里没有页面，没法操作界面。", true);
    }

    try {
        const result = await runWithUndoTransaction(projectStore, () =>
            executeAiTool({ projectStore, flow, session: mcpSession }, name, args)
        );

        return textResult(result.result, !!result.isError);
    } catch (err: any) {
        return textResult(`工具 ${name} 执行出错：${err?.message || err}`, true);
    }
}

function readBody(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        req.on("data", chunk => chunks.push(chunk));
        req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
        req.on("error", reject);
    });
}

export class ZexMcpServer {
    private server: http.Server | undefined;
    private port = 0;
    private sessionId = crypto.randomUUID();
    private token = process.env.ZEX_MCP_TOKEN || "";
    private protocol: McpProtocol;

    constructor() {
        this.protocol = new McpProtocol(
            { listTools, callTool },
            { name: "zex-studio", title: "ZEX Studio", version: "0.1.0" },
            "操作 ZEX Studio 当前打开的工程：放控件、改属性、加动作组件、连线、建串口指令。"
        );
    }

    get isRunning() {
        return this.server !== undefined;
    }

    get url() {
        return this.port > 0 ? `http://127.0.0.1:${this.port}/mcp` : "";
    }

    async start(): Promise<number> {
        if (this.server) return this.port;

        const startPort = Number(process.env.ZEX_MCP_PORT) || DEFAULT_PORT;

        for (let i = 0; i < PORT_SCAN_COUNT; i++) {
            const port = startPort + i;
            if (await this.tryListen(port)) {
                this.port = port;
                console.log(`[ZEX MCP] 服务已启动：${this.url}`);
                return this.port;
            }
        }

        throw new Error(
            `MCP 端口 ${startPort}~${startPort + PORT_SCAN_COUNT - 1} 都被占了`
        );
    }

    async stop(): Promise<void> {
        const server = this.server;
        if (!server) return;

        this.server = undefined;

        await new Promise<void>(resolve => {
            server.close(() => resolve());
        });
    }

    private tryListen(port: number): Promise<boolean> {
        return new Promise(resolve => {
            const server = http.createServer((req, res) => {
                this.handleRequest(req, res);
            });

            const onError = () => {
                server.removeAllListeners("error");
                try {
                    server.close();
                } catch {
                    // 还没 listen 成功，close 会抛，忽略
                }
                resolve(false);
            };

            server.once("error", onError);

            server.listen(port, "127.0.0.1", () => {
                server.removeListener("error", onError);
                server.on("error", err =>
                    console.error("[ZEX MCP] 服务出错：", err)
                );
                this.server = server;
                resolve(true);
            });
        });
    }

    private handleRequest(
        req: http.IncomingMessage,
        res: http.ServerResponse
    ) {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader(
            "Access-Control-Allow-Methods",
            "GET, POST, DELETE, OPTIONS"
        );
        res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version"
        );

        if (req.method == "OPTIONS") {
            res.writeHead(204);
            res.end();
            return;
        }

        const path = (req.url || "/").split("?")[0];

        if (req.method == "GET") {
            this.sendStatus(res);
            return;
        }

        if (req.method == "DELETE") {
            res.writeHead(204);
            res.end();
            return;
        }

        if (req.method != "POST" || path != "/mcp") {
            res.writeHead(404, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "not found" }));
            return;
        }

        if (this.token && !this.checkAuth(req)) {
            res.writeHead(401, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "unauthorized" }));
            return;
        }

        this.handlePost(req, res);
    }

    private checkAuth(req: http.IncomingMessage) {
        const header = req.headers["authorization"];
        return typeof header == "string" && header == `Bearer ${this.token}`;
    }

    private async handlePost(
        req: http.IncomingMessage,
        res: http.ServerResponse
    ) {
        const body = await readBody(req);

        let parsed: any;
        try {
            parsed = JSON.parse(body);
        } catch {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(
                JSON.stringify({
                    jsonrpc: "2.0",
                    id: null,
                    error: { code: -32700, message: "Parse error" }
                })
            );
            return;
        }

        const messages = Array.isArray(parsed) ? parsed : [parsed];
        const responses = [];

        for (const message of messages) {
            const response = await this.protocol.handleMessage(message);
            if (response) responses.push(response);
        }

        if (responses.length == 0) {
            res.writeHead(202);
            res.end();
            return;
        }

        const payload = Array.isArray(parsed) ? responses : responses[0];

        res.writeHead(200, {
            "Content-Type": "application/json",
            "Mcp-Session-Id": this.sessionId
        });
        res.end(JSON.stringify(payload));
    }

    private sendStatus(res: http.ServerResponse) {
        const projectStore = projectProvider?.getActiveProjectStore();

        const info = {
            name: "ZEX Studio MCP",
            endpoint: this.url,
            tools: listTools().map(tool => tool.name),
            projectType:
                (projectStore?.project?.settings?.general as any)?.projectType ??
                null
        };

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(info, null, 2));
    }
}

let serverInstance: ZexMcpServer | undefined;

export async function startZexMcpServer(): Promise<number | undefined> {
    if (process.env.ZEX_MCP_DISABLED == "1") {
        console.log("[ZEX MCP] ZEX_MCP_DISABLED=1，服务没启动");
        return undefined;
    }

    if (!serverInstance) serverInstance = new ZexMcpServer();

    try {
        return await serverInstance.start();
    } catch (err: any) {
        console.error("[ZEX MCP] 启动失败：", err?.message || err);
        return undefined;
    }
}

export async function stopZexMcpServer() {
    if (serverInstance) {
        await serverInstance.stop();
        serverInstance = undefined;
    }
}
