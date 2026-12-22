import {
    EezClass,
    IObjectClassInfo,
    ProjectType,
    findClass,
    getClassesDerivedFrom
} from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import type { ProjectStore } from "project-editor/store";

import type { ZzxWidget } from "project-editor/zzx/widgets/Base";
import type { LVGLWidget } from "project-editor/lvgl/widgets";
import type { ZzxContainerWidget } from "project-editor/zzx/widgets/Container";
import type { ZzxDropdownWidget } from "project-editor/zzx/widgets/Dropdown";
import type { ZzxPanelWidget } from "project-editor/zzx/widgets/Panel";
import type { ZzxScreenWidget } from "project-editor/zzx/widgets/Screen";
import type { ZzxTabWidget } from "project-editor/zzx/widgets/Tab";
import type { ZzxTabviewWidget } from "project-editor/zzx/widgets/Tabview";
import type { ZzxUserWidgetWidget } from "project-editor/zzx/widgets/UserWidget";

// zZX 家族：V1（ZZX 运行时）与 V3（LVGL 后端）
// 两套控件类各叫各的（ZzxLabelWidget / ZzxV3LabelWidget），共用的面板与查找逻辑走这里

/** V1 与 V3 都算 zZX 家族 */
export function isZzxFamilyProjectType(projectType: ProjectType) {
    return projectType === ProjectType.ZZX || projectType === ProjectType.ZZX_V3;
}

/** V3 工程（LVGL 8 后端）：样式面板给完整的状态 / 属性集 */
export function isZzxV3ProjectType(projectType: ProjectType) {
    return projectType === ProjectType.ZZX_V3;
}

/** LVGL 家族 + zZX 家族：这几类工程用 LVGL 那套控件/动作，EEZ 原生那批要排除掉 */
export function isLvglOrZzxProjectType(projectType: ProjectType) {
    return (
        projectType === ProjectType.LVGL ||
        projectType === ProjectType.ZZX ||
        projectType === ProjectType.ZZX_V3
    );
}

/** 控件类名前缀：V1 是 Zzx…，V3 是 ZzxV3… */
export function zzxWidgetClassPrefix(projectType: ProjectType) {
    return projectType === ProjectType.ZZX_V3 ? "ZzxV3" : "Zzx";
}

/** 按控件短名（Label / Button…）找类：先按工程家族找，再退回另一套 */
export function findZzxWidgetClass(
    widgetType: string,
    projectType: ProjectType
): EezClass | undefined {
    const prefixes =
        projectType === ProjectType.ZZX_V3 ? ["ZzxV3", "Zzx"] : ["Zzx", "ZzxV3"];

    for (const prefix of prefixes) {
        const cls = findClass(prefix + widgetType + "Widget");
        if (cls) {
            return cls;
        }
    }

    return undefined;
}

/** 画布渲染器用的控件名：ZzxV3LabelWidget 归一成 ZzxLabelWidget，好复用同一批 painter */
export function zzxRenderTypeName(type: string) {
    // 父对象可能是 Page（没有 type），原样返回让调用处的比较落空
    if (typeof type != "string") {
        return type;
    }
    return type.startsWith("ZzxV3") ? "Zzx" + type.substring(5) : type;
}

/** 工程用哪套控件基类：V1 走 ZzxWidgetClass，V3 走 ZzxV3WidgetClass */
export function getZzxWidgetBaseClass(projectStore: ProjectStore): EezClass {
    const projectType = projectStore.project.settings.general.projectType;

    return projectType === ProjectType.ZZX_V3
        ? ProjectEditor.ZzxV3WidgetClass
        : ProjectEditor.ZzxWidgetClass;
}

/** 该工程能用的控件类清单 */
export function getZzxWidgetClasses(
    projectStore: ProjectStore
): IObjectClassInfo[] {
    return getClassesDerivedFrom(projectStore, getZzxWidgetBaseClass(projectStore));
}

// 两套控件类互不相干，instanceof 判断一律走这几个函数，V1/V3 都认
// 类型谓词按 V1 类收窄：V3 类与 V1 类成员一致，收窄到 V1 后取成员照样成立

/** LVGL 面板回读运行时默认值要认的控件：纯 LVGL 控件 + V3 控件 */
export function isLvglRuntimeWidget(object: any): object is LVGLWidget {
    return (
        object instanceof ProjectEditor.LVGLWidgetClass ||
        object instanceof ProjectEditor.ZzxV3WidgetClass
    );
}

export function isZzxWidget(object: any): object is ZzxWidget {
    return (
        object instanceof ProjectEditor.ZzxWidgetClass ||
        object instanceof ProjectEditor.ZzxV3WidgetClass
    );
}

export function isZzxScreenWidget(object: any): object is ZzxScreenWidget {
    return (
        object instanceof ProjectEditor.ZzxScreenWidgetClass ||
        object instanceof ProjectEditor.ZzxV3ScreenWidgetClass
    );
}

export function isZzxUserWidgetWidget(
    object: any
): object is ZzxUserWidgetWidget {
    return (
        object instanceof ProjectEditor.ZzxUserWidgetWidgetClass ||
        object instanceof ProjectEditor.ZzxV3UserWidgetWidgetClass
    );
}

export function isZzxTabWidget(object: any): object is ZzxTabWidget {
    return (
        object instanceof ProjectEditor.ZzxTabWidgetClass ||
        object instanceof ProjectEditor.ZzxV3TabWidgetClass
    );
}

export function isZzxTabviewWidget(object: any): object is ZzxTabviewWidget {
    return (
        object instanceof ProjectEditor.ZzxTabviewWidgetClass ||
        object instanceof ProjectEditor.ZzxV3TabviewWidgetClass
    );
}

export function isZzxDropdownWidget(object: any): object is ZzxDropdownWidget {
    return (
        object instanceof ProjectEditor.ZzxDropdownWidgetClass ||
        object instanceof ProjectEditor.ZzxV3DropdownWidgetClass
    );
}

export function isZzxContainerWidget(object: any): object is ZzxContainerWidget {
    return (
        object instanceof ProjectEditor.ZzxContainerWidgetClass ||
        object instanceof ProjectEditor.ZzxV3ContainerWidgetClass
    );
}

export function isZzxPanelWidget(object: any): object is ZzxPanelWidget {
    return (
        object instanceof ProjectEditor.ZzxPanelWidgetClass ||
        object instanceof ProjectEditor.ZzxV3PanelWidgetClass
    );
}
