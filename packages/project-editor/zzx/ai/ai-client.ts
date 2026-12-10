import { getAiProviderConfig, getMessagesUrl, isAiProviderUsable } from "./ai-config";

////////////////////////////////////////////////////////////////////////////////
// Anthropic Messages API 客户端：非流式，带 tool_use 循环。
// 渲染进程直接发请求（webSecurity 关了，没有跨域限制）。
////////////////////////////////////////////////////////////////////////////////

export interface AiToolDef {
    name: string;
    description: string;
    input_schema: {
        type: "object";
        properties: Record<string, any>;
        required?: string[];
    };
}

export interface AiToolUse {
    id: string;
    name: string;
    input: any;
}

export interface AiMessage {
    role: "user" | "assistant";
    content: any;
}

export interface AiImageRef {
    /** base64 编码的图，不含 data: 前缀 */
    data: string;
    mediaType: string;
}

export interface AiRequestOptions {
    messages: AiMessage[];
    tools?: AiToolDef[];
    system?: string;
    signal?: AbortSignal;
}

/** 一次请求的结果 */
export interface AiResponse {
    /** 助手输出的文本（thinking 块已剔除） */
    text: string;
    /** 请求的工具调用 */
    toolUses: AiToolUse[];
    /** 原始 content 块，回传给下一轮时要原样带上 */
    assistantContent: any[];
    stopReason?: string;
    usage?: { input_tokens?: number; output_tokens?: number };
}

export class AiError extends Error {
    constructor(message: string, readonly status?: number) {
        super(message);
        this.name = "AiError";
    }
}

/** 从错误响应体里挖出可读信息 */
function extractErrorMessage(body: string, fallback: string): string {
    try {
        const json = JSON.parse(body);
        if (json.error) {
            if (typeof json.error == "string") return json.error;
            if (json.error.message) return json.error.message;
        }
        if (json.message) return json.message;
    } catch (err) {}
    return body ? body.substring(0, 500) : fallback;
}

// 端点不认 cache_control 时就整条路关掉，不再每次重试
let cacheControlUnsupported = false;

/** 给最后一条消息的最后一个块打缓存断点 */
function withTailCacheBreakpoint(messages: AiMessage[]): AiMessage[] {
    if (messages.length == 0) {
        return messages;
    }

    const last = messages[messages.length - 1];
    if (!Array.isArray(last.content) || last.content.length == 0) {
        return messages;
    }

    const content = last.content.map((block: any, index: number) =>
        index == last.content.length - 1
            ? { ...block, cache_control: { type: "ephemeral" } }
            : block
    );

    return [...messages.slice(0, -1), { role: last.role, content }];
}

/** 拼请求体，useCache 决定要不要打缓存断点 */
function buildRequestBody(
    options: AiRequestOptions,
    model: string,
    useCache: boolean
): any {
    const body: any = {
        model,
        max_tokens: 8192,
        messages: useCache
            ? withTailCacheBreakpoint(options.messages)
            : options.messages
    };

    if (options.tools && options.tools.length > 0) {
        body.tools = useCache
            ? options.tools.map((tool, index) =>
                  index == options.tools!.length - 1
                      ? { ...tool, cache_control: { type: "ephemeral" } }
                      : tool
              )
            : options.tools;
    }

    if (options.system) {
        body.system = useCache
            ? [
                  {
                      type: "text",
                      text: options.system,
                      cache_control: { type: "ephemeral" }
                  }
              ]
            : options.system;
    }

    return body;
}

/** 发一次 Messages 请求 */
export async function sendAiRequest(
    options: AiRequestOptions,
    manual?: { baseUrl?: string; token?: string; model?: string }
): Promise<AiResponse> {
    const config = getAiProviderConfig(manual);

    if (!isAiProviderUsable(config)) {
        throw new AiError(
            config.warning || "AI 配置不全：请填写 base URL、token 和模型名"
        );
    }

    const post = (useCache: boolean) =>
        fetch(getMessagesUrl(config.baseUrl), {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "anthropic-version": "2023-06-01",
                "x-api-key": config.token,
                authorization: "Bearer " + config.token
            },
            body: JSON.stringify(
                buildRequestBody(options, config.model, useCache)
            ),
            signal: options.signal
        });

    let response: Response;
    try {
        const useCache = !cacheControlUnsupported;
        response = await post(useCache);

        if (!response.ok && response.status == 400 && useCache) {
            cacheControlUnsupported = true;
            response = await post(false);
        }
    } catch (err: any) {
        if (err?.name == "AbortError") {
            throw err;
        }
        throw new AiError(
            `连不上 ${config.baseUrl}：${err?.message || err}`
        );
    }

    const text = await response.text();

    if (!response.ok) {
        throw new AiError(
            extractErrorMessage(text, `HTTP ${response.status}`),
            response.status
        );
    }

    let json: any;
    try {
        json = JSON.parse(text);
    } catch (err) {
        throw new AiError("AI 返回的不是合法 JSON");
    }

    const assistantContent: any[] = Array.isArray(json.content)
        ? json.content
        : [];

    // thinking 块只给模型自己看，不显示给用户
    const displayText = assistantContent
        .filter((c: any) => c.type == "text")
        .map((c: any) => c.text || "")
        .join("");

    const toolUses: AiToolUse[] = assistantContent
        .filter((c: any) => c.type == "tool_use")
        .map((c: any) => ({
            id: c.id,
            name: c.name,
            input: c.input
        }));

    return {
        text: displayText,
        toolUses,
        assistantContent,
        stopReason: json.stop_reason,
        usage: json.usage
    };
}

// 跑完整的工具循环：模型要工具就调，结果喂回去继续
// onStep 每轮回调一次，UI 可以实时显示进度
export async function runAiConversation(
    options: AiRequestOptions,
    executeTool: (
        toolUse: AiToolUse
    ) => Promise<{ result: string; isError?: boolean }>,
    onStep?: (step: {
        response: AiResponse;
        toolResults: { id: string; name: string; result: string; isError?: boolean }[];
    }) => void,
    manual?: { baseUrl?: string; token?: string; model?: string }
): Promise<{ text: string; rounds: number; messages: AiMessage[] }> {
    const messages: AiMessage[] = [...options.messages];
    let finalText = "";
    let rounds = 0;

    // 设个上限，别让模型绕圈
    const maxRounds = 12;

    while (rounds < maxRounds) {
        const response = await sendAiRequest(
            { ...options, messages },
            manual
        );
        rounds++;

        if (response.text) {
            finalText = response.text;
        }

        if (response.toolUses.length == 0) {
            onStep?.({ response, toolResults: [] });
            break;
        }

        // 助手的这一轮要原样回传（含 thinking 块和 tool_use 块）
        messages.push({
            role: "assistant",
            content: response.assistantContent
        });

        const toolResults: {
            id: string;
            name: string;
            result: string;
            isError?: boolean;
        }[] = [];

        for (const toolUse of response.toolUses) {
            let outcome: { result: string; isError?: boolean };
            try {
                outcome = await executeTool(toolUse);
            } catch (err: any) {
                outcome = {
                    result: `工具执行出错：${err?.message || err}`,
                    isError: true
                };
            }

            toolResults.push({
                id: toolUse.id,
                name: toolUse.name,
                result: outcome.result,
                isError: outcome.isError
            });
        }

        // 工具结果一次性喂回去
        messages.push({
            role: "user",
            content: toolResults.map(r => ({
                type: "tool_result",
                tool_use_id: r.id,
                content: r.result,
                is_error: !!r.isError
            }))
        });

        onStep?.({ response, toolResults });
    }

    return { text: finalText, rounds, messages };
}
