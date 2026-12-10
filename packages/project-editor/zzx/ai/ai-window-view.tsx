import React from "react";
import { createRoot } from "react-dom/client";

import { Icon } from "eez-studio-ui/icon";

import { AiAssistantPanel } from "./AiAssistantPanel";
import type { AiViewCommand, AiViewState } from "./ai-view-types";

////////////////////////////////////////////////////////////////////////////////
// 浮动 AI 窗口的视图：状态由主窗口推过来，操作发回主窗口。
// 改工程、跑模型都在主窗口里，这边不碰工程。
////////////////////////////////////////////////////////////////////////////////

const ipcRenderer = require("electron").ipcRenderer;

const EMPTY_STATE: AiViewState = {
    projectName: "",
    pageName: "",
    entries: [],
    isBusy: false,
    errorText: "",
    providerBaseUrl: "",
    providerModel: "",
    providerWarning: "",
    providerUsable: false
};

function sendCommand(command: AiViewCommand) {
    ipcRenderer.send("zzx-ai-view-cmd", command);
}

/** 渲染出错时把原因显示出来，别让整个窗口变空白 */
class ErrorBoundary extends React.Component<
    { children?: React.ReactNode },
    { errorText: string }
> {
    constructor(props: any) {
        super(props);
        this.state = { errorText: "" };
    }

    static getDerivedStateFromError(error: any) {
        return { errorText: error?.message || String(error) };
    }

    componentDidCatch(error: any) {
        console.error("[zzx-ai-window] render failed", error);
    }

    render() {
        if (this.state.errorText) {
            return (
                <div className="EezStudio_ZzxAiAssistant_Error">
                    窗口渲染出错：{this.state.errorText}
                </div>
            );
        }
        return this.props.children;
    }
}

class AiWindowView extends React.Component<
    {},
    { state: AiViewState; noState: boolean }
> {
    private noStateTimer: any;

    constructor(props: any) {
        super(props);
        this.state = { state: EMPTY_STATE, noState: false };
    }

    componentDidMount() {
        ipcRenderer.on("zzx-ai-view-state", (_event: any, state: AiViewState) => {
            if (this.noStateTimer) {
                clearTimeout(this.noStateTimer);
                this.noStateTimer = undefined;
            }
            this.setState({ state, noState: false });
        });

        // 主窗口准备好后把当前状态推过来
        ipcRenderer.send("zzx-ai-view-ready");

        // 迟迟收不到状态就明说，别让人对着空面板猜
        this.noStateTimer = setTimeout(() => {
            this.setState({ noState: true });
        }, 2000);
    }

    componentWillUnmount() {
        if (this.noStateTimer) {
            clearTimeout(this.noStateTimer);
        }
    }

    render() {
        const { state, noState } = this.state;
        // 状态里的 entries 坏掉时也别把整棵树带崩
        const safeState: AiViewState = Array.isArray(state.entries)
            ? state
            : { ...state, entries: [] };

        return (
            <div className="EezStudio_ZzxAiWindow">
                <div className="EezStudio_ZzxAiWindow_TitleBar">
                    <span className="EezStudio_ZzxAiWindow_Title">
                        {safeState.projectName || "ZZX AI 助手"}
                    </span>
                    <button
                        className="EezStudio_ZzxAiWindow_Close"
                        title="收起"
                        onClick={() => ipcRenderer.send("zzx-ai-window-hide")}
                    >
                        <Icon icon="material:close" size={14} />
                    </button>
                </div>
                {noState && (
                    <div className="EezStudio_ZzxAiAssistant_Warning">
                        还没收到主窗口的状态，主窗口控制台里可能有报错
                    </div>
                )}
                <div className="EezStudio_ZzxAiWindow_Body">
                    <ErrorBoundary>
                        <AiAssistantPanel
                            state={safeState}
                            onSend={text => sendCommand({ type: "send", text })}
                            onCancel={() => sendCommand({ type: "cancel" })}
                            onClear={() => sendCommand({ type: "clear" })}
                        />
                    </ErrorBoundary>
                </div>
            </div>
        );
    }
}

function applyTheme() {
    const isDarkTheme = ipcRenderer.sendSync("getIsDarkTheme");
    if (isDarkTheme) {
        const link = document.getElementById("main-css") as HTMLLinkElement;
        if (link) {
            link.href = link.href.replace("main.css", "main-dark.css");
        }
    }
    document.body.classList.toggle("EezStudio_DarkTheme", !!isDarkTheme);
}

applyTheme();

createRoot(document.getElementById("EezStudio_ZzxAiWindowRoot")!).render(
    <ErrorBoundary>
        <AiWindowView />
    </ErrorBoundary>
);
