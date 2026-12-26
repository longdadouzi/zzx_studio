import {
    EezClass,
    IObjectClassInfo,
    ProjectType,
    findClass,
    getClassesDerivedFrom
} from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import type { ProjectStore } from "project-editor/store";

import type { ZexWidget } from "project-editor/zex/widgets/Base";
import type { LVGLWidget } from "project-editor/lvgl/widgets";
import type { ZexContainerWidget } from "project-editor/zex/widgets/Container";
import type { ZexDropdownWidget } from "project-editor/zex/widgets/Dropdown";
import type { ZexPanelWidget } from "project-editor/zex/widgets/Panel";
import type { ZexScreenWidget } from "project-editor/zex/widgets/Screen";
import type { ZexTabWidget } from "project-editor/zex/widgets/Tab";
import type { ZexTabviewWidget } from "project-editor/zex/widgets/Tabview";
import type { ZexUserWidgetWidget } from "project-editor/zex/widgets/UserWidget";

// zEX 家族：V1（ZEX 运行时）与 V3（LVGL 后端）
// 两套控件类各叫各的（ZexLabelWidget / ZexV3LabelWidget），共用的面板与查找逻辑走这里

/** V1 与 V3 都算 zEX 家族 */
export function isZexFamilyProjectType(projectType: ProjectType) {
    return projectType === ProjectType.ZEX || projectType === ProjectType.ZEX_V3;
}

/** V3 工程（LVGL 8 后端）：样式面板给完整的状态 / 属性集 */
export function isZexV3ProjectType(projectType: ProjectType) {
    return projectType === ProjectType.ZEX_V3;
}

/** LVGL 家族 + zEX 家族：这几类工程用 LVGL 那套控件/动作，EEZ 原生那批要排除掉 */
export function isLvglOrZexProjectType(projectType: ProjectType) {
    return (
        projectType === ProjectType.LVGL ||
        projectType === ProjectType.ZEX ||
        projectType === ProjectType.ZEX_V3
    );
}

/** 控件类名前缀：V1 是 Zex…，V3 是 ZexV3… */
export function zexWidgetClassPrefix(projectType: ProjectType) {
    return projectType === ProjectType.ZEX_V3 ? "ZexV3" : "Zex";
}

/** 按控件短名（Label / Button…）找类：先按工程家族找，再退回另一套 */
export function findZexWidgetClass(
    widgetType: string,
    projectType: ProjectType
): EezClass | undefined {
    const prefixes =
        projectType === ProjectType.ZEX_V3 ? ["ZexV3", "Zex"] : ["Zex", "ZexV3"];

    for (const prefix of prefixes) {
        const cls = findClass(prefix + widgetType + "Widget");
        if (cls) {
            return cls;
        }
    }

    return undefined;
}

/** 画布渲染器用的控件名：ZexV3LabelWidget 归一成 ZexLabelWidget，好复用同一批 painter */
export function zexRenderTypeName(type: string) {
    // 父对象可能是 Page（没有 type），原样返回让调用处的比较落空
    if (typeof type != "string") {
        return type;
    }
    return type.startsWith("ZexV3") ? "Zex" + type.substring(5) : type;
}

/** 工程用哪套控件基类：V1 走 ZexWidgetClass，V3 走 ZexV3WidgetClass */
export function getZexWidgetBaseClass(projectStore: ProjectStore): EezClass {
    const projectType = projectStore.project.settings.general.projectType;

    return projectType === ProjectType.ZEX_V3
        ? ProjectEditor.ZexV3WidgetClass
        : ProjectEditor.ZexWidgetClass;
}

/** 该工程能用的控件类清单 */
export function getZexWidgetClasses(
    projectStore: ProjectStore
): IObjectClassInfo[] {
    return getClassesDerivedFrom(projectStore, getZexWidgetBaseClass(projectStore));
}

// 两套控件类互不相干，instanceof 判断一律走这几个函数，V1/V3 都认
// 类型谓词按 V1 类收窄：V3 类与 V1 类成员一致，收窄到 V1 后取成员照样成立

/** LVGL 面板回读运行时默认值要认的控件：纯 LVGL 控件 + V3 控件 */
export function isLvglRuntimeWidget(object: any): object is LVGLWidget {
    return (
        object instanceof ProjectEditor.LVGLWidgetClass ||
        object instanceof ProjectEditor.ZexV3WidgetClass
    );
}

export function isZexWidget(object: any): object is ZexWidget {
    return (
        object instanceof ProjectEditor.ZexWidgetClass ||
        object instanceof ProjectEditor.ZexV3WidgetClass
    );
}

export function isZexScreenWidget(object: any): object is ZexScreenWidget {
    return (
        object instanceof ProjectEditor.ZexScreenWidgetClass ||
        object instanceof ProjectEditor.ZexV3ScreenWidgetClass
    );
}

export function isZexUserWidgetWidget(
    object: any
): object is ZexUserWidgetWidget {
    return (
        object instanceof ProjectEditor.ZexUserWidgetWidgetClass ||
        object instanceof ProjectEditor.ZexV3UserWidgetWidgetClass
    );
}

export function isZexTabWidget(object: any): object is ZexTabWidget {
    return (
        object instanceof ProjectEditor.ZexTabWidgetClass ||
        object instanceof ProjectEditor.ZexV3TabWidgetClass
    );
}

export function isZexTabviewWidget(object: any): object is ZexTabviewWidget {
    return (
        object instanceof ProjectEditor.ZexTabviewWidgetClass ||
        object instanceof ProjectEditor.ZexV3TabviewWidgetClass
    );
}

export function isZexDropdownWidget(object: any): object is ZexDropdownWidget {
    return (
        object instanceof ProjectEditor.ZexDropdownWidgetClass ||
        object instanceof ProjectEditor.ZexV3DropdownWidgetClass
    );
}

export function isZexContainerWidget(object: any): object is ZexContainerWidget {
    return (
        object instanceof ProjectEditor.ZexContainerWidgetClass ||
        object instanceof ProjectEditor.ZexV3ContainerWidgetClass
    );
}

export function isZexPanelWidget(object: any): object is ZexPanelWidget {
    return (
        object instanceof ProjectEditor.ZexPanelWidgetClass ||
        object instanceof ProjectEditor.ZexV3PanelWidgetClass
    );
}
