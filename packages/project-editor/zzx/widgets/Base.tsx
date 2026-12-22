import React from "react";
import { observable, makeObservable, runInAction, computed, toJS } from "mobx";
import { observer } from "mobx-react";
import { MenuItem } from "@electron/remote";

import { Rect } from "eez-studio-shared/geometry";

import { humanize } from "eez-studio-shared/string";
import { _ } from "eez-studio-shared/i18n";
import { Checkbox } from "project-editor/ui-components/PropertyGrid/Checkbox";

import {
    PropertyType,
    makeDerivedClassInfo,
    IPropertyGridGroupDefinition,
    PropertyProps,
    findPropertyByNameInClassInfo,
    IEezObject,
    MessageType,
    getClassInfoLvglProperties,
    IMessage
} from "project-editor/core/object";

import {
    createObject,
    getChildOfObject,
    getClassInfo,
    getObjectPathAsString,
    getProjectStore,
    Message,
    propertyNotFoundMessage
} from "project-editor/store";

import {
    ProjectType,
    findLvglStyle,
    Project,
    NamingConvention,
    getName,
    findAction
} from "project-editor/project/project";

import type {
    IFlowContext,
    IResizeHandler
} from "project-editor/flow/flow-interfaces";

import { AutoSize, Component, Widget } from "project-editor/flow/component";
import { isTimelineEditorActive } from "project-editor/flow/timeline";

import { getComponentName } from "project-editor/flow/components/components-registry";
import { ProjectContext } from "project-editor/project/context";
import { ProjectEditor } from "project-editor/project-editor-interface";
import type {
    ICustomWidgetCreateParams,
    Page
} from "project-editor/features/page/page";
import { ComponentsContainerEnclosure } from "project-editor/flow/editor/render";
import { geometryGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { Property } from "project-editor/ui-components/PropertyGrid/Property";

import { ZzxStylesDefinition } from "project-editor/zzx/style-definition";
import { ZzxStylesDefinitionProperty } from "project-editor/zzx/ZzxStylesDefinitionProperty";
import { ZzxPageRuntime } from "project-editor/zzx/page-runtime";
import type { ZzxBuild } from "project-editor/zzx/build";
import {
    getCode,
    isGeometryControlledByParent,
    hideSelfDrawnProxy
} from "project-editor/zzx/widget-common";
import { isSelfDrawnWidget } from "project-editor/zzx/canvas-render/widget-types";
import { getListParent, listItemRect } from "project-editor/zzx/list-layout";
import {
    getZzxEvents,
    ZzxEventHandler
} from "project-editor/zzx/event-handler";

import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

import {
    ZzxPropertyType,
    makeLvglExpressionProperty
} from "project-editor/zzx/expression-property";
import { ZzxStyle } from "project-editor/zzx/style";
import { showGenericDialog } from "eez-studio-ui/generic-dialog";
import { validators } from "eez-studio-shared/validation";
import {
    getLvglCoord,
    getLvglEvents,
    getLvglFlagCodes
} from "project-editor/zzx/lvgl-versions";
import {
    LVGL_FLAG_CODES,
    LVGL_REACTIVE_FLAGS,
    LVGL_STATE_CODES,
    LVGL_STATE_CODES_V9_5_0,
    LVGL_REACTIVE_STATES,
    LVGL_STATES_PROPERTY_PANEL
} from "project-editor/zzx/lvgl-constants";
import { ZzxPropertyInfo } from "project-editor/zzx/style-catalog";

import { ZzxScreenWidget } from "./internal";
import { FIT_HEIGHT_TO_CONTENT_ICON, FIT_WIDTH_TO_CONTENT_ICON, PERCENT_ICON, PX_ICON } from "project-editor/ui-components/icons";
import { isZzxTabWidget } from "project-editor/zzx/zzx-family";

////////////////////////////////////////////////////////////////////////////////

const generalGroup: IPropertyGridGroupDefinition = {
    id: "lvgl-general",
    title: _("lvgl.general"),
    position: 0
};

export const flagsGroup: IPropertyGridGroupDefinition = {
    id: "lvgl-flags",
    title: _("lvgl.flags"),
    position: 4
};

const styleGroup: IPropertyGridGroupDefinition = {
    id: "lvgl-style",
    title: _("lvgl.style"),
    position: 3
};

export const statesGroup: IPropertyGridGroupDefinition = {
    id: "lvgl-states",
    title: _("lvgl.states"),
    position: 4
};

const eventsGroup: IPropertyGridGroupDefinition = {
    id: "widget-event-handlers",
    title: _("lvgl.groups.events"),
    position: 4
};

////////////////////////////////////////////////////////////////////////////////

function changes<T extends string>(defaults: T[], arr: T[]) {
    const added: T[] = [];
    const cleared: T[] = [];

    defaults = defaults.filter(x => x.trim() != "");
    arr = arr.filter(x => x.trim() != "");

    for (const x of arr) {
        if (defaults.indexOf(x) == -1) {
            added.push(x);
        }
    }

    for (const x of defaults) {
        if (arr.indexOf(x) == -1) {
            cleared.push(x);
        }
    }

    return {
        added,
        cleared
    };
}

////////////////////////////////////////////////////////////////////////////////

export const GeometryProperties = observer(
    class GeometryProperties extends React.Component<PropertyProps> {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        render() {
            const widthReadOnly =
                this.props.objects.find(
                    object => (object as any).widthUnit == "content"
                ) != undefined;

            const heightReadOnly =
                this.props.objects.find(
                    object => (object as any).heightUnit == "content"
                ) != undefined;

            return (
                <div className="EezStudio_LVGLWidgetGeometryProperty">
                    <div>X</div>
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "left"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly}
                        updateObject={this.props.updateObject}
                    />
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "leftUnit"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly}
                        updateObject={this.props.updateObject}
                    />

                    <div>Y</div>
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "top"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly}
                        updateObject={this.props.updateObject}
                    />
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "topUnit"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly}
                        updateObject={this.props.updateObject}
                    />

                    <div title="Width">W</div>
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "width"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly || widthReadOnly}
                        updateObject={this.props.updateObject}
                    />
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "widthUnit"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly}
                        updateObject={this.props.updateObject}
                    />

                    <div title="Height">H</div>
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "height"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly || heightReadOnly}
                        updateObject={this.props.updateObject}
                    />
                    <Property
                        propertyInfo={
                            findPropertyByNameInClassInfo(
                                ZzxWidget.classInfo,
                                "heightUnit"
                            )!
                        }
                        objects={this.props.objects}
                        readOnly={this.props.readOnly}
                        updateObject={this.props.updateObject}
                    />
                </div>
            );
        }
    }
);

////////////////////////////////////////////////////////////////////////////////

const ZzxWidgetFlagsProperty = observer(
    class ZzxWidgetFlagsProperty extends React.Component<PropertyProps> {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        render() {
            if (this.props.objects.length === 0) {
                return null;
            }

            const flagNames: (keyof typeof LVGL_FLAG_CODES)[] = [];

            this.props.objects.map((widget: ZzxWidget) => {
                const flags = Object.keys(
                    getLvglFlagCodes(widget)
                ) as (keyof typeof LVGL_FLAG_CODES)[];
                for (const flagName of flags) {
                    if (
                        flagNames.indexOf(flagName) == -1 &&
                        LVGL_REACTIVE_FLAGS.indexOf(flagName) == -1
                    ) {
                        flagNames.push(flagName);
                    }
                }
            });

            return (
                <div className="EezStudio_ProjectEditor_GroupCheckboxes">
                    {flagNames.map(flagName => {
                        let values = this.props.objects.map(
                            (widget: ZzxWidget) =>
                                (widget.widgetFlags || "")
                                    .split("|")
                                    .indexOf(flagName) != -1
                        );

                        let numEnabled = 0;
                        let numDisabled = 0;
                        values.forEach(value => {
                            if (value) {
                                numEnabled++;
                            } else {
                                numDisabled++;
                            }
                        });

                        let state =
                            numEnabled == 0
                                ? false
                                : numDisabled == 0
                                ? true
                                : undefined;

                        return (
                            <Checkbox
                                key={flagName}
                                state={state}
                                label={_(`lvgl.flag.${flagName}`, humanize(flagName))}
                                onChange={(value: boolean) => {
                                    this.context.undoManager.setCombineCommands(
                                        true
                                    );

                                    if (value) {
                                        this.props.objects.forEach(
                                            (widget: ZzxWidget) => {
                                                const flags = Object.keys(
                                                    getLvglFlagCodes(widget)
                                                ) as (keyof typeof LVGL_FLAG_CODES)[];

                                                if (
                                                    flags.indexOf(flagName) ==
                                                    -1
                                                ) {
                                                    return;
                                                }

                                                const flagsArr =
                                                    widget.widgetFlags.trim() !=
                                                    ""
                                                        ? widget.widgetFlags.split(
                                                              "|"
                                                          )
                                                        : [];
                                                if (
                                                    flagsArr.indexOf(
                                                        flagName
                                                    ) == -1
                                                ) {
                                                    flagsArr.push(flagName);
                                                    this.context.updateObject(
                                                        widget,
                                                        {
                                                            widgetFlags:
                                                                flagsArr.join(
                                                                    "|"
                                                                )
                                                        }
                                                    );
                                                }
                                            }
                                        );
                                    } else {
                                        this.props.objects.forEach(
                                            (widget: ZzxWidget) => {
                                                const flags = Object.keys(
                                                    getLvglFlagCodes(widget)
                                                ) as (keyof typeof LVGL_FLAG_CODES)[];

                                                if (
                                                    flags.indexOf(flagName) ==
                                                    -1
                                                ) {
                                                    return;
                                                }

                                                const flagsArr = (
                                                    widget.widgetFlags || ""
                                                ).split("|");
                                                const i =
                                                    flagsArr.indexOf(flagName);
                                                if (i != -1) {
                                                    flagsArr.splice(i, 1);
                                                    this.context.updateObject(
                                                        widget,
                                                        {
                                                            widgetFlags:
                                                                flagsArr.join(
                                                                    "|"
                                                                )
                                                        }
                                                    );
                                                }
                                            }
                                        );
                                    }

                                    this.context.undoManager.setCombineCommands(
                                        false
                                    );
                                }}
                                readOnly={this.props.readOnly}
                            />
                        );
                    })}
                </div>
            );
        }
    }
);

////////////////////////////////////////////////////////////////////////////////

const ZzxWidgetStatesProperty = observer(
    class ZzxWidgetStatesProperty extends React.Component<PropertyProps> {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        render() {
            if (this.props.objects.length === 0) {
                return null;
            }

            const stateNames: (keyof typeof LVGL_STATE_CODES)[] = [];

            this.props.objects.map((widget: ZzxWidget) => {
                for (const stateName of Object.keys(
                    LVGL_STATE_CODES
                ) as (keyof typeof LVGL_STATE_CODES)[]) {
                    if (
                        stateNames.indexOf(stateName) == -1 &&
                        LVGL_REACTIVE_STATES.indexOf(stateName) == -1 &&
                        LVGL_STATES_PROPERTY_PANEL.indexOf(stateName) != -1
                    ) {
                        stateNames.push(stateName);
                    }
                }
            });

            return (
                <div className="EezStudio_ProjectEditor_GroupCheckboxes EezStudio_ProjectEditor_GroupCheckboxes_States">
                    {stateNames.map(stateName => {
                        let values = this.props.objects.map(
                            (widget: ZzxWidget) =>
                                (widget.states || "")
                                    .split("|")
                                    .indexOf(stateName) != -1
                        );

                        let numEnabled = 0;
                        let numDisabled = 0;
                        values.forEach(value => {
                            if (value) {
                                numEnabled++;
                            } else {
                                numDisabled++;
                            }
                        });

                        let state =
                            numEnabled == 0
                                ? false
                                : numDisabled == 0
                                ? true
                                : undefined;

                        return (
                            <Checkbox
                                key={stateName}
                                state={state}
                                label={humanize(stateName)}
                                onChange={(value: boolean) => {
                                    this.context.undoManager.setCombineCommands(
                                        true
                                    );

                                    if (value) {
                                        this.props.objects.forEach(
                                            (widget: ZzxWidget) => {
                                                const statesArr =
                                                    widget.states.trim() != ""
                                                        ? widget.states.split(
                                                              "|"
                                                          )
                                                        : [];
                                                if (
                                                    statesArr.indexOf(
                                                        stateName
                                                    ) == -1
                                                ) {
                                                    statesArr.push(stateName);
                                                    this.context.updateObject(
                                                        widget,
                                                        {
                                                            states: statesArr.join(
                                                                "|"
                                                            )
                                                        }
                                                    );
                                                }
                                            }
                                        );
                                    } else {
                                        this.props.objects.forEach(
                                            (widget: ZzxWidget) => {
                                                const statesArr = (
                                                    widget.states || ""
                                                ).split("|");
                                                const i =
                                                    statesArr.indexOf(
                                                        stateName
                                                    );
                                                if (i != -1) {
                                                    statesArr.splice(i, 1);
                                                    this.context.updateObject(
                                                        widget,
                                                        {
                                                            states: statesArr.join(
                                                                "|"
                                                            )
                                                        }
                                                    );
                                                }
                                            }
                                        );
                                    }

                                    this.context.undoManager.setCombineCommands(
                                        false
                                    );
                                }}
                                readOnly={this.props.readOnly}
                            />
                        );
                    })}
                </div>
            );
        }
    }
);

////////////////////////////////////////////////////////////////////////////////

function flagEnabledInWidget(
    component: Component,
    flag: keyof typeof LVGL_FLAG_CODES
) {
    // Guard: return false for non-LVGL widgets (e.g., ZZX widgets)
    if (!(component instanceof ZzxWidget)) {
        return false;
    }
    try {
        const flags = Object.keys(
            getLvglFlagCodes(component)
        ) as (keyof typeof LVGL_FLAG_CODES)[];
        return flags.indexOf(flag) != -1;
    } catch (e) {
        // getLvglFlagCodes may fail for non-LVGL projects
        return false;
    }
}

////////////////////////////////////////////////////////////////////////////////

export class ZzxWidget extends Widget {
    identifier: string;

    leftUnit: "px" | "%";
    topUnit: "px" | "%";
    widthUnit: "px" | "%" | "content";
    heightUnit: "px" | "%" | "content";

    children: ZzxWidget[];

    hiddenFlag: string | boolean;
    hiddenFlagType: ZzxPropertyType;
    clickableFlag: string | boolean;
    clickableFlagType: ZzxPropertyType;
    widgetFlags: string;
    flagScrollbarMode: string;
    flagScrollDirection: string;
    scrollSnapX: string;
    scrollSnapY: string;

    checkedState: string | boolean;
    checkedStateType: ZzxPropertyType;
    disabledState: string | boolean;
    disabledStateType: ZzxPropertyType;
    states: string;

    useStyle: string;
    _useStyleForStylePreview: string | undefined;
    localStyles: ZzxStylesDefinition;

    group: string;
    groupIndex: number;

    _lvglObj: number | undefined;
    _refreshRelativePosition: number = 0;

    _xScroll: number = 0;
    _yScroll: number = 0;
    _xScroll2: number = 0;
    _yScroll2: number = 0;

    _relativePosition: { left: number; top: number } | undefined;

    get codeIdentifier() {
        if (!this.identifier) {
            return undefined;
        }

        const codeIdentifier = getName("", this.identifier, NamingConvention.UnderscoreLowerCase);

        if (codeIdentifier == this.identifier) {
            return undefined;
        }

        return codeIdentifier;
    }

    static classInfo = makeDerivedClassInfo(Widget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) => projectType === ProjectType.ZZX,

        label: (widget: ZzxWidget) => {
            let name = getComponentName(widget.type);

            if (widget.identifier) {
                return `${name} [${widget.identifier}]`;
            }

            return name;
        },

        properties: [
            {
                // 控件的事件：加上去，控件右边就多一个输出点，从那儿往动作组件拉线
                name: "eventHandlers",
                type: PropertyType.Array,
                typeClass: ZzxEventHandler,
                propertyGridGroup: eventsGroup
            },
            {
                name: "identifier",
                displayName: _("lvgl.widget.name", "Name"),
                type: PropertyType.String,
                isOptional: true,
                propertyGridGroup: generalGroup,
                disabled: object => object instanceof ZzxScreenWidget // ZzxScreenWidget is using Page name as identifier
            },
            {
                name: "codeIdentifier",
                type: PropertyType.String,
                propertyGridGroup: generalGroup,
                computed: true,
                formText: `This identifier will be used in the generated source code in the "Objects" struct. It is different from the "Name" above because in the source code we are following "lowercase with underscore" naming convention.`,
                disabled: (object: ZzxWidget) => object.codeIdentifier == undefined
            },
            {
                name: "left",
                type: PropertyType.Number,
                propertyGridGroup: geometryGroup,
                readOnlyInPropertyGrid: isGeometryControlledByParent,
                disabled: object => object instanceof ZzxScreenWidget, // ZzxScreenWidget is using left from the Page
                hideInPropertyGrid: true
            },
            {
                name: "leftUnit",
                type: PropertyType.Enum,
                enumItems: [
                    { id: "px", label: "Pixels", icon: PX_ICON },
                    { id: "%", label: "Percent", icon: PERCENT_ICON }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: geometryGroup,
                hideInPropertyGrid: true,
                disabled: object => object instanceof ZzxScreenWidget
            },
            {
                name: "top",
                type: PropertyType.Number,
                propertyGridGroup: geometryGroup,
                readOnlyInPropertyGrid: isGeometryControlledByParent,
                disabled: object => object instanceof ZzxScreenWidget, // ZzxScreenWidget is using top from the Page
                hideInPropertyGrid: true
            },
            {
                name: "topUnit",
                type: PropertyType.Enum,
                enumItems: [
                    { id: "px", label: "Pixels", icon: PX_ICON },
                    { id: "%", label: "Percent", icon: PERCENT_ICON }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: geometryGroup,
                hideInPropertyGrid: true,
                disabled: object => object instanceof ZzxScreenWidget
            },
            {
                name: "width",
                type: PropertyType.Number,
                propertyGridGroup: geometryGroup,
                readOnlyInPropertyGrid: isGeometryControlledByParent,
                disabled: object => object instanceof ZzxScreenWidget, // ZzxScreenWidget is using width from the Page
                hideInPropertyGrid: true
            },
            {
                name: "widthUnit",
                type: PropertyType.Enum,
                enumItems: [
                    { id: "px", label: "Pixels", icon: PX_ICON },
                    { id: "%", label: "Percent", icon: PERCENT_ICON },
                    { id: "content", label: "Content", icon: FIT_WIDTH_TO_CONTENT_ICON }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: geometryGroup,
                hideInPropertyGrid: true,
                disabled: object => object instanceof ZzxScreenWidget
            },
            {
                name: "height",
                type: PropertyType.Number,
                propertyGridGroup: geometryGroup,
                readOnlyInPropertyGrid: isGeometryControlledByParent,
                disabled: object => object instanceof ZzxScreenWidget, // ZzxScreenWidget is using height from the Page
                hideInPropertyGrid: true
            },
            {
                name: "heightUnit",
                type: PropertyType.Enum,
                enumItems: [
                    { id: "px", label: "Pixels", icon: PX_ICON },
                    { id: "%", label: "Percent", icon: PERCENT_ICON },
                    { id: "content", label: "Content", icon: FIT_HEIGHT_TO_CONTENT_ICON }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: geometryGroup,
                hideInPropertyGrid: true,
                disabled: object => object instanceof ZzxScreenWidget
            },
            {
                name: "geometryProperties",
                type: PropertyType.Any,
                propertyGridGroup: geometryGroup,
                computed: true,
                propertyGridRowComponent: GeometryProperties,
                skipSearch: true,
                disabled: object => object instanceof ZzxScreenWidget, // ZzxScreenWidget is using height from the Page
            },
            {
                name: "absolutePosition",
                displayName: _("lvgl.widget.absolutePos", "Absolute pos."),
                type: PropertyType.String,
                propertyGridGroup: geometryGroup,
                computed: true,
                hideInPropertyGrid: (widget: ZzxWidget) =>
                    widget instanceof ZzxScreenWidget ||
                    widget.left == widget.absolutePositionPoint.x && widget.top == widget.absolutePositionPoint.y
            },
            {
                name: "children",
                type: PropertyType.Array,
                typeClass: ZzxWidget,
                hideInPropertyGrid: true
            },
            ...makeLvglExpressionProperty("hiddenFlag", "boolean", "input", ["literal"], {
                displayName: _("lvgl.widget.hidden", "Hidden"),
                propertyGridGroup: flagsGroup,
                disabled: (widget: ZzxWidget) => !flagEnabledInWidget(widget, "HIDDEN")
            }),
            ...makeLvglExpressionProperty("clickableFlag", "boolean", "input", ["literal", "expression"], {
                displayName: _("lvgl.widget.clickable", "Clickable"),
                propertyGridGroup: flagsGroup,
                hideInPropertyGrid: true,
                disabled: (widget: ZzxWidget) => !flagEnabledInWidget(widget, "CLICKABLE")
            }),
            {
                name: "widgetFlags",
                type: PropertyType.String,
                propertyGridGroup: flagsGroup,
                propertyGridRowComponent: ZzxWidgetFlagsProperty,
                enumerable: false,
                hideInPropertyGrid: true,
                hideInDocumentation: "all"
            },
            {
                name: "flagScrollbarMode",
                displayName: _("lvgl.widget.scrollbarMode", "Scrollbar mode"),
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "off",
                        label: "OFF"
                    },
                    {
                        id: "on",
                        label: "ON"
                    },
                    {
                        id: "active",
                        label: "ACTIVE"
                    },
                    {
                        id: "auto",
                        label: "AUTO"
                    }
                ],
                enumDisallowUndefined: false,
                hideInPropertyGrid: true,
                propertyGridGroup: flagsGroup
            },
            {
                name: "flagScrollDirection",
                displayName: _("lvgl.widget.scrollDirection", "Scroll direction"),
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "none",
                        label: "NONE"
                    },
                    {
                        id: "top",
                        label: "TOP"
                    },
                    {
                        id: "left",
                        label: "LEFT"
                    },
                    {
                        id: "bottom",
                        label: "BOTTOM"
                    },
                    {
                        id: "right",
                        label: "RIGHT"
                    },
                    {
                        id: "hor",
                        label: "HOR"
                    },
                    {
                        id: "ver",
                        label: "VER"
                    },
                    {
                        id: "all",
                        label: "ALL"
                    }
                ],
                enumDisallowUndefined: false,
                hideInPropertyGrid: true,
                propertyGridGroup: flagsGroup
            },
            {
                name: "scrollSnapX",
                displayName: _("lvgl.widget.scrollSnapX", "Scroll snap X"),
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "none",
                        label: "NONE"
                    },
                    {
                        id: "start",
                        label: "START"
                    },
                    {
                        id: "end",
                        label: "END"
                    },
                    {
                        id: "center",
                        label: "CENTER"
                    }
                ],
                enumDisallowUndefined: false,
                hideInPropertyGrid: true,
                propertyGridGroup: flagsGroup
            },
            {
                name: "scrollSnapY",
                displayName: _("lvgl.widget.scrollSnapY", "Scroll snap Y"),
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "none",
                        label: "NONE"
                    },
                    {
                        id: "start",
                        label: "START"
                    },
                    {
                        id: "end",
                        label: "END"
                    },
                    {
                        id: "center",
                        label: "CENTER"
                    }
                ],
                enumDisallowUndefined: false,
                hideInPropertyGrid: true,
                propertyGridGroup: flagsGroup
            },
            ...makeLvglExpressionProperty("checkedState", "boolean", "assignable", ["literal"], {
                displayName: _("lvgl.widget.checked", "Checked"),
                propertyGridGroup: statesGroup
            }),
            ...makeLvglExpressionProperty("disabledState", "boolean", "input", ["literal"], {
                displayName: _("lvgl.widget.disabled", "Disabled"),
                propertyGridGroup: statesGroup
            }),
            {
                name: "states",
                type: PropertyType.String,
                propertyGridGroup: statesGroup,
                propertyGridRowComponent: ZzxWidgetStatesProperty,
                enumerable: false
            },
            {
                name: "useStyle",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "allLvglStyles",
                filterReferencedObjectCollection: (objects: IEezObject[], lvglStyle: ZzxStyle) =>
                    objects.length == 1 &&
                    objects[0] instanceof ZzxWidget &&
                    lvglStyle.forWidgetType == objects[0].type &&
                    ProjectEditor.getProject(lvglStyle).lvglStyles.defaultStyles[lvglStyle.forWidgetType] !=
                        lvglStyle.name,
                propertyGridGroup: styleGroup,
                inputPlaceholder: (widget: ZzxWidget) => {
                    return ProjectEditor.getProject(widget).lvglStyles.defaultStyles[widget.type] ?? undefined;
                },
                propertyMenu: (props: PropertyProps): Electron.MenuItem[] => {
                    let menuItems: Electron.MenuItem[] = [];

                    if (props.objects.length === 1) {
                        const widget = props.objects[0] as ZzxWidget;

                        if (widget.localStyles.hasModifications) {
                            menuItems.push(
                                new MenuItem({
                                    label: "Reset All Modifications",
                                    click: () => {
                                        widget.localStyles.resetAllModifications();
                                    }
                                })
                            );

                            menuItems.push(
                                new MenuItem({
                                    label: "Create New Style",
                                    click: async () => {
                                        const projectStore = getProjectStore(widget);

                                        const result = await showGenericDialog({
                                            dialogDefinition: {
                                                title: "New Style",
                                                fields: [
                                                    {
                                                        name: "name",
                                                        type: "string",
                                                        validators: [
                                                            validators.required,
                                                            validators.unique(
                                                                {},
                                                                projectStore.project.lvglStyles.allStyles
                                                            )
                                                        ]
                                                    }
                                                ]
                                            },
                                            values: {}
                                        });

                                        projectStore.undoManager.setCombineCommands(true);

                                        let styleParent = projectStore.project.lvglStyles.styles;

                                        if (widget.useStyle) {
                                            const lvglStyle = findLvglStyle(projectStore.project, widget.useStyle);

                                            if (lvglStyle && lvglStyle.forWidgetType == widget.type) {
                                                styleParent = lvglStyle.childStyles;
                                            }
                                        }

                                        projectStore.addObject(
                                            styleParent,
                                            createObject<ZzxStyle>(
                                                projectStore,
                                                {
                                                    name: result.values.name,
                                                    forWidgetType: widget.type,
                                                    definition: createObject<ZzxStylesDefinition>(
                                                        projectStore,
                                                        {
                                                            definition: toJS(widget.localStyles.definition)
                                                        },
                                                        ZzxStylesDefinition
                                                    )
                                                },
                                                ZzxStyle
                                            )
                                        );

                                        projectStore.updateObject(widget, {
                                            useStyle: result.values.name
                                        });

                                        projectStore.updateObject(widget.localStyles, {
                                            definition: undefined
                                        });

                                        projectStore.undoManager.setCombineCommands(false);
                                    }
                                })
                            );

                            if (widget.useStyle) {
                                menuItems.push(
                                    new MenuItem({
                                        label: "Update Style",
                                        click: async () => {
                                            const projectStore = getProjectStore(widget);

                                            const lvglStyle = findLvglStyle(projectStore.project, widget.useStyle);

                                            if (lvglStyle) {
                                                projectStore.undoManager.setCombineCommands(true);

                                                projectStore.updateObject(lvglStyle.definition, {
                                                    definition: ZzxStylesDefinition.combineDefinitions(
                                                        lvglStyle.definition.definition,
                                                        widget.localStyles.definition
                                                    )
                                                });

                                                projectStore.updateObject(widget.localStyles, {
                                                    definition: undefined
                                                });

                                                projectStore.undoManager.setCombineCommands(false);
                                            }
                                        }
                                    })
                                );
                            }
                        }
                    }

                    return menuItems;
                }
            },
            {
                name: "localStyles",
                type: PropertyType.Object,
                typeClass: ZzxStylesDefinition,
                propertyGridGroup: styleGroup,
                propertyGridCollapsable: true,
                propertyGridRowComponent: ZzxStylesDefinitionProperty,
                enumerable: false
            },
            {
                name: "group",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "lvglGroups/groups",
                propertyGridGroup: generalGroup,
                hideInPropertyGrid: (widget: ZzxWidget) =>
                    (ProjectEditor.getProject(widget).lvglGroups.groups.length == 0 && !widget.group) ||
                    widget instanceof ZzxScreenWidget
            },
            {
                name: "groupIndex",
                type: PropertyType.Number,
                propertyGridGroup: generalGroup,
                hideInPropertyGrid: (widget: ZzxWidget) => !widget.group
            }
        ],

        beforeLoadHook: (widget: ZzxWidget, jsWidget: Partial<ZzxWidget>, project: Project) => {
            // MIGRATION TO LOW RES
            if ((window as any).__eezProjectMigration) {
                jsWidget.left = Math.floor(
                    (jsWidget.left! * __eezProjectMigration.displayTargetWidth) /
                        __eezProjectMigration.displaySourceWidth
                );
                jsWidget.top = Math.floor(
                    (jsWidget.top! * __eezProjectMigration.displayTargetHeight) /
                        __eezProjectMigration.displaySourceHeight
                );
                jsWidget.width = Math.floor(
                    (jsWidget.width! * __eezProjectMigration.displayTargetWidth) /
                        __eezProjectMigration.displaySourceWidth
                );
                jsWidget.height = Math.floor(
                    (jsWidget.height! * __eezProjectMigration.displayTargetHeight) /
                        __eezProjectMigration.displaySourceHeight
                );
            }

            if (jsWidget.leftUnit == undefined) {
                jsWidget.leftUnit = "px";
            }
            if (jsWidget.topUnit == undefined) {
                jsWidget.topUnit = "px";
            }
            if (jsWidget.widthUnit == undefined) {
                jsWidget.widthUnit = "px";
            }
            if (jsWidget.heightUnit == undefined) {
                jsWidget.heightUnit = "px";
            }

            // migrate states
            if ((jsWidget as any).states != undefined) {
                const states = (jsWidget as any).states.split("|") as (keyof typeof LVGL_STATE_CODES)[];

                states.forEach(state => {
                    if (LVGL_REACTIVE_STATES.indexOf(state) != -1) {
                        const propName = state.toLowerCase() + "State";
                        (jsWidget as any)[propName] = true;
                        (jsWidget as any)[propName + "Type"] = "literal";
                    }
                });

                (jsWidget as any).states = states.filter(state => LVGL_REACTIVE_STATES.indexOf(state) == -1).join("|");
            } else {
                (jsWidget as any).states = "";
            }

            LVGL_REACTIVE_STATES.forEach(state => {
                const propName = state.toLowerCase() + "State";
                if ((jsWidget as any)[propName + "Type"] == undefined) {
                    (jsWidget as any)[propName + "Type"] = "literal";
                }
            });

            // migrate flags
            if ((jsWidget as any).flags != undefined) {
                const flags = (jsWidget as any).flags.split("|") as (keyof typeof LVGL_FLAG_CODES)[];

                flags.forEach(flag => {
                    if (LVGL_REACTIVE_FLAGS.indexOf(flag) != -1) {
                        const propName = flag.toLowerCase() + "Flag";
                        (jsWidget as any)[propName] = true;
                        (jsWidget as any)[propName + "Type"] = "literal";
                    }
                });

                (jsWidget as any).flags = flags.filter(flag => LVGL_REACTIVE_FLAGS.indexOf(flag) == -1).join("|");

                const classInfo = getClassInfo(widget);

                let lvgl;
                if (typeof classInfo.lvgl == "function") {
                    lvgl = classInfo.lvgl(widget, project);
                } else {
                    lvgl = classInfo.lvgl!;
                }

                if (lvgl.oldInitFlags && lvgl.oldDefaultFlags) {
                    if ((jsWidget as any).flags == lvgl.oldInitFlags) {
                        (jsWidget as any).flags = lvgl.defaultFlags;
                        //console.log("migrate flags", jsWidget.type);
                        //console.log("\tOld flags unchanged");
                    } else {
                        //const beforeFlags = (jsWidget as any).flags;

                        const defaultFlagsArr = lvgl.defaultFlags.split("|");
                        const oldDefaultFlagsArr = lvgl.oldDefaultFlags.split("|");

                        const i = oldDefaultFlagsArr.indexOf("SCROLL_CHAIN");
                        if (i != -1) {
                            oldDefaultFlagsArr.splice(i, 1);
                            oldDefaultFlagsArr.push("SCROLL_CHAIN_HOR");
                            oldDefaultFlagsArr.push("SCROLL_CHAIN_VER");
                        }

                        for (const flag of defaultFlagsArr) {
                            if (flag != "CLICKABLE" && oldDefaultFlagsArr.indexOf(flag) == -1) {
                                if (!(jsWidget as any).flags) {
                                    (jsWidget as any).flags = flag;
                                } else {
                                    if ((jsWidget as any).flags.indexOf(flag) == -1) {
                                        (jsWidget as any).flags += "|" + flag;
                                    }
                                }
                            }
                        }

                        //const afterFlags = (jsWidget as any).flags;

                        // if (beforeFlags != afterFlags) {
                        //     console.log("migrate flags", jsWidget.type);
                        //     console.log("\tBefore:" + beforeFlags);
                        //     console.log("\tAfter :" + afterFlags);
                        // }
                    }
                }

                (jsWidget as any).widgetFlags = (jsWidget as any).flags;
                delete (jsWidget as any).flags;
            } else if ((jsWidget as any).widgetFlags == undefined) {
                (jsWidget as any).widgetFlags = "";
            }

            LVGL_REACTIVE_FLAGS.forEach(flag => {
                const propName = flag.toLowerCase() + "Flag";
                if ((jsWidget as any)[propName + "Type"] == undefined) {
                    (jsWidget as any)[propName + "Type"] = "literal";
                }
            });

            if (jsWidget.groupIndex == undefined) {
                jsWidget.groupIndex = 0;
            }
        },

        defaultValue: {
            left: 0,
            top: 0,
            width: 100,
            height: 32,
            leftUnit: "px",
            topUnit: "px",
            widthUnit: "px",
            heightUnit: "px",
            flagScrollbarMode: "",
            flagScrollDirection: "",
            scrollSnapX: "",
            scrollSnapY: "",
            hiddenFlagType: "literal",
            clickableFlagType: "literal",
            checkedStateType: "literal",
            disabledStateType: "literal",
            group: "",
            groupIndex: 0
        },

        setRect: (widget: ZzxWidget, value: Partial<Rect>) => {
            const projectStore = getProjectStore(widget);

            const props: Partial<Rect> = {};

            const { left, top } = widget.fromRelativePosition(
                value.left ?? widget.rect.left,
                value.top ?? widget.rect.top
            );

            if (widget.leftUnit == "px" && left !== widget.left) {
                props.left = left;
            }

            if (widget.topUnit == "px" && top !== widget.top) {
                props.top = top;
            }

            const width = value.width ?? widget.rect.width;
            const height = value.height ?? widget.rect.height;

            if (widget.widthUnit == "px" && !(widget.autoSize == "width" || widget.autoSize == "both")) {
                if (width !== widget.width) {
                    props.width = width;
                }
            }

            if (widget.heightUnit == "px" && !(widget.autoSize == "height" || widget.autoSize == "both")) {
                if (height !== widget.height) {
                    props.height = height;
                }
            }

            projectStore.updateObject(widget, props);
        },

        check: (widget: ZzxWidget, messages: IMessage[]) => {
            const projectStore = getProjectStore(widget);

            if (widget.identifier) {
                const zzxIdentifier = projectStore.zzxIdentifiers.getIdentifier(widget);

                if (zzxIdentifier && zzxIdentifier.widgets.length > 1) {
                    messages.push(
                        new Message(MessageType.ERROR, `Duplicate identifier`, getChildOfObject(widget, "identifier"))
                    );
                }
            }

            if (widget.useStyle) {
                const lvglStyle = findLvglStyle(projectStore.project, widget.useStyle);
                if (!lvglStyle) {
                    messages.push(propertyNotFoundMessage(widget, "useStyle"));
                } else if (widget.type != lvglStyle.forWidgetType) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Style "${widget.useStyle}" is not for this widget type`,
                            getChildOfObject(widget, "useStyle")
                        )
                    );
                }
            }

            if (widget.group && !projectStore.project.lvglGroups.groups.find(group => group.name == widget.group)) {
                messages.push(propertyNotFoundMessage(widget, "group"));
            }

            widget.localStyles.check(messages);
        },

        showTreeCollapseIcon: "has-children",

        widgetEvents: (widget: ZzxWidget) => getZzxEvents(widget)
    });

    constructor() {
        super();

        makeObservable(this, {
            allStates: computed,
            relativePosition: computed,
            componentWidth: computed,
            componentHeight: computed
        });
    }

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            identifier: observable,
            leftUnit: observable,
            topUnit: observable,
            widthUnit: observable,
            heightUnit: observable,
            children: observable,
            widgetFlags: observable,
            hiddenFlag: observable,
            hiddenFlagType: observable,
            clickableFlag: observable,
            clickableFlagType: observable,
            flagScrollbarMode: observable,
            flagScrollDirection: observable,
            scrollSnapX: observable,
            scrollSnapY: observable,
            checkedState: observable,
            checkedStateType: observable,
            disabledState: observable,
            disabledStateType: observable,
            states: observable,
            useStyle: observable,
            localStyles: observable,
            group: observable,
            groupIndex: observable,
            _lvglObj: observable,
            _refreshRelativePosition: observable,
            _xScroll: observable,
            _yScroll: observable
        });
    }

    get rect(): Rect {
        const list = getListParent(this);
        if (list) {
            const item = listItemRect(list, list.children.indexOf(this), list.width);
            return {
                left: item.left,
                top: item.top,
                width: item.width,
                height: item.height
            };
        }

        return {
            left: this.relativePosition.left,
            top: this.relativePosition.top,
            width: this.componentWidth,
            height: this.componentHeight
        };
    }

    override get relativePosition() {
        if (
            isSelfDrawnWidget(this) &&
            this.leftUnit != "%" &&
            this.topUnit != "%"
        ) {
            return { left: this.left, top: this.top };
        }

        this._refreshRelativePosition;

        if (this._lvglObj) {
            const page = ProjectEditor.getPage(this) as Page;
            if (page._lvglRuntime && page._lvglRuntime.isMounted) {
                try {
                    this._relativePosition = {
                        left: page._lvglRuntime.wasm._lvglGetObjRelX(this._lvglObj),
                        top: page._lvglRuntime.wasm._lvglGetObjRelY(this._lvglObj)
                    };
                } catch (e) {}
            }
        }

        return this._relativePosition || super.relativePosition;
    }

    override fromRelativePosition(left: number, top: number) {
        if (this._lvglObj) {
            const page = ProjectEditor.getPage(this) as Page;
            if (page._lvglRuntime && page._lvglRuntime.isMounted) {
                return {
                    left: Math.round(left - this.relativePosition.left + this.left),
                    top: Math.round(top - this.relativePosition.top + this.top)
                };
            }
        }

        return { left, top };
    }

    override get autoSize(): AutoSize {
        if (this.widthUnit == "content" && this.heightUnit == "content") {
            return "both";
        }
        if (this.widthUnit == "content") {
            return "width";
        }
        if (this.heightUnit == "content") {
            return "height";
        }
        return "none";
    }

    override get componentWidth() {
        if (isSelfDrawnWidget(this) && this.widthUnit != "%") {
            return this.width ?? 0;
        }
        if (this._lvglObj) {
            const page = ProjectEditor.getPage(this);
            if (page._lvglRuntime && page._lvglRuntime.isMounted) {
                return page._lvglRuntime.wasm._lvglGetObjWidth(this._lvglObj);
            }
        }
        return this.width ?? 0;
    }

    override get componentHeight() {
        if (isSelfDrawnWidget(this) && this.heightUnit != "%") {
            return this.height ?? 0;
        }
        if (this._lvglObj) {
            const page = ProjectEditor.getPage(this);
            if (page._lvglRuntime && page._lvglRuntime.isMounted) {
                return page._lvglRuntime.wasm._lvglGetObjHeight(this._lvglObj);
            }
        }
        return this.height ?? 0;
    }

    override getResizeHandlers(): IResizeHandler[] | undefined | false {
        if (isTimelineEditorActive(this)) {
            return [];
        }

        if (this.widthUnit != "px" && this.heightUnit != "px") {
            return [];
        }

        if (this.widthUnit != "px") {
            return [
                {
                    x: 50,
                    y: 0,
                    type: "n-resize"
                },
                {
                    x: 50,
                    y: 100,
                    type: "s-resize"
                }
            ];
        }

        if (this.heightUnit != "px") {
            return [
                {
                    x: 0,
                    y: 50,
                    type: "w-resize"
                },
                {
                    x: 100,
                    y: 50,
                    type: "e-resize"
                }
            ];
        }

        return super.getResizeHandlers();
    }

    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////

    get allStates() {
        const states = this.states.split("|") as (keyof typeof LVGL_STATE_CODES)[];

        LVGL_REACTIVE_STATES.forEach(state => {
            const propName = state.toLowerCase() + "State";

            if ((this as any)[propName + "Type"] == "literal") {
                if ((this as any)[propName]) {
                    if (states.indexOf(state) == -1) {
                        states.push(state);
                    }
                }
            }
        });

        return states.filter(state => state.trim() != "").join("|");
    }

    get allFlags() {
        const flags =
            this.widgetFlags.trim() != "" ? (this.widgetFlags.split("|") as (keyof typeof LVGL_FLAG_CODES)[]) : [];

        LVGL_REACTIVE_FLAGS.forEach(flag => {
            const propName = flag.toLowerCase() + "Flag";

            if ((this as any)[propName + "Type"] == "literal") {
                if ((this as any)[propName]) {
                    if (flags.indexOf(flag) == -1) {
                        flags.push(flag);
                    }
                }
            } else {
                const lvglClassInfoProperties = getClassInfoLvglProperties(this);
                if (flag in (lvglClassInfoProperties.defaultFlags ?? "").split("|")) {
                    if (flags.indexOf(flag) == -1) {
                        flags.push(flag);
                    }
                }
            }
        });

        return flags.join("|");
    }

    get styleTemplate() {
        if (this._useStyleForStylePreview) {
            return undefined;
        }
        if (this.useStyle) {
            return this.useStyle;
        }
        return ProjectEditor.getProject(this).lvglStyles.defaultStyles[this.type];
    }

    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////

    override lvglCreate(runtime: ZzxPageRuntime, parentObj: number, customWidget?: ICustomWidgetCreateParams) {
        const code = runtime.toLVGLCode;
        code.startWidget(this, parentObj, customWidget);
        this.toLVGLCode(code);

        code.widget = this;
        code.parentObj = parentObj;
        code.customWidget = customWidget;
        code.buildColorParams = undefined;        

        const obj = code.obj;
        if (!runtime.isInsideUserWidget) {
            runInAction(() => (this._lvglObj = obj));
        }

        this.toLVGLCodeCommon(code);

        // 画布自绘的控件：占位对象透明，免得和自绘重影
        if (isSelfDrawnWidget(this)) {
            hideSelfDrawnProxy(code);
        }

        // groups
        if (this.group) {
            runtime.registerGroupWidget(this.group, this.groupIndex, obj);
        }

        // timeline
        for (const keyframe of this.timeline) {
            keyframe.lvglCreate(runtime, obj, runtime.lvglCreateContext.flowState);
        }

        // children
        this.children.map((widget: ZzxWidget) => widget.lvglCreate(runtime, obj));

        if (runtime.isEditor) {
            runtime.wasm._lvglScrollTo(obj, this._xScroll, this._yScroll, false);

            this._xScroll2 = runtime.wasm._lvglGetScrollX(obj);
            this._yScroll2 = runtime.wasm._lvglGetScrollY(obj);
        }

        return obj;
    }

    getLvglCreateRect() {
        const list = getListParent(this);
        if (list) {
            const item = listItemRect(list, list.children.indexOf(this), list.width);
            return { left: item.left, top: item.top, width: item.width, height: item.height };
        }

        if (this instanceof ZzxScreenWidget) {
            const page = ProjectEditor.getPage(this);
            return page.rect;
        }

        const { LV_SIZE_CONTENT, LV_PCT } = getLvglCoord(this);

        let left = this.leftUnit == "%" ? LV_PCT(this.left) : this.left;
        let top = this.topUnit == "%" ? LV_PCT(this.top) : this.top;
        let width = this.widthUnit == "content" ? LV_SIZE_CONTENT : this.widthUnit == "%" ? LV_PCT(this.width) : this.width;
        let height = this.heightUnit == "content" ? LV_SIZE_CONTENT : this.heightUnit == "%" ? LV_PCT(this.height) : this.height;

        return { left, top, width, height };
    }

    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////

    lvglBuild(build: ZzxBuild): void {
        if (this.identifier) {
            build.line(`// ${this.identifier}`);
        }

        const code = build.toLVGLCode;
        code.startWidget(this);
        this.toLVGLCode(code);

        this.toLVGLCodeCommon(code);

        // children
        if (this.children.length > 0) {
            build.blockStart("{");
            build.line("lv_obj_t *parent_obj = obj;");

            for (const widget of this.children) {
                build.blockStart("{");
                widget.lvglBuild(build);
                build.blockEnd("}");
            }

            build.blockEnd("}");
        }
    }

    getLvglBuildRect() {
        let left = this.leftUnit == "%" ? `LV_PCT(${Math.round(this.left)})` : Math.round(this.left);
        let top = this.topUnit == "%" ? `LV_PCT(${Math.round(this.top)})` : Math.round(this.top);
        let width = this.widthUnit == "content" ? "LV_SIZE_CONTENT" : this.widthUnit == "%" ? `LV_PCT(${Math.round(this.width)})` : Math.round(this.width);
        let height = this.heightUnit == "content" ? "LV_SIZE_CONTENT" : this.heightUnit == "%" ? `LV_PCT(${Math.round(this.height)})` : Math.round(this.height);
        return { left, top, width, height };
    }

    buildStyleIfNotDefined(build: ZzxBuild, propertyInfo: ZzxPropertyInfo) {
        if (this.localStyles.getPropertyValue(propertyInfo, "MAIN", "DEFAULT") == undefined) {
            build.line(
                `lv_obj_set_style_${build.getStylePropName(
                    propertyInfo.name
                )}(obj, 0, LV_PART_MAIN | LV_STATE_DEFAULT);`
            );
        }
    }

    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////

    toLVGLCode(code: ZzxCode) {
        console.error("UNEXPECTED!");
    }

    toLVGLCodeCommon(code: ZzxCode) {
        // event handlers
        this.eventHandlersToLVGLCode(code);
        // add/clear flags
        this.flagsToCode(code);
        // add/clear states
        this.statesToCode(code);
        // styles
        this.stylesToCode(code);
        //
        code.endWidget();
    }

    eventHandlersToLVGLCode(code: ZzxCode) {
        let addEventAllCallback = code.lvglBuild ? code.lvglBuild.eventHandlers.get(this) : false;

        if (this.checkedStateType == "expression") {
            code.addEventHandler("VALUE_CHANGED", (event, tick_value_change_obj) => {
                const ta = code.callFreeFunctionWithAssignment("lv_obj_t *", "ta", code.lv_event_get_target, event);
                code.ifNotEqual(tick_value_change_obj, ta, () => {
                    const value = code.callFreeFunctionWithAssignment(
                        "bool",
                        "value",
                        "lv_obj_has_state",
                        ta,
                        code.constant("LV_STATE_CHECKED")
                    );
                    code.assignBooleanProperty(
                        "checkedState",
                        this.checkedState as string,
                        value,
                        "Failed to assign Checked state"
                    );
                });
            });

            addEventAllCallback = true;
        }

        this.eventHandlers.forEach(eventHandler => {
            const checkedOrUncheckedEvent =
                eventHandler.eventName == "CHECKED" || eventHandler.eventName == "UNCHECKED";

            // ZZX 自己的事件（clicked / pressed / …）在 ZZX 运行时跑，LVGL 不认这些名字
            if (!getLvglEvents(ProjectEditor.getProject(this))[eventHandler.eventName]) {
                return;
            }

            if (code.hasFlowSupport || checkedOrUncheckedEvent) {
                code.addEventHandler(eventHandler.eventName, (event, tick_value_change_obj) => {
                    const callback = () => {
                        if (eventHandler.handlerType == "flow") {
                            let componentIndex;
                            let outputIndex;

                            // build specific
                            if (code.lvglBuild) {
                                componentIndex = code.lvglBuild.assets.getComponentIndex(this);
                                outputIndex = code.lvglBuild.assets.getComponentOutputIndex(
                                    this,
                                    eventHandler.eventName
                                );
                            } else {
                                const page = ProjectEditor.getPage(this);
                                const pagePath = getObjectPathAsString(page);
                                const flowIndex = code.pageRuntime!.wasm.assetsMap.flowIndexes[pagePath];
                                if (flowIndex != undefined) {
                                    const flow = code.pageRuntime!.wasm.assetsMap.flows[flowIndex];
                                    const componentPath = getObjectPathAsString(this);
                                    componentIndex = flow.componentIndexes[componentPath];
                                    if (componentIndex != undefined) {
                                        const component = flow.components[componentIndex];
                                        outputIndex = component.outputIndexes[eventHandler.eventName];
                                    }
                                }
                            }

                            if (componentIndex != undefined && outputIndex != undefined) {
                                if (code.lvglBuild) {
                                    code.lvglBuild.line(`e->user_data = (void *)${eventHandler.userData};`);
                                } else {
                                    code.callFreeFunction("lvglSetEventUserData", event, eventHandler.userData);
                                }
                                code.callFreeFunction(
                                    "flowPropagateValueLVGLEvent",
                                    code.flowState,
                                    componentIndex,
                                    outputIndex,
                                    event
                                );
                            }
                        } else {
                            const action = findAction(code.project, eventHandler.action);
                            if (action) {
                                if (action.implementationType == "native" || !code.hasFlowSupport) {
                                    // build specific
                                    if (code.lvglBuild) {
                                        if (code.lvglBuild && code.hasFlowSupport) {
                                            code.lvglBuild.line(`e->user_data = (void *)${eventHandler.userData};`);
                                        }
                                        code.lvglBuild.line(
                                            `${code.lvglBuild.getActionFunctionName(eventHandler.action)}(e);`
                                        );
                                    } else {
                                        //
                                    }
                                } else {
                                    let actionFlowIndex;

                                    if (code.lvglBuild) {
                                        actionFlowIndex = code.lvglBuild.assets.getFlowIndex(action);
                                    } else {
                                        const actionPath = getObjectPathAsString(action);
                                        actionFlowIndex = code.pageRuntime!.wasm.assetsMap.flowIndexes[actionPath];
                                    }

                                    if (actionFlowIndex != undefined) {
                                        if (code.lvglBuild) {
                                            code.lvglBuild.line(`e->user_data = (void *)${eventHandler.userData};`);
                                        } else {
                                            code.callFreeFunction("lvglSetEventUserData", event, eventHandler.userData);
                                        }
                                        code.callFreeFunction(
                                            "flowPropagateValueLVGLEvent",
                                            code.flowState,
                                            -1,
                                            actionFlowIndex,
                                            event
                                        );
                                    }
                                }
                            }
                        }
                    };

                    if (eventHandler.eventName == "CHECKED") {
                        code.if(
                            code.callFreeFunctionInline(
                                "lv_obj_has_state",
                                code.callFreeFunctionInline(code.lv_event_get_target, event),
                                code.constant("LV_STATE_CHECKED")
                            ),
                            callback
                        );
                    } else if (eventHandler.eventName == "UNCHECKED") {
                        code.ifNot(
                            code.callFreeFunctionInline(
                                "lv_obj_has_state",
                                code.callFreeFunctionInline(code.lv_event_get_target, event),
                                code.constant("LV_STATE_CHECKED")
                            ),
                            callback
                        );
                    } else {
                        callback();
                    }
                });
            }

            if (code.lvglBuild) {
                if (!code.hasFlowSupport) {
                    code.lvglBuild.line(
                        `lv_obj_add_event_cb(obj, ${
                            eventHandler.eventName == "CHECKED"
                                ? code.lvglBuild.getCheckedEventHandlerCallbackName(this)
                                : eventHandler.eventName == "UNCHECKED"
                                  ? code.lvglBuild.getUncheckedEventHandlerCallbackName(this)
                                  : code.lvglBuild.getActionFunctionName(eventHandler.action)
                        }, LV_EVENT_${checkedOrUncheckedEvent ? "VALUE_CHANGED" : eventHandler.eventName}, (void *)${eventHandler.userData});`
                    );
                } else {
                    addEventAllCallback = true;
                }
            }
        });

        if (code.lvglBuild && addEventAllCallback) {
            code.lvglBuild.line(
                `lv_obj_add_event_cb(obj, ${code.lvglBuild.getEventHandlerCallbackName(
                    this
                )}, LV_EVENT_ALL, ${code.hasFlowSupport ? "flowState" : "0"});`
            );
        }
    }

    flagsToCode(code: ZzxCode) {
        const lvglClassInfoProperties = getClassInfoLvglProperties(this);

        const { added, cleared } = changes(
            lvglClassInfoProperties.defaultFlags.trim() != ""
                ? lvglClassInfoProperties.defaultFlags.split("|")
                : [],
            this.allFlags.trim() != "" ? (this.allFlags.split("|") as (keyof typeof LVGL_FLAG_CODES)[]) : []
        );
     
        if (added.length > 0) {
            let flags;
            if (code.lvglBuild) {
                flags = added.map(flag => "LV_OBJ_FLAG_" + flag).join("|");
            } else {
                flags = getCode(added, getLvglFlagCodes(this));
            }
            code.callObjectFunction("lv_obj_add_flag", flags);
        }
        if (cleared.length > 0) {
            let flags;
            if (code.lvglBuild) {
                flags = cleared.map(flag => "LV_OBJ_FLAG_" + flag).join("|");
            } else {
                flags = getCode(cleared, getLvglFlagCodes(this));
            }            
            code.callObjectFunction(code.isV9 ? "lv_obj_remove_flag" : "lv_obj_clear_flag", flags);
        }

        if (this.hiddenFlagType == "expression") {
            code.addToTick("hiddenFlag", () => {

                const new_val = code.evalBooleanProperty(
                    "bool",
                    "new_val",
                    this.hiddenFlag as string,
                    "Failed to evaluate Hidden flag"
                );

                const cur_val = code.callObjectFunctionWithAssignment(
                    "bool",
                    "cur_val",
                    "lv_obj_has_flag",
                    code.constant("LV_OBJ_FLAG_HIDDEN")
                );

                code.ifNotEqual(new_val, cur_val, () => {
                    code.tickChangeStart();

                    code.if(new_val, () => {
                        code.callObjectFunction("lv_obj_add_flag", code.constant("LV_OBJ_FLAG_HIDDEN"));
                    }, () => {
                        code.callObjectFunction(code.isV9 ? "lv_obj_remove_flag" : "lv_obj_clear_flag", code.constant("LV_OBJ_FLAG_HIDDEN"));
                    });

                    code.tickChangeEnd();
                });
            });
        }

        if (this.clickableFlagType == "expression") {
            code.addToTick("clickableFlag", () => {

                const new_val = code.evalBooleanProperty(
                    "bool",
                    "new_val",
                    this.clickableFlag as string,
                    "Failed to evaluate Clickable flag"
                );

                const cur_val = code.callObjectFunctionWithAssignment(
                    "bool",
                    "cur_val",
                    "lv_obj_has_flag",
                    code.constant("LV_OBJ_FLAG_CLICKABLE")
                );

                code.ifNotEqual(new_val, cur_val, () => {
                    code.tickChangeStart();

                    code.if(new_val, () => {
                        code.callObjectFunction("lv_obj_add_flag", code.constant("LV_OBJ_FLAG_CLICKABLE"));
                    }, () => {
                        code.callObjectFunction(code.isV9 ? "lv_obj_remove_flag" : "lv_obj_clear_flag", code.constant("LV_OBJ_FLAG_CLICKABLE"));
                    });

                    code.tickChangeEnd();
                });
            });
        }

        if (this.flagScrollbarMode) {
            code.callObjectFunction("lv_obj_set_scrollbar_mode", code.constant(`LV_SCROLLBAR_MODE_${this.flagScrollbarMode.toUpperCase()}`));
        }

        if (this.flagScrollDirection) {
            code.callObjectFunction("lv_obj_set_scroll_dir", code.constant(`LV_DIR_${this.flagScrollDirection.toUpperCase()}`));
        }

        if (this.scrollSnapX) {
            code.callObjectFunction("lv_obj_set_scroll_snap_x", code.constant(`LV_SCROLL_SNAP_${this.scrollSnapX.toUpperCase()}`));
        }

        if (this.scrollSnapY) {
            code.callObjectFunction("lv_obj_set_scroll_snap_y", code.constant(`LV_SCROLL_SNAP_${this.scrollSnapY.toUpperCase()}`));
        }            

        if (code.pageRuntime) {
            if (this.hiddenInEditor && code.pageRuntime.isEditor) {
                code.callObjectFunction("lv_obj_add_flag", code.constant("LV_OBJ_FLAG_HIDDEN"));
            }
        }
    }

    statesToCode(code: ZzxCode) {
        const added =
            this.allStates.trim() != "" ? (this.allStates.split("|") as (keyof typeof LVGL_STATE_CODES)[]) : [];

        if (added.length > 0) {
            let states;
            if (code.lvglBuild) {
                states = added.map(state => "LV_STATE_" + state).join("|");
            } else {
                states = getCode(added, code.isLVGLVersion(["9.5.0"]) ? LVGL_STATE_CODES_V9_5_0 : LVGL_STATE_CODES);
            }            
            code.callObjectFunction("lv_obj_add_state", states);
        }

        if (this.checkedStateType == "expression") {
            code.addToTick("checkedState", () => {

                const new_val = code.evalBooleanProperty(
                    "bool",
                    "new_val",
                    this.checkedState as string,
                    "Failed to evaluate Checked state"
                );

                const cur_val = code.callObjectFunctionWithAssignment(
                    "bool",
                    "cur_val",
                    "lv_obj_has_state",
                    code.constant("LV_STATE_CHECKED")
                );

                code.ifNotEqual(new_val, cur_val, () => {
                    code.tickChangeStart();

                    code.if(new_val, () => {
                        code.callObjectFunction("lv_obj_add_state", code.constant("LV_STATE_CHECKED"));
                    }, () => {
                        code.callObjectFunction(code.isV9 ? "lv_obj_remove_state" : "lv_obj_clear_state", code.constant("LV_STATE_CHECKED"));
                    });

                    code.tickChangeEnd();
                });
            });
        }
        
        if (this.disabledStateType == "expression") {
            code.addToTick("disabledState", () => {

                const new_val = code.evalBooleanProperty(
                    "bool",
                    "new_val",
                    this.disabledState as string,
                    "Failed to evaluate Disabled state"
                );

                const cur_val = code.callObjectFunctionWithAssignment(
                    "bool",
                    "cur_val",
                    "lv_obj_has_state",
                    code.constant("LV_STATE_DISABLED")
                );

                code.ifNotEqual(new_val, cur_val, () => {
                    code.tickChangeStart();

                    code.if(new_val, () => {
                        code.callObjectFunction("lv_obj_add_state", code.constant("LV_STATE_DISABLED"));
                    }, () => {
                        code.callObjectFunction(code.isV9 ? "lv_obj_remove_state" : "lv_obj_clear_state", code.constant("LV_STATE_DISABLED"));
                    });

                    code.tickChangeEnd();
                });
            });
        }        
    }

    stylesToCode(code: ZzxCode) {
        const useStyle = this.styleTemplate;
        if (useStyle) {
            const lvglStyle = findLvglStyle(ProjectEditor.getProject(this), useStyle);
            if (lvglStyle) {
                if (code.lvglBuild) {
                    code.lvglBuild.assets.markLvglStyleUsed(lvglStyle);
                    code.lvglBuild.line(`${code.lvglBuild.getAddStyleFunctionName(lvglStyle)}(obj);`);
                } else {
                    lvglStyle.lvglAddStyleToObject(code.pageRuntime!, code.objectAccessor);
                }
            }
        }

        if (code.lvglBuild) {
            this.localStyles.lvglBuild(code.lvglBuild);
        } else {
            const runtime = code.pageRuntime!;
            this.localStyles.lvglCreate(runtime, this, code.objectAccessor);
        }
    }

    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////
    ////////////////////////////////////////////////////////////////////////////////

    get childrenToRender() {
        // do not render Tab's that are not visible
        return this.children.filter(child => {
            if (isZzxTabWidget(child)) {
                if (child.tabview && child.tabIndex != child.tabview.selectedTabIndex) {
                    return false;
                }
            }
            return true;
        });
    }

    override render(flowContext: IFlowContext, width: number, height: number) {
        return this._lvglObj ? (
            <>
                <ComponentsContainerEnclosure
                    parent={this}
                    components={this.childrenToRender}
                    flowContext={flowContext}
                    width={width}
                    height={height}
                />
                {super.render(flowContext, width, height)}
            </>
        ) : null;
    }
}
