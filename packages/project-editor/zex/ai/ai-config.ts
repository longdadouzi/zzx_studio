import * as fs from "fs";
import * as os from "os";
import * as path from "path";

////////////////////////////////////////////////////////////////////////////////
// AI 助手的模型接入配置：默认读 CCSwitch 同步过来的 ~/.claude/settings.json，
// 手动填的 base URL / token / model 存在本机设置里，覆盖读到的值。
////////////////////////////////////////////////////////////////////////////////

export interface AiProviderConfig {
    baseUrl: string;
    token: string;
    model: string;
    /** 配置从哪来：ccswitch = 读 ~/.claude/settings.json，manual = 手动填的 */
    source: "ccswitch" | "manual";
    /** 读 ~/.claude/settings.json 时提示可能的问题 */
    warning?: string;
}

/** Anthropic Messages API 的默认端点 */
const DEFAULT_BASE_URL = "https://api.anthropic.com";

/** ~/.claude/settings.json 的位置 */
export function getClaudeSettingsPath(): string {
    return path.join(os.homedir(), ".claude", "settings.json");
}

// 读 CCSwitch 同步到 ~/.claude/settings.json 的 env 段
// 文件不在或 JSON 坏了就返回 undefined，交给调用方回退
function readCcswitchEnv(): { env: any; error?: string } {
    const settingsPath = getClaudeSettingsPath();

    let text: string;
    try {
        text = fs.readFileSync(settingsPath, "utf8");
    } catch (err) {
        return {
            env: undefined,
            error: `读不到 ${settingsPath}，请手动填端点和 token`
        };
    }

    let json: any;
    try {
        json = JSON.parse(text);
    } catch (err) {
        return {
            env: undefined,
            error: `${settingsPath} 不是合法 JSON，请手动填端点和 token`
        };
    }

    if (!json || !json.env || typeof json.env != "object") {
        return {
            env: undefined,
            error: `${settingsPath} 里没有 env 段，请手动填端点和 token`
        };
    }

    return { env: json.env };
}

/** 从 env 里取 token，ANTHROPIC_AUTH_TOKEN 优先，其次 ANTHROPIC_API_KEY */
function pickToken(env: any): string {
    return env.ANTHROPIC_AUTH_TOKEN || env.ANTHROPIC_API_KEY || "";
}

/** 从 env 里取模型名 */
function pickModel(env: any): string {
    return (
        env.ANTHROPIC_MODEL ||
        env.ANTHROPIC_DEFAULT_SONNET_MODEL_NAME ||
        env.ANTHROPIC_DEFAULT_OPUS_MODEL ||
        ""
    );
}

// 取当前生效的配置。手动填的字段优先于 CCSwitch 读到的
// manual 里空字符串的那一项，仍用 CCSwitch 的值
export function getAiProviderConfig(manual?: {
    baseUrl?: string;
    token?: string;
    model?: string;
}): AiProviderConfig {
    const { env, error } = readCcswitchEnv();

    let baseUrl = DEFAULT_BASE_URL;
    let token = "";
    let model = "";
    let source: "ccswitch" | "manual" = "ccswitch";
    let warning: string | undefined;

    if (env) {
        baseUrl = env.ANTHROPIC_BASE_URL || DEFAULT_BASE_URL;
        token = pickToken(env);
        model = pickModel(env);
    } else {
        warning = error;
    }

    if (manual) {
        if (manual.baseUrl) {
            baseUrl = manual.baseUrl;
            source = "manual";
        }
        if (manual.token) {
            token = manual.token;
            source = "manual";
        }
        if (manual.model) {
            model = manual.model;
            source = "manual";
        }
    }

    return { baseUrl, token, model, source, warning };
}

/** 配置够不够用来发一次请求 */
export function isAiProviderUsable(config: AiProviderConfig): boolean {
    return !!(config.baseUrl && config.token && config.model);
}

/** 拼出完整的 Messages API 地址 */
export function getMessagesUrl(baseUrl: string): string {
    return baseUrl.replace(/\/+$/, "") + "/v1/messages";
}
