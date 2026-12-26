import { ProjectEditorTab, tabs } from "home/tabs-store";
import {
    setMcpProjectProvider,
    startZexMcpServer
} from "project-editor/zex/mcp/mcp-server";

////////////////////////////////////////////////////////////////////////////////
// MCP 接线：告诉 MCP 服务当前该操作哪个工程，然后把它拉起来。
////////////////////////////////////////////////////////////////////////////////

function getActiveProjectStore() {
    const active = tabs.activeTab;

    if (active instanceof ProjectEditorTab && active.projectStore) {
        return active.projectStore;
    }

    // 切到首页时工程还开着，退回最后一个打开的工程
    for (let i = tabs.tabs.length - 1; i >= 0; i--) {
        const tab: any = tabs.tabs[i];
        if (tab?.projectStore) return tab.projectStore;
    }

    return undefined;
}

export function startZexMcp() {
    setMcpProjectProvider({ getActiveProjectStore });

    startZexMcpServer();
}
