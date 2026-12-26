import { EezClass } from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import type { ProjectStore } from "project-editor/store";

/** 同类组件每页只能有一个：当前页已经有了，就不再出现在组件面板里 */
export function currentFlowHasSource(
    projectStore: ProjectStore | undefined,
    sourceClass: EezClass
): boolean {
    if (!projectStore) {
        return false;
    }

    const object = projectStore.editorsStore.activeEditor?.object;
    if (!object) {
        return false;
    }

    const flow = ProjectEditor.getFlow(object);
    if (!flow) {
        return false;
    }

    return flow.components.some(
        (component: any) => component instanceof sourceClass
    );
}
