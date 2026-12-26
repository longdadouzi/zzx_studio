import {
    EezClass,
    IObjectClassInfo,
    ProjectType,
    getClassesDerivedFrom,
    isProperSubclassOf
} from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { mostReadable } from "eez-studio-shared/color";
import type { ProjectStore } from "project-editor/store";

// zEX 家族：V1（ZEX 运行时）和 V3（LVGL 后端）共用同一套面板规则
function isZexFamily(projectType: ProjectType) {
    return (
        projectType === ProjectType.ZEX || projectType === ProjectType.ZEX_V3
    );
}

export function getAllComponentClasses(
    projectStore: ProjectStore | undefined,
    baseClass: EezClass
) {
    let stockComponents = getClassesDerivedFrom(projectStore, baseClass);

    if (!projectStore) {
        return stockComponents;
    }

    stockComponents = stockComponents.filter(objectClassInfo => {
        if (
            objectClassInfo.objectClass ==
                ProjectEditor.UserWidgetWidgetClass ||
            objectClassInfo.objectClass ==
                ProjectEditor.LVGLUserWidgetWidgetClass ||
            objectClassInfo.objectClass ==
                ProjectEditor.ZexUserWidgetWidgetClass ||
            objectClassInfo.objectClass ==
                ProjectEditor.ZexV3UserWidgetWidgetClass ||
            objectClassInfo.objectClass ==
                ProjectEditor.CallActionActionComponentClass
        ) {
            return false;
        }

        const projectType = projectStore.project.settings.general.projectType;

        if (
            (projectStore.projectTypeTraits.isFirmware ||
                projectStore.projectTypeTraits.isLVGL ||
                isZexFamily(projectType)) &&
            projectStore.projectTypeTraits.hasFlowSupport
        ) {
            return (
                objectClassInfo.objectClass.classInfo.flowComponentId !=
                    undefined ||
                ((projectStore.projectTypeTraits.isLVGL ||
                    isZexFamily(projectType)) &&
                    isProperSubclassOf(
                        objectClassInfo.objectClass.classInfo,
                        ProjectEditor.WidgetClass.classInfo
                    ))
            );
        }

        return true;
    });

    const userWidgets: IObjectClassInfo[] = [];
    if (baseClass == ProjectEditor.WidgetClass) {
        if (isZexFamily(projectStore.project.settings.general.projectType)) {
            // ZEX 的用户控件：每个模板一条，拖进页面就是一个绑定了模板的实例
            const projectType =
                projectStore.project.settings.general.projectType;
            const widgetName =
                projectType === ProjectType.ZEX_V3
                    ? "ZexV3UserWidgetWidget"
                    : "ZexUserWidgetWidget";

            for (const page of projectStore.project.userWidgets || []) {
                userWidgets.push({
                    id: `${widgetName}<${page.name}>`,
                    name: widgetName,
                    objectClass:
                        projectType === ProjectType.ZEX_V3
                            ? ProjectEditor.ZexV3UserWidgetWidgetClass
                            : ProjectEditor.ZexUserWidgetWidgetClass,
                    displayName: page.name,
                    componentPaletteGroupName: "!7User Widgets",
                    props: {
                        userWidgetPageName: page.name,
                        width: page.width,
                        height: page.height
                    }
                });
            }
        } else {
            for (const pageAsset of projectStore.project._assets.pages) {
                if (pageAsset.page.isUsedAsUserWidget) {
                    const widgetName =
                        projectStore.projectTypeTraits.isLVGL ||
                        isZexFamily(
                            projectStore.project.settings.general.projectType
                        )
                            ? "LVGLUserWidgetWidget"
                            : "UserWidgetWidget";

                    userWidgets.push({
                        id: `${widgetName}<${pageAsset.name}>`,
                        name: widgetName,
                        objectClass:
                            projectStore.projectTypeTraits.isLVGL ||
                            isZexFamily(
                                projectStore.project.settings.general.projectType
                            )
                                ? ProjectEditor.LVGLUserWidgetWidgetClass
                                : ProjectEditor.UserWidgetWidgetClass,
                        displayName: pageAsset.name,
                        componentPaletteGroupName: "!7User Widgets",
                        props: {
                            userWidgetPageName: pageAsset.name,
                            width: pageAsset.page.width,
                            height: pageAsset.page.height
                        }
                    });
                }
            }
        }

        userWidgets.sort((a, b) =>
            a
                .displayName!.toLowerCase()
                .localeCompare(b.displayName!.toLowerCase())
        );
    }

    const userActions: IObjectClassInfo[] = [];
    if (
        baseClass == ProjectEditor.ActionComponentClass &&
        !isZexFamily(projectStore.project.settings.general.projectType)
    ) {
        for (const actionAsset of projectStore.project._assets.actions) {
            userActions.push({
                id: `CallActionActionComponent<${actionAsset.name}>`,
                name: "CallActionActionComponent",
                objectClass: ProjectEditor.CallActionActionComponentClass,
                displayName: actionAsset.name,
                componentPaletteGroupName: "!8User Actions",
                props: {
                    action: actionAsset.name
                }
            });
        }
        userActions.sort((a, b) =>
            a
                .displayName!.toLowerCase()
                .localeCompare(b.displayName!.toLowerCase())
        );
    }

    return [...stockComponents, ...userWidgets, ...userActions];
}

export function getComponentGroupName(
    componentClass: IObjectClassInfo
): string {
    const parts = componentClass.name.split("/");

    let groupName: string | undefined;

    if (parts.length == 1) {
        groupName =
            componentClass.componentPaletteGroupName != undefined
                ? componentClass.componentPaletteGroupName
                : componentClass.objectClass.classInfo
                      .componentPaletteGroupName;
        if (groupName) {
            if (!groupName.startsWith("!")) {
                groupName = "!4" + groupName;
            }
        } else {
            if (componentClass.name.endsWith("Widget")) {
                groupName = "!1Basic";
            } else if (componentClass.name.endsWith("ActionComponent")) {
                groupName = "!3Basic";
            } else {
                groupName = "!5Other components";
            }
        }
    } else if (parts.length == 2) {
        groupName = "!6" + parts[0];
    } else {
        groupName = "!1Basic";
    }

    return groupName;
}

// Groups sort order:
//  !1 -> "Common Widgets" and odther LVGL widget groups
//  !2 -> "LVGL Actions"
//  !3 -> "Common Actions"
//  !4 -> Built-in groups
//  !5 -> "Other components"
//  !6 -> Extensions
//  !7 -> "User Widgets"
//  !8 -> "User Actions"

// Temporarily keep only these action components in the Basic palette group.
const VISIBLE_BASIC_ACTION_COMPONENTS = new Set([
    "StartActionComponent",
    "EndActionComponent",
    "SetVariableActionComponent",
    "SwitchActionComponent",
    "CompareActionComponent",
    "DelayActionComponent",
    "LoopActionComponent",
    "CounterActionComponent"
]);

// Temporarily hide these action components from the GUI palette group.
const HIDDEN_GUI_ACTION_COMPONENTS = new Set([
    "SetColorThemeActionComponent"
]);

// Temporarily hide these widgets from the Basic palette group.
const HIDDEN_BASIC_WIDGETS = new Set([
    "LVGLButtonMatrixWidget",
    "LVGLTableWidget",
    "ZexButtonMatrixWidget",
    "ZexTableWidget",
    "ZexV3ButtonMatrixWidget",
    "ZexV3TableWidget"
]);

export function getGroups(
    allComponentClasses: IObjectClassInfo[],
    projectStore: ProjectStore | undefined,
    searchText: string | undefined
) {
    if (searchText) {
        searchText = searchText.toLowerCase();
    }

    const groups = new Map<string, IObjectClassInfo[]>();

    allComponentClasses.forEach(componentClass => {
        if (
            searchText &&
            (componentClass.displayName || componentClass.name)
                .toLowerCase()
                .indexOf(searchText) == -1
        ) {
            return;
        }

        if (projectStore) {
            const projectType = projectStore.project.settings.general.projectType;
            const enabledInPalette =
                componentClass.objectClass.classInfo.enabledInComponentPalette;

            if (
                enabledInPalette &&
                !enabledInPalette(projectType, projectStore)
            ) {
                return;
            }
        }

        const groupName = getComponentGroupName(componentClass);

        if (
            groupName === "!3Basic" &&
            !VISIBLE_BASIC_ACTION_COMPONENTS.has(componentClass.name)
        ) {
            return;
        }

        if (
            groupName === "!4GUI" &&
            HIDDEN_GUI_ACTION_COMPONENTS.has(componentClass.name)
        ) {
            return;
        }

        if (
            groupName === "!1Basic" &&
            HIDDEN_BASIC_WIDGETS.has(componentClass.name)
        ) {
            return;
        }

        let componentClasses = groups.get(groupName);
        if (!componentClasses) {
            componentClasses = [];
            groups.set(groupName, componentClasses);
        }
        componentClasses.push(componentClass);
    });

    return groups;
}

export function getComponentName(componentClassName: string) {
    const parts = componentClassName.split("/");
    let name;
    if (parts.length == 2) {
        name = parts[1];
    } else {
        name = componentClassName;
    }

    if (name.startsWith("LVGL") && !name.endsWith("ActionComponent")) {
        name = name.substring("LVGL".length);
    }

    if (name.endsWith("EmbeddedWidget")) {
        name = name.substring(0, name.length - "EmbeddedWidget".length);
    } else if (name.endsWith("DashboardWidget")) {
        name = name.substring(0, name.length - "DashboardWidget".length);
    } else if (name.endsWith("Widget")) {
        name = name.substring(0, name.length - "Widget".length);
    } else if (name.endsWith("ActionComponent")) {
        name = name.substring(0, name.length - "ActionComponent".length);
    }

    return name;
}

export function getComponentVisualData(
    componentClass: IObjectClassInfo,
    projectStore: ProjectStore | undefined
) {
    const classInfo = componentClass.objectClass.classInfo;

    let icon;

    if (classInfo.getIcon) {
        icon = classInfo.getIcon(undefined, componentClass, projectStore);
    }

    if (icon == undefined) {
        icon = classInfo.icon as any;
    }

    let label = componentClass.displayName
        ? componentClass.displayName
        : classInfo.componentPaletteLabel ||
          getComponentName(componentClass.name);

    let titleStyle: React.CSSProperties | undefined;
    if (classInfo.componentHeaderColor) {
        let backgroundColor;
        if (typeof classInfo.componentHeaderColor == "string") {
            backgroundColor = classInfo.componentHeaderColor;
        } else {
            backgroundColor = classInfo.componentHeaderColor(
                undefined,
                componentClass,
                projectStore
            );
        }

        titleStyle = {
            backgroundColor,
            color: mostReadable(backgroundColor, ["#fff", "#333"])
        };
    }

    return { icon, label, titleStyle };
}

export function getComponentGroupDisplayName(groupName: string) {
    if (groupName.startsWith("!")) {
        return groupName.substring(2);
    }
    return groupName;
}
