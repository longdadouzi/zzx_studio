import React from "react";
import { computed, makeObservable, observable, runInAction } from "mobx";

import {
    registerClass,
    makeDerivedClassInfo,
    PropertyType,
    EezObject,
    ClassInfo,
    MessageType,
    getId,
    getParent,
    IMessage,
    PropertyInfo,
    EnumItem,
    getClassByName,
    getObjectPropertyDisplayName
} from "project-editor/core/object";

import {
    ActionComponent,
    isFlowProperty,
    makeAssignableExpressionProperty
} from "project-editor/flow/component";

import {
    ValueType,
    getEnumFromType
} from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_LVGL_ACTION_API } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { humanize } from "eez-studio-shared/string";
import { _ } from "eez-studio-shared/i18n";
import {
    createObject,
    getAncestorOfType,
    getChildOfObject,
    getClassInfo,
    getListLabel,
    Message,
    ProjectStore,
    propertyNotFoundMessage,
    propertyNotSetMessage,
    Section
} from "project-editor/store";
import {
    findBitmap,
    findLvglStyle,
    findPage,
    Project,
    ProjectType
} from "project-editor/project/project";
import { Assets, DataBuffer } from "project-editor/build/assets";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { makeLvglExpressionProperty } from "project-editor/lvgl/expression-property";
import {
    buildAssignableExpression,
    buildExpression
} from "project-editor/flow/expression";
import {
    escapeCString,
    getZexUserWidgetTargets,
    getZexWidgetTargets
} from "project-editor/zex/widget-common";
import { makeEndInstruction } from "project-editor/flow/expression/instructions";
import { RightArrow } from "project-editor/ui-components/icons";
import { Dialog, showDialog } from "eez-studio-ui/dialog";
import { observer } from "mobx-react";
import { SearchInput } from "eez-studio-ui/search-input";
import { IListNode, List, ListContainer, ListItem } from "eez-studio-ui/list";
import { ColorFormat, ColorFormatType } from "project-editor/features/style/color-format";
import { lvglProperties, LVGLPropertiesGroup, LVGLPropertyInfo } from "project-editor/lvgl/style-catalog";
import { ZEX_ICON_ACTION } from "project-editor/zex/action-icons";

////////////////////////////////////////////////////////////////////////////////

type LvglActionPropertyType =
    | "boolean"
    | "integer"
    | "string"
    | `enum:${string}`
    | "screen"
    | "widget"
    | `widget:${string}`
    | "user-widget"
    | "group"
    | "style"
    | "image"
    | "style-property"
    | "style-value";

export interface IActionPropertyDefinition {
    name: string;
    type: LvglActionPropertyType;
    isAssignable?: boolean;
    helpText: string;
}

function getValueTypeFromActionPropertyType(
    actionPropertyType: LvglActionPropertyType
): ValueType {
    if (actionPropertyType == "screen") {
        return "string";
    }

    if (actionPropertyType.startsWith("widget:")) {
        return "string";
    }

    if (actionPropertyType == "user-widget") {
        return "string";
    }

    if (actionPropertyType == "group") {
        return "string";
    }

    if (actionPropertyType == "style") {
        return "string";
    }

    if (actionPropertyType == "image") {
        return "string";
    }

    if (actionPropertyType == "style-property") {
        return "integer";
    }

    if (actionPropertyType == "style-value") {
        return "any";
    }

    return actionPropertyType as ValueType;
}

////////////////////////////////////////////////////////////////////////////////

export interface IActionDefinition {
    id: number;
    name: string;
    displayName?: string;
    group: string;
    properties: IActionPropertyDefinition[];
    defaults: any;
    label?: (
        propertyValues: string[],
        propertyNames: string[]
    ) => React.ReactNode;
    helpText: string;
    disabled?: (project: Project) => string | false;
}

export const actionDefinitions: IActionDefinition[] = [];
const actionClasses = new Map<string, typeof ZexV3ActionType>();
const actionNameToActionId = new Map<string, number>();
const actionIdToActionName = new Map<number, string>();

function getActionDisplayName(actionDefinition: IActionDefinition) {
    return (actionDefinition.displayName || humanize(actionDefinition.name))
        .split(" ")
        .map(word =>
            word == "to" ? word : word[0].toUpperCase() + word.substring(1)
        )
        .join(" ");
}

function getStyleProperties(actionType: ZexV3ActionType): EnumItem[] {
    const lvglVersion = ProjectEditor.getProject(actionType).settings.general.lvglVersion;

    const styleProperties: EnumItem[] = [];

    for (const propertiesGroup of lvglProperties) {
        for (const styleProperty of propertiesGroup.properties) {
            const code = styleProperty.lvglStyleProp.code[lvglVersion];
            if (code === undefined) {
                continue;
            }

            const propertyName = getObjectPropertyDisplayName(
                actionType,
                styleProperty
            );

            styleProperties.push({
                id: styleProperty.name,
                label: `${propertiesGroup.groupName} / ${propertyName}`
            });
        }
    }

    return styleProperties;
}

function findStyleProperty(actionType: ZexV3ActionType, name: string): {propertiesGroup: LVGLPropertiesGroup | undefined, styleProperty: LVGLPropertyInfo | undefined, code: number| undefined} {
    const lvglVersion = ProjectEditor.getProject(actionType).settings.general.lvglVersion;

    for (const propertiesGroup of lvglProperties) {
        for (const styleProperty of propertiesGroup.properties) {
            if (styleProperty.name == name) {
                const code = styleProperty.lvglStyleProp.code[lvglVersion];
                return {propertiesGroup, styleProperty, code};
            }
        }
    }

    return {propertiesGroup: undefined, styleProperty: undefined, code: undefined};
}

function getStyleProperty(actionType: ZexV3ActionType) {
    for (const propertiesGroup of lvglProperties) {
        for (const styleProperty of propertiesGroup.properties) {
            if (styleProperty.name == (actionType as any).property) {
                return styleProperty;
            }
        }
    }

    return undefined;
}

export function registerAction(actionDefinition: IActionDefinition) {
    actionDefinitions.push(actionDefinition);

    if (actionNameToActionId.has(actionDefinition.name)) {
        throw "duplicate LVGL action name";
    }
    if (actionIdToActionName.has(actionDefinition.id)) {
        throw "duplicate LVGL action name";
    }

    actionNameToActionId.set(actionDefinition.name, actionDefinition.id);
    actionIdToActionName.set(actionDefinition.id, actionDefinition.name);

    const properties: PropertyInfo[] = [];

    actionDefinition.properties.forEach(actionProperty => {
        const expressionType = getValueTypeFromActionPropertyType(
            actionProperty.type
        );

        if (actionProperty.isAssignable) {
            properties.push(
                makeAssignableExpressionProperty(
                    {
                        name: actionProperty.name,
                        displayName: `Store ${actionProperty.name} into`,
                        type: PropertyType.MultilineText
                    },
                    expressionType
                )
            );
        } else {
            let enumItems:
                | ((actionType: ZexV3ActionType) => EnumItem[])
                | undefined;
            let enumDisallowUndefined = true;
            let enumGroupSeparator: string | undefined = undefined;

            let referencedObjectCollectionPath: string | undefined;

            if (actionProperty.type.startsWith("enum:")) {
                enumItems = (actionType: ZexV3ActionType) => {
                    let enumItems = [];

                    const enumType = getEnumFromType(
                        ProjectEditor.getProject(actionType),
                        actionProperty.type
                    );
                    if (enumType) {
                        for (const member of enumType.members) {
                            enumItems.push({
                                id: member.name,
                                label: member.name
                            });
                        }
                    }

                    return enumItems;
                };
            } else if (actionProperty.type == "screen") {
                referencedObjectCollectionPath = "userPages";
            } else if (actionProperty.type.startsWith("widget")) {
                enumItems = (actionType: ZexV3ActionType) => {
                    const widgetType = actionProperty.type.slice(
                        "widget:".length
                    );

                    return getZexWidgetTargets(actionType, widgetType).map(
                        target => ({
                            id: target.id,
                            label: target.label
                        })
                    );
                };
                referencedObjectCollectionPath = "";
            } else if (actionProperty.type == "user-widget") {
                enumItems = (actionType: ZexV3ActionType) => {
                    return getZexUserWidgetTargets(actionType).map(target => ({
                        id: target.id,
                        label: target.label
                    }));
                };
                referencedObjectCollectionPath = "";
            } else if (actionProperty.type == "style") {
                referencedObjectCollectionPath = "allLvglStyles";
            } else if (actionProperty.type == "image") {
                referencedObjectCollectionPath = "bitmaps";
            } else if (actionProperty.type == "group") {
                referencedObjectCollectionPath = "lvglGroups/groups";
            } else if (actionProperty.type == "style-property") {
                enumDisallowUndefined = false;
                enumGroupSeparator = " / ";
                enumItems = (actionType: ZexV3ActionType) => {
                    return getStyleProperties(actionType);
                };
            } else if (actionProperty.type == "style-value") {
                enumDisallowUndefined = false;
                enumItems = (actionType: ZexV3ActionType) => {
                    const styleProperty = getStyleProperty(actionType);
                    if (styleProperty && styleProperty.type == PropertyType.Enum) {
                        if (styleProperty.enumItems) {
                            if (typeof styleProperty.enumItems == "function") {
                                return styleProperty.enumItems(actionType);
                            }
                            return styleProperty.enumItems;
                        }
                    }
                    return [];
                };
            }

            const lvglExpressionProperty = makeLvglExpressionProperty(
                actionProperty.name,
                expressionType,
                "input",
                ["literal", "expression"],
                {
                    dynamicType: (actionType: ZexV3ActionType) => {
                        if (referencedObjectCollectionPath != undefined) {
                            return PropertyType.ObjectReference;
                        }

                        if (actionProperty.type == "style-value") {
                            const styleProperty = getStyleProperty(actionType);
                            if (styleProperty) {
                                if (styleProperty.name == "text_font") {
                                    return PropertyType.Enum;
                                }
                                if (styleProperty.type == PropertyType.ThemedColor || styleProperty.type == PropertyType.ObjectReference || styleProperty.type == PropertyType.Enum) {
                                    return styleProperty.type;
                                }
                                return PropertyType.Number;
                            }
                        }

                        if (enumItems != undefined) {
                            return PropertyType.Enum;
                        }

                        return expressionType == "integer" ||
                            expressionType == "float" ||
                            expressionType == "double"
                            ? PropertyType.Number
                            : expressionType == "boolean"
                            ? PropertyType.Boolean
                            : PropertyType.MultilineText;
                    },
                    enumItems,
                    enumDisallowUndefined,
                    enumGroupSeparator,
                    checkboxStyleSwitch: true,
                    referencedObjectCollectionPath,
                    dynamicTypeReferencedObjectCollectionPath: (actionType: ZexV3ActionType) => {
                        if (actionProperty.type == "style-value") {
                            const styleProperty = getStyleProperty(actionType);
                            if (styleProperty) {
                                return styleProperty.referencedObjectCollectionPath;
                            }
                        }
                        return referencedObjectCollectionPath;
                    },
                    lvglActionPropertyType: actionProperty.type
                }
            );

            properties.push(...lvglExpressionProperty);
        }
    });

    const defaultValue = Object.assign({}, actionDefinition.defaults);

    actionDefinition.properties.forEach(propertyDefinition => {
        if (!propertyDefinition.isAssignable) {
            defaultValue[propertyDefinition.name + "Type"] = "literal";
        }
    });

    const actionDisplayName = getActionDisplayName(actionDefinition);

    const actionClass = class extends ZexV3ActionType {
        static classInfo = makeDerivedClassInfo(ZexV3ActionType.classInfo, {
            properties,
            label: () => actionDisplayName,
            defaultValue,
            listLabel: (action: ZexV3ActionType, collapsed: boolean) => {
                if (!collapsed) {
                    return actionDisplayName;
                }

                const propertyNames = actionDefinition.properties.map(actionProperty => humanize(actionProperty.name));
                const propertyValues = actionDefinition.properties.map(actionProperty => {
                    let value = (action as any)[actionProperty.name];

                    if (typeof value == "boolean") {
                        value = value ? "ON" : "OFF";
                    } else if (
                        actionProperty.isAssignable ||
                        (action as any)[actionProperty.name + "Type"] == "expression"
                    ) {
                        value = `{${value}}`;
                    } else if (actionProperty.type == "style-property") {
                        const enumItems = getStyleProperties(action);

                        const enumItem = enumItems.find(item => item.id == value);

                        if (enumItem) {
                            value = `${enumItem.label!.split(" / ")[1]}`;
                        } else {
                            value = `<unknown>`;
                        }
                    }

                    return value;
                });

                let propertiesDescription: React.ReactNode;
                if (actionDefinition.label) {
                    propertiesDescription = actionDefinition.label(propertyValues, propertyNames);
                } else {
                    propertiesDescription = actionDefinition.properties.map((actionProperty, i) => {
                        return (
                            <>
                                <i>{propertyNames[i]}</i>
                                {actionProperty.isAssignable ? <RightArrow /> : "="}
                                {propertyValues[i]}
                                {i < actionDefinition.properties.length - 1 && ", "}
                            </>
                        );
                    });
                }

                return (
                    <>
                        <b>{actionDisplayName}</b>&nbsp;
                        {propertiesDescription}
                    </>
                );
            },

            updateObjectValueHook(object: ZexV3ActionType, values) {
                const projectStore = ProjectEditor.getProjectStore(object);

                for (const key of Object.keys(values)) {
                    if (key.endsWith("Type")) {
                        const propertyName = key.slice(0, -"Type".length);
                        const propertyDefinition = actionDefinition.properties.find(
                            propertyDefinition => propertyDefinition.name == propertyName
                        );
                        if (propertyDefinition) {
                            let type: string = propertyDefinition.type;

                            if (propertyDefinition.type == "style-value") {
                                const styleProperty = getStyleProperty(object);
                                if (styleProperty && styleProperty.type == PropertyType.Enum && styleProperty.lvglStyleProp.buildPrefix) {
                                    type = `enum:${styleProperty.lvglStyleProp.buildPrefix.slice(0, -1)}`;
                                }
                            }

                            if (type.startsWith("enum:")) {
                                const enumName = type.slice("enum:".length);

                                if (values[key] == "expression" && (object as any)[key] == "literal") {
                                    projectStore.updateObject(object, {
                                        [propertyName]: `${enumName}.${(object as any)[propertyName]}`
                                    });
                                } else if (values[key] == "literal" && (object as any)[key] == "expression") {
                                    if ((object as any)[propertyName].startsWith(enumName + ".")) {
                                        let value = (object as any)[propertyName].slice((enumName + ".").length);

                                        const enumType = getEnumFromType(projectStore.project, `enum:${enumName}`);
                                        if (enumType) {
                                            if (!enumType.members.find(member => member.name == value)) {
                                                value = enumType.members[0].name;
                                            }
                                        } else {
                                            value = "";
                                        }

                                        projectStore.updateObject(object, {
                                            [propertyName]: value
                                        });
                                    }
                                }
                            }
                        }
                    }
                }

                if (object.action == "objStyleSetProperty") {
                    if ("property" in values) {
                        const oldStylePropertyName = (object as any).property;
                        const newStylePropertyName = values.property;

                        const oldStyleProperty = findStyleProperty(object, oldStylePropertyName);
                        const newStyleProperty = findStyleProperty(object, newStylePropertyName);

                        if (
                            !oldStyleProperty ||
                            !oldStyleProperty.styleProperty ||
                            !newStyleProperty ||
                            !newStyleProperty.styleProperty ||
                            oldStyleProperty.styleProperty.type != newStyleProperty.styleProperty.type
                        ) {
                            projectStore.updateObject(object, {
                                 value: undefined   
                            });
                        }
                    }
                }
            },

            check: (object: ZexV3ActionType, messages: IMessage[]) => {
                const projectStore = ProjectEditor.getProjectStore(object);

                if (actionDefinition.disabled) {
                    const errorMessage = actionDefinition.disabled(projectStore.project);
                    if (errorMessage !== false) {
                        messages.push(new Message(MessageType.ERROR, errorMessage, object));
                        return;
                    }
                }

                const component = getAncestorOfType<ZexV3ActionComponent>(object, ZexV3ActionComponent.classInfo);
                if (component) {
                    for (const propertyInfo of properties) {
                        if (propertyInfo.expressionType == undefined) {
                            continue;
                        }

                        if (
                            (object as any)[propertyInfo.name + "Type"] == "expression" ||
                            isFlowProperty(object, propertyInfo, ["assignable"])
                        ) {
                            ProjectEditor.checkProperty(projectStore, component, messages, object, propertyInfo);
                        } else {
                            const project = ProjectEditor.getProject(object);
                            const value = (object as any)[propertyInfo.name];

                            if (propertyInfo.lvglActionPropertyType == "style-property") {
                                const { propertiesGroup, styleProperty, code } = findStyleProperty(object, value);
                                if (!propertiesGroup || !styleProperty) {
                                    messages.push(
                                        new Message(
                                            MessageType.ERROR,
                                            `Unknown style property "${value}"`,
                                            getChildOfObject(object, propertyInfo.name)
                                        )
                                    );
                                } else if (code == undefined) {
                                    const propertyName = getObjectPropertyDisplayName(
                                        object,
                                        styleProperty
                                    );                                    
                                    messages.push(
                                        new Message(
                                            MessageType.ERROR,
                                            `Style property "${propertiesGroup.groupName} / ${propertyName}" doesn't exists in LVGL version ${project.settings.general.lvglVersion}`,
                                            getChildOfObject(object, propertyInfo.name)
                                        )
                                    );
                                }
                            } else if (propertyInfo.lvglActionPropertyType == "screen") {
                                if (!value) {
                                    messages.push(propertyNotSetMessage(object, propertyInfo.name));
                                } else {
                                    let page = findPage(project, value);
                                    if (!page) {
                                        messages.push(propertyNotFoundMessage(object, propertyInfo.name));
                                    }
                                }
                            } else if (propertyInfo.lvglActionPropertyType == "user-widget") {
                                if (!value) {
                                    messages.push(propertyNotSetMessage(object, propertyInfo.name));
                                } else {
                                    const target = getZexUserWidgetTargets(object).find(
                                        target => target.id == value
                                    );

                                    if (target == undefined) {
                                        messages.push(propertyNotFoundMessage(object, propertyInfo.name));
                                    }
                                }
                            } else if (propertyInfo.lvglActionPropertyType?.startsWith("widget")) {
                                if (!value) {
                                    messages.push(propertyNotSetMessage(object, propertyInfo.name));
                                } else {
                                    const widgetType = propertyInfo.lvglActionPropertyType.slice("widget:".length);

                                    const target = getZexWidgetTargets(object, "").find(
                                        target => target.id == value
                                    );

                                    if (target == undefined) {
                                        messages.push(propertyNotFoundMessage(object, propertyInfo.name));
                                    } else if (widgetType) {
                                        const classInfo = getClassInfo(target.widget);
                                        const expectedClassInfo = getClassByName(
                                            project._store,
                                            `ZexV3${widgetType}Widget`
                                        )?.classInfo;

                                        if (classInfo != expectedClassInfo) {
                                            messages.push(
                                                new Message(
                                                    MessageType.ERROR,
                                                    `Invalid widget type`,
                                                    getChildOfObject(target.widget, propertyInfo.name)
                                                )
                                            );
                                        }
                                    }
                                }
                            } else if (propertyInfo.lvglActionPropertyType == "group") {
                                if (value) {
                                    if (!projectStore.project.lvglGroups.groups.some(group => group.name == value)) {
                                        messages.push(propertyNotFoundMessage(object, propertyInfo.name));
                                    }
                                } else {
                                    messages.push(propertyNotSetMessage(object, propertyInfo.name));
                                }
                            } else if (propertyInfo.lvglActionPropertyType == "style") {
                                if (value) {
                                    const lvglStyle = findLvglStyle(projectStore.project, value);

                                    if (!lvglStyle) {
                                        messages.push(propertyNotFoundMessage(object, propertyInfo.name));
                                    }
                                } else {
                                    messages.push(propertyNotSetMessage(object, propertyInfo.name));
                                }
                            } else if (propertyInfo.lvglActionPropertyType == "image") {
                                if (value) {
                                    const bitmap = findBitmap(ProjectEditor.getProject(object), value);

                                    if (!bitmap) {
                                        messages.push(propertyNotFoundMessage(object, propertyInfo.name));
                                    }
                                } else {
                                    messages.push(propertyNotSetMessage(object, propertyInfo.name));
                                }
                            } else if (propertyInfo.lvglActionPropertyType?.startsWith("enum:")) {
                                if (value) {
                                    const enumType = getEnumFromType(project, propertyInfo.lvglActionPropertyType);
                                    if (!enumType || !enumType.members.find(member => member.name == value)) {
                                        messages.push(propertyNotFoundMessage(object, propertyInfo.name));
                                    }
                                } else {
                                    messages.push(propertyNotSetMessage(object, propertyInfo.name));
                                }
                            } else if (value == undefined) {
                                messages.push(propertyNotSetMessage(object, propertyInfo.name));
                            }
                        }
                    }
                }
            }
        });

        override makeEditable() {
            super.makeEditable();

            const observables: any = {};

            actionDefinition.properties.forEach(propertyInfo => {
                (this as any)[propertyInfo.name] = undefined;
                observables[propertyInfo.name] = observable;

                if (!propertyInfo.isAssignable) {
                    (this as any)[propertyInfo.name + "Type"] = undefined;
                    observables[propertyInfo.name + "Type"] = observable;
                }
            });

            makeObservable(this, observables);
        }
    };

    actionClasses.set(actionDefinition.name, actionClass);
}

////////////////////////////////////////////////////////////////////////////////

async function showNewLVGLActionDialog(project: Project) {
    return new Promise<string | null>(resolve => {
        const onOk = (value: string) => {
            resolve(value);
        };

        const onCancel = () => {
            resolve(null);
        };

        runInAction(() => {
            newLVGLActionDialogState.project = project;
            newLVGLActionDialogState.searchText = "";
            newLVGLActionDialogState._selectedActionName = undefined;
        });

        showDialog(<NewLVGLActionDialog onOk={onOk} onCancel={onCancel} />);
    });
}

////////////////////////////////////////////////////////////////////////////////

class NewLVGLActionDialogState {
    project: Project;
    searchText: string = "";
    _selectedGroup: string | undefined;
    _selectedActionName: string | undefined;

    constructor() {
        makeObservable(this, {
            project: observable,
            searchText: observable,
            _selectedGroup: observable,
            _selectedActionName: observable,
            groups: computed,
            searchFilteredActionDefinitions: computed,
            filteredActionDefinitions: computed
        });
    }

    onSearchChange = (event: any) => {
        runInAction(() => {
            this.searchText = $(event.target).val() as string;
            this._selectedActionName = this.filteredActionDefinitions[0]?.name;
        });
    };

    get groups() {
        const groups: string[] = [];

        for (const actionDefinition of actionDefinitions) {
            if (
                this.searchFilteredActionDefinitions.indexOf(
                    actionDefinition
                ) != -1 &&
                groups.indexOf(actionDefinition.group) == -1
            ) {
                groups.push(actionDefinition.group);
            }
        }
        return groups;
    }

    get selectedGroup() {
        if (
            this._selectedGroup &&
            this.groups.indexOf(this._selectedGroup) != -1
        ) {
            return this._selectedGroup;
        }
        return this.groups[0];
    }

    set selectedGroup(group: string) {
        runInAction(() => {
            this._selectedGroup = group;
        });
    }

    get selectedActionName() {
        return (
            this._selectedActionName || this.filteredActionDefinitions[0]?.name
        );
    }

    set selectedActionName(name: string) {
        runInAction(() => {
            this._selectedActionName = name;
        });
    }

    get searchFilteredActionDefinitions() {
        return actionDefinitions.filter(actionDefinition => {
            if (actionDefinition.disabled) {
                if (actionDefinition.disabled(this.project) !== false) {
                    return false;
                }
            }

            return getActionDisplayName(actionDefinition)
                .toLowerCase()
                .includes(this.searchText.toLowerCase());
        });
    }

    get filteredActionDefinitions() {
        return this.searchFilteredActionDefinitions.filter(
            actionDefinition => actionDefinition.group == this.selectedGroup
        );
    }
}

const newLVGLActionDialogState = new NewLVGLActionDialogState();

const NewLVGLActionDialog = observer(
    class NewLVGLActionDialog extends React.Component<{
        onOk: (value: string) => void;
        onCancel: () => void;
    }> {
        ref = React.createRef<HTMLDivElement>();

        open: boolean = true;

        constructor(props: any) {
            super(props);

            makeObservable(this, {
                open: observable,
                nodes: computed
            });
        }

        get groupNodes() {
            const nodes: IListNode<string>[] = [];

            for (const group of newLVGLActionDialogState.groups) {
                nodes.push({
                    id: group,
                    label: group,
                    data: group,
                    selected: group == newLVGLActionDialogState.selectedGroup
                });
            }

            return nodes;
        }

        get nodes() {
            const nodes: IListNode<IActionDefinition>[] = [];

            for (const actionDefinition of newLVGLActionDialogState.filteredActionDefinitions) {
                const actionDisplayName =
                    getActionDisplayName(actionDefinition);

                if (
                    actionDisplayName
                        .toLowerCase()
                        .indexOf(
                            newLVGLActionDialogState.searchText.toLowerCase()
                        ) == -1
                ) {
                    continue;
                }

                nodes.push({
                    id: actionDefinition.name,
                    label: actionDisplayName,
                    data: actionDefinition,
                    selected:
                        actionDefinition.name ==
                        newLVGLActionDialogState.selectedActionName
                });
            }

            return nodes;
        }

        onOkEnabled = () => {
            return !!newLVGLActionDialogState.selectedActionName;
        };

        onOk = () => {
            this.props.onOk(newLVGLActionDialogState.selectedActionName);
            return true;
        };

        onDoubleClick = () => {
            if (newLVGLActionDialogState.selectedActionName) {
                this.onOk();
                runInAction(() => {
                    this.open = false;
                });
            }
        };

        componentDidMount(): void {
            const element = this.ref.current?.querySelector(
                ".EezStudio_ListItem.EezStudio_Selected"
            );
            if (element) {
                element.scrollIntoView({
                    block: "nearest",
                    behavior: "auto"
                });
            }
        }

        render() {
            return (
                <Dialog
                    open={this.open}
                    modal={true}
                    backdrop="static"
                    title={"Add a New ZEX Action"}
                    okEnabled={this.onOkEnabled}
                    onOk={this.onOk}
                    onCancel={this.props.onCancel}
                >
                    <div
                        ref={this.ref}
                        className="EezStudio_NewLVGLActionDialog"
                    >
                        <SearchInput
                            searchText={newLVGLActionDialogState.searchText}
                            onClear={() => {
                                newLVGLActionDialogState.searchText = "";
                            }}
                            onChange={newLVGLActionDialogState.onSearchChange}
                            onKeyDown={newLVGLActionDialogState.onSearchChange}
                        />
                        <div className="EezStudio_NewLVGLActionDialog_Content">
                            <ListContainer tabIndex={0}>
                                <List
                                    nodes={this.groupNodes}
                                    renderNode={(node: IListNode<string>) => {
                                        return <ListItem label={node.label} />;
                                    }}
                                    selectNode={(node: IListNode<string>) => {
                                        newLVGLActionDialogState.selectedGroup =
                                            node.data;
                                    }}
                                ></List>
                            </ListContainer>
                            <ListContainer tabIndex={0}>
                                <List
                                    nodes={this.nodes}
                                    renderNode={(
                                        node: IListNode<IActionDefinition>
                                    ) => {
                                        return <ListItem label={node.label} />;
                                    }}
                                    selectNode={(
                                        node: IListNode<IActionDefinition>
                                    ) => {
                                        newLVGLActionDialogState.selectedActionName =
                                            node.data.name;
                                    }}
                                    onDoubleClick={this.onDoubleClick}
                                ></List>
                            </ListContainer>
                        </div>
                    </div>
                </Dialog>
            );
        }
    }
);

////////////////////////////////////////////////////////////////////////////////

interface IBuildProperties {
    name: string;
    expression: string;
    isAssignable: boolean;
    isHidden: boolean;
    isBuildable: boolean;
}

export class ZexV3ActionType extends EezObject {
    action: string;

    static classInfo: ClassInfo = {
        getClass: function (projectStore: ProjectStore, jsObject: any) {
            if (jsObject.action == "ObjectSetX") jsObject.action = "objSetX";

            const actionClass = actionClasses.get(jsObject.action);
            if (actionClass) {
                return actionClass;
            }

            return ZexV3ActionType;
        },

        properties: [
            {
                name: "action",
                displayName: (object: ZexV3ActionType) => {
                    const actions = getParent(object) as ZexV3ActionType[];
                    if (actions.length < 2) {
                        return "Action";
                    }
                    return `Action #${actions.indexOf(object) + 1}`;
                },
                type: PropertyType.Enum,
                enumItems: [...actionClasses.keys()].map(id => ({
                    id
                })),
                enumDisallowUndefined: true,
                hideInPropertyGrid: true
            }
        ],

        newItem: async (object: ZexV3ActionType[]) => {
            const project = ProjectEditor.getProject(object);

            const action = await showNewLVGLActionDialog(project);

            if (!action) {
                return undefined;
            }

            const actionTypeProperties = {
                action
            };

            let actionTypeObject;

            const ActionClass = actionClasses.get(action)!;

            actionTypeObject = createObject<ZexV3ActionType>(
                project._store,
                Object.assign(
                    actionTypeProperties,

                    ActionClass.classInfo.defaultValue
                ),
                ActionClass
            );

            return actionTypeObject;
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            action: observable
        });
    }

    getExpression(assets: Assets, propertyInfo: PropertyInfo) {
        let value = (this as any)[propertyInfo.name];

        if (isFlowProperty(this, propertyInfo, ["assignable"])) {
            return value;
        }

        let valueType = (this as any)[propertyInfo.name + "Type"] ?? "literal";

        if (typeof value == "number") {
            return value.toString();
        }

        if (typeof value == "boolean") {
            return value ? "true" : "false";
        }

        if (valueType == "literal") {
            if (propertyInfo.lvglActionPropertyType == "style-property") {
                const { code } = findStyleProperty(this, value);
                if (code != undefined) {
                    return code;
                } else {
                    return 0;
                }
            } else if (propertyInfo.lvglActionPropertyType == "boolean") {
                return value ? "true" : "false";
            } else if (propertyInfo.lvglActionPropertyType == "integer") {
                return value;
            } else if (propertyInfo.lvglActionPropertyType == "string") {
                return escapeCString(value ?? "");
            } else if (propertyInfo.lvglActionPropertyType == "style-value") {
                const styleProperty = getStyleProperty(this);
                if (!styleProperty) {
                    return 0;
                }
                
                const projectStore = ProjectEditor.getProjectStore(this);

                if (styleProperty.lvglStyleProp.valueToNum) {
                    return styleProperty.lvglStyleProp.valueToNum(value, projectStore);
                }

                if (styleProperty.type == PropertyType.ThemedColor) {
                    const cf = ColorFormat.parse(value, projectStore.project);

                    if (cf.formatType == ColorFormatType.THEME_NAME) {
                        const colorIndex = projectStore.project.colorToIndexMap.get(cf.name);
                        if (colorIndex != undefined) {
                            return `Flow.getThemeColor(${colorIndex})`;
                        } else {
                            return "0";
                        }
                    } else if (cf.formatType == ColorFormatType.DARKEN || cf.formatType == ColorFormatType.LIGHTEN) {
                        if (cf.innerColor!.formatType == ColorFormatType.THEME_NAME) {
                            const colorIndex = projectStore.project.colorToIndexMap.get(cf.innerColor!.name);
                            if (colorIndex != undefined) {
                                let level = cf.levelFormat == "decimal" ? cf.level : Math.min(Math.max(Math.round(cf.level * 255 / 100), 0), 255);
                                if (cf.formatType == ColorFormatType.DARKEN) {
                                    return `LVGL.colorDarken(Flow.getThemeColor(${colorIndex}), ${level})`;
                                } else {
                                    return `LVGL.colorLighten(Flow.getThemeColor(${colorIndex}), ${level})`;
                                }
                            } else {
                                return "0";
                            }
                        }
                    }

                    return cf.getHexNumString();
                }

                if (styleProperty.name == "text_font" || styleProperty.type == PropertyType.ObjectReference) {
                    return escapeCString(value ?? "");
                }

                return value;
            } else if (
                propertyInfo.lvglActionPropertyType?.startsWith("enum:")
            ) {
                const enumType = getEnumFromType(
                    assets.projectStore.project,
                    propertyInfo.expressionType!
                );
                if (enumType) {
                    const enumMember = enumType.members.find(
                        member => member.name == value
                    );
                    if (enumMember) {
                        return enumMember.value.toString();
                    }
                }
                return 0;
            } else if (propertyInfo.lvglActionPropertyType == "screen") {
                return assets.getPageIndex(this, propertyInfo.name);
            } else if (
                propertyInfo.lvglActionPropertyType?.startsWith("widget")
            ) {
                return assets.lvglBuild.getWidgetObjectIndexByName(this, value);
            } else if (propertyInfo.lvglActionPropertyType == "group") {
                return assets.projectStore.project.lvglGroups.groups.findIndex(
                    group => group.name == value
                );
            } else if (propertyInfo.lvglActionPropertyType == "style") {
                const lvglStyle = findLvglStyle(
                    assets.projectStore.project,
                    value
                );

                if (lvglStyle) {
                    return assets.projectStore.lvglIdentifiers.styles.indexOf(
                        lvglStyle
                    );
                } else {
                    return -1;
                }
            } else if (propertyInfo.lvglActionPropertyType == "image") {
                return escapeCString(value ?? "");
            }
        }
        return value;
    }

    getBuildProperties(assets: Assets): IBuildProperties[] {
        const classInfo = getClassInfo(this);
        return classInfo.properties
            .filter(propertyInfo => propertyInfo.expressionType != undefined)
            .map(propertyInfo => ({
                name: propertyInfo.name,
                expression: this.getExpression(assets, propertyInfo),
                isAssignable: isFlowProperty(this, propertyInfo, [
                    "assignable"
                ]),
                isHidden: false,
                isBuildable: true
            }));
    }
}

////////////////////////////////////////////////////////////////////////////////

export class ZexV3ActionComponent extends ActionComponent {
    actions: ZexV3ActionType[];

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_LVGL_ACTION_API,
        componentPaletteGroupName: "!2ZEX",
        componentPaletteLabel: _("zex.component", "ZEX"),
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZEX_V3,
        properties: [
            {
                name: "actions",
                type: PropertyType.Array,
                typeClass: ZexV3ActionType,
                propertyGridGroup: specificGroup,
                partOfNavigation: false,
                enumerable: false,
                defaultValue: []
            }
        ],
        beforeLoadHook: (object: ZexV3ActionComponent, objectJs: any) => {
            if (objectJs.action != undefined) {
                if (objectJs.action == "CHANGE_SCREEN") {
                    let action: any = {
                        action: objectJs.action
                    };

                    action.screen =
                        objectJs.changeScreenTarget ?? objectJs.screen;
                    action.fadeMode =
                        objectJs.changeScreenFadeMode ?? objectJs.fadeMode;
                    action.speed = objectJs.changeScreenSpeed ?? objectJs.speed;
                    action.delay = objectJs.changeScreenDelay ?? objectJs.delay;

                    objectJs.actions = [action];
                } else if (objectJs.action == "PLAY_ANIMATION") {
                    objectJs.actions = objectJs.animItems.map((item: any) => {
                        let action: any = {
                            action: objectJs.action
                        };

                        action.target = objectJs.animTarget;
                        action.property = item.property;
                        action.start = item.start;
                        action.end = item.end;
                        action.delay = objectJs.animDelay + item.delay;
                        action.time = item.time;
                        action.relative = item.relative;
                        action.instant = item.instant;
                        action.path = item.path;

                        return action;
                    });
                } else if (objectJs.action == "SET_PROPERTY") {
                    let action: any = {
                        action: objectJs.action
                    };

                    action.targetType = objectJs.setPropTargetType;
                    action.target = objectJs.setPropTarget;
                    action.property = objectJs.setPropProperty;
                    action.value = objectJs.setPropValue;
                    action.valueType = objectJs.setPropValueType;
                    action.animated = objectJs.setPropAnim;

                    objectJs.actions = [action];
                }

                delete objectJs.screen;
                delete objectJs.changeScreenTarget;
                delete objectJs.fadeMode;
                delete objectJs.changeScreenFadeMode;
                delete objectJs.speed;
                delete objectJs.changeScreenSpeed;
                delete objectJs.delay;
                delete objectJs.changeScreenDelay;

                delete objectJs.animTarget;
                delete objectJs.animDelay;
                delete objectJs.animItems;

                delete objectJs.setPropTargetType;
                delete objectJs.setPropTarget;
                delete objectJs.setPropProperty;
                delete objectJs.setPropAnim;
                delete objectJs.setPropValue;
                delete objectJs.setPropValueType;
            }

            for (const actionJs of objectJs.actions) {
                switch (actionJs.action) {
                    case "CHANGE_SCREEN":
                        if (actionJs.showPreviousScreen == true) {
                            actionJs.action = "changeToPreviousScreen";
                        } else {
                            actionJs.action = "changeScreen";
                            actionJs.screenType = "literal";
                        }
                        actionJs.fadeModeType = "literal";
                        actionJs.speedType = "literal";
                        actionJs.delayType = "literal";
                        break;
                    case "PLAY_ANIMATION":
                        switch (actionJs.property) {
                            case "POSITION_X":
                                actionJs.action = "animX";
                                break;
                            case "POSITION_Y":
                                actionJs.action = "animY";
                                break;
                            case "WIDTH":
                                actionJs.action = "animWidth";
                                break;
                            case "HEIGHT":
                                actionJs.action = "animHeight";
                                break;
                            case "OPACITY":
                                actionJs.action = "animOpacity";
                                break;
                            case "IMAGE_ZOOM":
                                actionJs.action = "animImageZoom";
                                break;
                            case "IMAGE_ANGLE":
                                actionJs.action = "animImageAngle";
                                break;
                        }
                        delete actionJs.property;

                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";

                        actionJs.startType = "literal";
                        actionJs.endType = "literal";
                        actionJs.delayType = "literal";
                        actionJs.timeType = "literal";
                        actionJs.relative = actionJs.relative ?? false;
                        actionJs.relativeType = "literal";
                        actionJs.instant = actionJs.instant ?? false;
                        actionJs.instantType = "literal";
                        if (!actionJs.path) {
                            actionJs.path = "LINEAR";
                        }
                        actionJs.pathType = "literal";
                        break;
                    case "SET_PROPERTY":
                        switch (actionJs.targetType) {
                            case "arc":
                                actionJs.action = "arcSetValue";
                                break;
                            case "bar":
                                actionJs.action = "barSetValue";
                                actionJs.animatedType = "literal";
                                break;
                            case "basic":
                                switch (actionJs.property) {
                                    case "x":
                                        actionJs.action = "objSetX";
                                        actionJs.x = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.xType = actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "y":
                                        actionJs.action = "objSetY";
                                        actionJs.y = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.yType = actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "width":
                                        actionJs.action = "objSetWidth";
                                        actionJs.width = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.widthType = actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "height":
                                        actionJs.action = "objSetHeight";
                                        actionJs.height = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.heightType =
                                            actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "opacity":
                                        actionJs.action = "objSetStyleOpa";
                                        actionJs.opacity = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.opacityType =
                                            actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "hidden":
                                        actionJs.action = "objSetFlagHidden";
                                        actionJs.hidden =
                                            actionJs.value ?? false;
                                        delete actionJs.value;
                                        actionJs.hiddenType =
                                            actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "checked":
                                        actionJs.action = "objSetStateChecked";
                                        actionJs.checked =
                                            actionJs.value ?? false;
                                        delete actionJs.value;
                                        actionJs.checkedType =
                                            actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "disabled":
                                        actionJs.action = "objSetStateDisabled";
                                        actionJs.disabled =
                                            actionJs.value ?? false;
                                        delete actionJs.value;
                                        actionJs.disabledType =
                                            actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                }
                                break;
                            case "dropdown":
                                actionJs.action = "dropdownSetSelected";
                                actionJs.selected = actionJs.value;
                                delete actionJs.value;
                                actionJs.selectedType = actionJs.valueType;
                                delete actionJs.valueType;
                                break;
                            case "image":
                                switch (actionJs.property) {
                                    case "image":
                                        actionJs.action = "imageSetSrc";
                                        actionJs.src = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.srcType = actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "angle":
                                        actionJs.action = "imageSetAngle";
                                        actionJs.angle = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.angleType = actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                    case "zoom":
                                        actionJs.action = "imageSetZoom";
                                        actionJs.zoom = actionJs.value;
                                        delete actionJs.value;
                                        actionJs.zoomType = actionJs.valueType;
                                        delete actionJs.valueType;
                                        break;
                                }
                                break;
                            case "label":
                                actionJs.action = "labelSetText";
                                actionJs.text = actionJs.value;
                                delete actionJs.value;
                                actionJs.textType = actionJs.valueType;
                                delete actionJs.valueType;
                                break;
                            case "roller":
                                actionJs.action = "rollerSetSelected";

                                actionJs.selected = actionJs.value;
                                delete actionJs.value;
                                actionJs.selectedType = actionJs.valueType;
                                delete actionJs.valueType;

                                actionJs.animatedType = "literal";
                                break;
                            case "slider":
                                actionJs.action = "sliderSetValue";

                                actionJs.animatedType = "literal";
                                break;
                            case "keyboard":
                                actionJs.action = "keyboardSetTextarea";

                                actionJs.textarea = actionJs.textarea;
                                actionJs.textareaType = "literal";
                                break;
                        }
                        delete actionJs.targetType;
                        delete actionJs.property;

                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";
                        break;
                    case "ADD_STYLE":
                        actionJs.action = "objAddStyle";
                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";
                        actionJs.styleType = "literal";
                        break;
                    case "REMOVE_STYLE":
                        actionJs.action = "objRemoveStyle";
                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";
                        actionJs.styleType = "literal";
                        break;
                    case "ADD_FLAG":
                        actionJs.action = "objAddFlag";
                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";
                        actionJs.flagType = "literal";
                        break;
                    case "CLEAR_FLAG":
                        actionJs.action = "objClearFlag";
                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";
                        actionJs.flagType = "literal";
                        break;
                    case "ADD_STATE":
                        actionJs.action = "objAddState";
                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";
                        actionJs.stateType = "literal";
                        break;
                    case "CLEAR_STATE":
                        actionJs.action = "objClearState";
                        actionJs.object = actionJs.target;
                        delete actionJs.target;
                        actionJs.objectType = "literal";
                        actionJs.stateType = "literal";
                        break;
                    case "GROUP":
                        switch (actionJs.groupAction) {
                            case "SET_WRAP":
                                actionJs.action = "groupSetWrap";

                                actionJs.group = actionJs.target;
                                delete actionJs.target;
                                actionJs.groupType = "literal";

                                actionJs.enabled = actionJs.enable ?? false;
                                delete actionJs.enable;
                                actionJs.enabledType = "literal";
                                break;
                            case "FOCUS_OBJ":
                                actionJs.action = "groupFocusObj";
                                actionJs.object = actionJs.target;
                                delete actionJs.target;
                                actionJs.objectType = "literal";
                                break;
                            case "FOCUS_NEXT":
                                actionJs.action = "groupFocusNext";
                                actionJs.group = actionJs.target;
                                delete actionJs.target;
                                actionJs.groupType = "literal";
                                break;
                            case "FOCUS_PREVIOUS":
                                actionJs.action = "groupFocusPrev";
                                actionJs.group = actionJs.target;
                                delete actionJs.target;
                                actionJs.groupType = "literal";
                                break;
                            case "FOCUS_FREEZE":
                                actionJs.action = "groupFocusFreeze";

                                actionJs.group = actionJs.target;
                                delete actionJs.target;
                                actionJs.groupType = "literal";

                                actionJs.enabled = actionJs.enable ?? false;
                                delete actionJs.enable;
                                actionJs.enabledType = "literal";
                                break;
                            case "SET_EDITING":
                                actionJs.action = "groupSetEditing";

                                actionJs.group = actionJs.target;
                                delete actionJs.target;
                                actionJs.groupType = "literal";

                                actionJs.enabled = actionJs.enable ?? false;
                                delete actionJs.enable;
                                actionJs.enabledType = "literal";
                                break;
                        }
                        delete actionJs.groupAction;
                        break;
                }
            }

            for (const actionJs of objectJs.actions) {
                if (
                    actionJs.action == "changeScreen" &&
                    actionJs.useStack === undefined
                ) {
                    actionJs.useStack = true;
                    actionJs.useStackType = "literal";
                }
            }
        },
        icon: ZEX_ICON_ACTION,
        componentHeaderColor: "#FBDEDE",
        defaultValue: {
            actions: []
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            actions: observable
        });
    }

    getInputs() {
        return [
            {
                name: "@seqin",
                type: "any" as ValueType,
                isSequenceInput: true,
                isOptionalInput: true
            },
            ...super.getInputs()
        ];
    }

    getOutputs() {
        return [
            {
                name: "@seqout",
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: true
            },
            ...super.getOutputs()
        ];
    }

    getBody(flowContext: IFlowContext): React.ReactNode {
        return (
            <div className="body">
                {this.actions.map((action, i) => (
                    <pre key={getId(action)}>
                        {this.actions.length > 1 ? `#${i + 1} ` : ""}
                        {getListLabel(action, true)}
                    </pre>
                ))}
            </div>
        );
    }

    buildFlowComponentSpecific(assets: Assets, dataBuffer: DataBuffer) {
        dataBuffer.writeArray(this.actions, action => {
            // action
            dataBuffer.writeUint32(actionNameToActionId.get(action.action)!);

            // properties
            const buildProperties = action.getBuildProperties(assets);
            //console.log(buildProperties);
            dataBuffer.writeArray(buildProperties, buildProperty => {
                if (!buildProperty.isHidden) {
                    try {
                        if (buildProperty.isBuildable) {
                            let expression = buildProperty.expression;

                            if (buildProperty.isAssignable) {
                                buildAssignableExpression(
                                    assets,
                                    dataBuffer,
                                    this,
                                    expression
                                );
                            } else {
                                buildExpression(
                                    assets,
                                    dataBuffer,
                                    this,
                                    expression
                                );
                            }
                        } else {
                            dataBuffer.writeUint16NonAligned(
                                makeEndInstruction()
                            );
                        }
                    } catch (err) {
                        assets.projectStore.outputSectionsStore.write(
                            Section.OUTPUT,
                            MessageType.ERROR,
                            err.toString(),
                            getChildOfObject(action, buildProperty.name)
                        );

                        dataBuffer.writeUint16NonAligned(makeEndInstruction());
                    }
                } else {
                    dataBuffer.writeUint16NonAligned(makeEndInstruction());
                }
            });
        });
    }
}

registerClass("ZexV3ActionComponent", ZexV3ActionComponent);

////////////////////////////////////////////////////////////////////////////////

export function generateLVGLActionsMarkdown() {
    let result =
        "List of actions to be executed. The following actions are available:\n\n";

    for (const actionDefinition of actionDefinitions) {
        result += `- **${getActionDisplayName(actionDefinition)}**: ${
            actionDefinition.helpText
        }\n`;

        for (const actionProperty of actionDefinition.properties) {
            result += `  - *${
                actionProperty.isAssignable
                    ? `Store ${actionProperty.name} into`
                    : humanize(actionProperty.name)
            }*: ${actionProperty.helpText}\n`;
        }

        result += "\n";
    }

    result += "\n";

    return result;
}

////////////////////////////////////////////////////////////////////////////////

// 必须留在这里：actions-catalog 反过来 import 本文件，挪到顶部会 TDZ
import "./actions-catalog";
