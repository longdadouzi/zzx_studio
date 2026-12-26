import type { AiMessage } from "./ai-client";

////////////////////////////////////////////////////////////////////////////////
// 主窗口（控制器）和浮动窗口（视图）之间传递的数据形状。
// 控制器握着工程和模型请求，视图只负责显示和收集输入。
////////////////////////////////////////////////////////////////////////////////

/** 对话里显示的一条记录 */
export interface AiChatEntry {
    role: "user" | "assistant" | "tool";
    text: string;
    /** 工具执行记录 */
    toolName?: string;
    isError?: boolean;
}

/** 浮动窗口要显示的全部状态，控制器每次变化推一份过去 */
export interface AiViewState {
    projectName: string;
    pageName: string;
    entries: AiChatEntry[];
    isBusy: boolean;
    errorText: string;
    providerBaseUrl: string;
    providerModel: string;
    providerWarning: string;
    providerUsable: boolean;
}

/** 浮动窗口发回来的操作 */
export type AiViewCommand =
    | { type: "send"; text: string }
    | { type: "cancel" }
    | { type: "clear" };

/** 一页的会话：显示记录 + 发给模型的协议消息 */
export interface AiSession {
    key: string;
    pageName: string;
    entries: AiChatEntry[];
    messages: AiMessage[];
    /** 已经压缩过（切页面时压的） */
    compacted: boolean;
}
