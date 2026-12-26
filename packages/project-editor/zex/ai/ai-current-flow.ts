import type { ProjectStore } from "project-editor/store";
import type { Flow } from "project-editor/flow/flow";
import { Page } from "project-editor/features/page/page";

////////////////////////////////////////////////////////////////////////////////
// 找出 AI 助手当前该操作的页面。
// 优先用编辑器里正打开的那个页面（用户在画布上看到的那一页），
// 没有打开页面时回退到导航里选中的页面。
////////////////////////////////////////////////////////////////////////////////

export function getCurrentFlow(projectStore: ProjectStore): Flow | undefined {
    const activeEditor = projectStore.editorsStore?.activeEditor;

    if (activeEditor) {
        const object = activeEditor.object;
        if (object instanceof Page) {
            return object as unknown as Flow;
        }
    }

    const selected = projectStore.navigationStore?.selectedUserPageObject?.get();
    if (selected instanceof Page) {
        return selected as unknown as Flow;
    }

    return undefined;
}

/** 页面名，给提示词和 UI 用 */
export function getFlowName(flow: Flow | undefined): string {
    if (!flow) return "";
    const name = (flow as any).name;
    if (name) return name;

    const components = (flow as any).components || [];
    for (const component of components) {
        if (component && component.identifier) {
            return component.identifier;
        }
    }

    return "";
}
