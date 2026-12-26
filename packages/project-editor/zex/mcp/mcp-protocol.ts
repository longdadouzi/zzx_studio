////////////////////////////////////////////////////////////////////////////////
// MCP 协议层：JSON-RPC 2.0，只实现工具调用用得上的那几个方法。
////////////////////////////////////////////////////////////////////////////////

export interface McpToolDef {
    name: string;
    description: string;
    inputSchema: any;
}

export interface McpToolResult {
    content: { type: "text"; text: string }[];
    isError?: boolean;
}

export interface McpServerInfo {
    name: string;
    title?: string;
    version: string;
}

export interface McpRequestHandler {
    listTools(): McpToolDef[] | Promise<McpToolDef[]>;
    callTool(name: string, args: any): Promise<McpToolResult>;
}

interface JsonRpcResponse {
    jsonrpc: "2.0";
    id: string | number | null;
    result?: any;
    error?: { code: number; message: string; data?: any };
}

const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const DEFAULT_PROTOCOL_VERSION = "2025-06-18";

export class McpProtocol {
    constructor(
        private handler: McpRequestHandler,
        private serverInfo: McpServerInfo,
        private instructions?: string
    ) {}

    /** 处理一条 JSON-RPC 消息；通知（没有 id）返回 undefined，表示不回响应 */
    async handleMessage(message: any): Promise<JsonRpcResponse | undefined> {
        if (
            !message ||
            typeof message != "object" ||
            message.jsonrpc != "2.0" ||
            typeof message.method != "string"
        ) {
            return {
                jsonrpc: "2.0",
                id: message?.id ?? null,
                error: { code: -32600, message: "Invalid Request" }
            };
        }

        const id = message.id;
        const isNotification = id === undefined || id === null;

        try {
            const result = await this.dispatch(message.method, message.params);
            if (isNotification) return undefined;
            return { jsonrpc: "2.0", id, result };
        } catch (err: any) {
            if (isNotification) return undefined;

            const code = typeof err?.code == "number" ? err.code : -32603;
            return {
                jsonrpc: "2.0",
                id,
                error: { code, message: err?.message || String(err) }
            };
        }
    }

    private async dispatch(method: string, params: any): Promise<any> {
        switch (method) {
            case "initialize":
                return this.initialize(params);

            case "ping":
                return {};

            case "tools/list":
                return { tools: await this.handler.listTools() };

            case "tools/call":
                return this.callTool(params);

            case "resources/list":
                return { resources: [] };

            case "resources/templates/list":
                return { resourceTemplates: [] };

            case "prompts/list":
                return { prompts: [] };

            default:
                throw { code: -32601, message: `Method not found: ${method}` };
        }
    }

    private initialize(params: any) {
        const requested = params?.protocolVersion;

        return {
            protocolVersion: SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
                ? requested
                : DEFAULT_PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: this.serverInfo,
            ...(this.instructions ? { instructions: this.instructions } : {})
        };
    }

    private async callTool(params: any) {
        const name = params?.name;

        if (typeof name != "string" || !name) {
            throw { code: -32602, message: "tools/call 缺少 name" };
        }

        return this.handler.callTool(name, params?.arguments ?? {});
    }
}
