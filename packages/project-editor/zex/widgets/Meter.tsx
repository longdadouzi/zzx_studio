import React from "react";
import { observable, makeObservable } from "mobx";

import { ColorFormat } from "project-editor/features/style/color-format";

import {
    ClassInfo,
    EezObject,
    IMessage,
    MessageType,
    PropertyInfo,
    PropertyType,
    findPropertyByNameInClassInfo,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import { findBitmap, getName, NamingConvention, ProjectType } from "project-editor/project/project";

import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";

import { ZexPageRuntime } from "project-editor/zex/page-runtime";

import { ZexWidget } from "./internal";
import {
    ZexPropertyType,
    makeLvglExpressionProperty
} from "../expression-property";
import { checkWidgetTypeLvglVersion, getExpressionPropertyData, getFlowStateAddressIndex } from "project-editor/zex/widget-common";
import { zexOwnPropertyDefaultFn } from "project-editor/zex/widget-style-defaults";
import {
    createObject,
    getAncestorOfType,
    getChildOfObject,
    getClassInfo,
    Message,
    ProjectStore,
    propertyNotFoundMessage
} from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { showGenericDialog } from "eez-studio-ui/generic-dialog";
import { humanize } from "eez-studio-shared/string";
import { getComponentName } from "project-editor/flow/components/components-registry";
import { checkExpression } from "project-editor/flow/expression";
import {
    isFlowProperty,
    makeExpressionProperty
} from "project-editor/flow/component";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";
import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////

const LVGL_METER_INDICATOR_TYPES = {
    NEEDLE_IMG: 0,
    NEEDLE_LINE: 1,
    SCALE_LINES: 2,
    ARC: 3
};

////////////////////////////////////////////////////////////////////////////////

export class ZexMeterIndicator extends EezObject {
    identifier: string;
    type: keyof typeof LVGL_METER_INDICATOR_TYPES;

    static classInfo: ClassInfo = {
        getClass: function (
            projectStore: ProjectStore,
            object: ZexMeterIndicator
        ) {
            if (object.type == "NEEDLE_IMG") return ZexMeterIndicatorNeedleImg;
            else if (object.type == "NEEDLE_LINE")
                return ZexMeterIndicatorNeedleLine;
            else if (object.type == "SCALE_LINES")
                return ZexMeterIndicatorScaleLines;
            return ZexMeterIndicatorArc;
        },

        properties: [
            {
                name: "identifier",
                displayName: _("lvgl.widget.name", "Name"),
                type: PropertyType.String,
                isOptional: true
            },
            {
                name: "codeIdentifier",
                type: PropertyType.String,
                computed: true,
                formText: `This identifier will be used in the generated source code. It is different from the "Name" above because in the source code we are following "lowercase with underscore" naming convention.`,
                disabled: (object: ZexWidget) => object.codeIdentifier == undefined
            },            
            {
                name: "type",
                type: PropertyType.Enum,
                enumItems: Object.keys(LVGL_METER_INDICATOR_TYPES).map(id => ({
                    id
                })),
                enumDisallowUndefined: true,
                hideInPropertyGrid: true
            }
        ],

        newItem: async (object: ZexMeterIndicator[]) => {
            const project = ProjectEditor.getProject(object);

            const result = await showGenericDialog({
                dialogDefinition: {
                    title: "New LVGL Action",
                    fields: [
                        {
                            name: "type",
                            displayName: _("lvgl.widget.indicatorType", "Indicator type"),
                            type: "enum",
                            enumItems: Object.keys(
                                LVGL_METER_INDICATOR_TYPES
                            ).map(id => ({
                                id,
                                label:
                                    id == "NEEDLE_IMG"
                                        ? "Needle image"
                                        : humanize(id)
                            }))
                        }
                    ]
                },
                values: {
                    action: "CHANGE_SCREEN"
                },
                dialogContext: project,
                modal: true,
                backdrop: "static"
            });

            const indicatorTypeProperties = {
                type: result.values.type
            };

            let indicatorTypeObject;

            if (result.values.type == "NEEDLE_IMG") {
                indicatorTypeObject = createObject<ZexMeterIndicatorNeedleImg>(
                    project._store,
                    Object.assign(
                        indicatorTypeProperties,
                        ZexMeterIndicatorNeedleImg.classInfo.defaultValue
                    ),
                    ZexMeterIndicatorNeedleImg
                );
            } else if (result.values.type == "NEEDLE_LINE") {
                indicatorTypeObject =
                    createObject<ZexMeterIndicatorNeedleLine>(
                        project._store,
                        Object.assign(
                            indicatorTypeProperties,
                            ZexMeterIndicatorNeedleLine.classInfo.defaultValue
                        ),
                        ZexMeterIndicatorNeedleLine
                    );
            } else if (result.values.type == "SCALE_LINES") {
                indicatorTypeObject =
                    createObject<ZexMeterIndicatorScaleLines>(
                        project._store,
                        Object.assign(
                            indicatorTypeProperties,
                            ZexMeterIndicatorScaleLines.classInfo.defaultValue
                        ),
                        ZexMeterIndicatorScaleLines
                    );
            } else {
                indicatorTypeObject = createObject<ZexMeterIndicatorArc>(
                    project._store,
                    Object.assign(
                        indicatorTypeProperties,
                        ZexMeterIndicatorArc.classInfo.defaultValue
                    ),
                    ZexMeterIndicatorArc
                );
            }

            return indicatorTypeObject;
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            identifier: observable,
            type: observable
        });
    }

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

    lvglCreateObj(
        runtime: ZexPageRuntime,
        obj: number,
        scale: number,
        scaleIndex: number,
        indicatorIndex: number
    ) {}

    addToTick(
        code: ZexCode,
        indicatorObj: any,
        propName: string,
        propFullName: string,
        get_cur_val: string,
        setFunc: string
    ) {
        if ((this as any)[propName + "Type"] != "expression") {
            return;
        }

        code.addToTick(propFullName, () => {
            const widget = getAncestorOfType<ZexWidget>(
                this,
                ZexWidget.classInfo
            )!;

            if (code.lvglBuild) {
                const build = code.lvglBuild;

                build.blockStart(`if (${indicatorObj}) {`);
            } else {
                // we already have indicatorObj for the Simulator
            }

            const new_val = code.evalIntegerProperty(
                "int32_t",
                "new_val",
                (this as any)[propName],
                `Failed to evaluate ${humanize(propName)} in ${getComponentName(
                    widget.type
                )} widget`
            );

            let cur_val;
            if (code.lvglBuild) {
                code.lvglBuild.line(
                    `int32_t cur_val = ${indicatorObj}->${get_cur_val};`
                );
                cur_val = "cur_val";
            } else {
                cur_val = code.callFreeFunction(
                    "lvglGetIndicator_" + get_cur_val,
                    indicatorObj
                );
            }

            code.ifNotEqual(new_val, cur_val, () => {
                code.tickChangeStart();
                code.callObjectFunction(setFunc, indicatorObj, new_val);
                code.tickChangeEnd();
            });

            if (code.lvglBuild) {
                code.blockEnd("}");
            }
        });
    }

    toLVGLCode(
        code: ZexCode,
        scaleObj: any,
        scaleIndex: number,
        indicatorIndex: number
    ) {}
}

////////////////////////////////////////////////////////////////////////////////

export class ZexMeterIndicatorNeedleImg extends ZexMeterIndicator {
    image: string;
    pivotX: number;
    pivotY: number;
    value: number | string;
    valueType: ZexPropertyType;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            image: observable,
            pivotX: observable,
            pivotY: observable,
            value: observable,
            valueType: observable
        });
    }

    static classInfo = makeDerivedClassInfo(ZexMeterIndicator.classInfo, {
        properties: [
            {
                name: "image",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "bitmaps",
                propertyGridGroup: specificGroup
            },
            {
                name: "pivotX",
                type: PropertyType.Number
            },
            {
                name: "pivotY",
                type: PropertyType.Number
            },
            ...makeLvglExpressionProperty(
                "value",
                "integer",
                "input",
                ["literal", "expression"],
                {}
            )
        ],

        listLabel: (
            indicator: ZexMeterIndicatorNeedleImg,
            collapsed: boolean
        ) => "Needle image",

        defaultValue: {
            pivotX: 0,
            pivotY: 0,
            value: 30,
            valueType: "literal"
        },

        check: (
            indicator: ZexMeterIndicatorNeedleImg,
            messages: IMessage[]
        ) => {
            if (indicator.image) {
                const bitmap = findBitmap(
                    ProjectEditor.getProject(indicator),
                    indicator.image
                );

                if (!bitmap) {
                    messages.push(propertyNotFoundMessage(indicator, "image"));
                }
            }

            if (indicator.valueType == "expression") {
                try {
                    const widget = getAncestorOfType<ZexWidget>(
                        indicator,
                        ZexWidget.classInfo
                    )!;

                    checkExpression(widget, indicator.value as string);
                } catch (err) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Invalid expression: ${err}`,
                            getChildOfObject(indicator, "value")
                        )
                    );
                }
            }
        }
    });

    override toLVGLCode(
        code: ZexCode,
        scaleObj: any,
        scaleIndex: number,
        indicatorIndex: number
    ) {
        const indicatorObj = code.callObjectFunctionWithAssignmentToStateVar(
            this.objID,
            "lv_meter_indicator_t *",
            this.identifier ? `${this.identifier}!` : "indicator",
            "lv_meter_add_needle_img",
            scaleObj,
            code.image(this.image),
            this.pivotX,
            this.pivotY
        );

        if (this.valueType == "literal") {
            code.callObjectFunction(
                "lv_meter_set_indicator_value",
                indicatorObj,
                this.value
            );
        } else {
            this.addToTick(
                code,
                indicatorObj,
                "value",
                `scales[${scaleIndex}].indicators[${indicatorIndex}].value`,
                "start_value",
                "lv_meter_set_indicator_value"
            );
        }
    }
}

registerClass("ZexMeterIndicatorNeedleImg", ZexMeterIndicatorNeedleImg);

////////////////////////////////////////////////////////////////////////////////

export class ZexMeterIndicatorNeedleLine extends ZexMeterIndicator {
    width: number;
    color: string;
    radiusModifier: number;
    value: number | string;
    valueType: ZexPropertyType;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            width: observable,
            color: observable,
            radiusModifier: observable,
            value: observable,
            valueType: observable
        });
    }

    static classInfo = makeDerivedClassInfo(ZexMeterIndicator.classInfo, {
        properties: [
            {
                name: "width",
                type: PropertyType.Number
            },
            {
                name: "color",
                type: PropertyType.ThemedColor,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexMeterIndicatorNeedleLine",
                    "color"
                )
            },
            {
                name: "radiusModifier",
                type: PropertyType.Number
            },
            ...makeLvglExpressionProperty(
                "value",
                "integer",
                "input",
                ["literal", "expression"],
                {}
            )
        ],

        listLabel: (
            indicator: ZexMeterIndicatorNeedleLine,
            collapsed: boolean
        ) => "Needle line",

        defaultValue: {
            width: 3,
            radiusModifier: -28,
            value: 30,
            valueType: "literal"
        },

        check: (
            indicator: ZexMeterIndicatorNeedleLine,
            messages: IMessage[]
        ) => {
            if (indicator.valueType == "expression") {
                try {
                    const widget = getAncestorOfType<ZexWidget>(
                        indicator,
                        ZexWidget.classInfo
                    )!;

                    checkExpression(widget, indicator.value as string);
                } catch (err) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Invalid expression: ${err}`,
                            getChildOfObject(indicator, "value")
                        )
                    );
                }
            }

            const project = ProjectEditor.getProject(indicator);
            if (
                indicator.color &&
                !ColorFormat.isValid(indicator.color, project)
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `invalid color`,
                        getChildOfObject(indicator, "color")
                    )
                );
            }
        }
    });

    override toLVGLCode(
        code: ZexCode,
        scaleObj: any,
        scaleIndex: number,
        indicatorIndex: number
    ) {
        const indicatorVar = code.genStateVar(
            this.objID,
            "lv_meter_indicator_t *",
            this.identifier ? `${this.identifier}!` : "indicator"
        );
        
        code.buildColor(
            this,
            this.color,
            () => indicatorVar,
            (color, indicatorVar) => {
                const indicatorObj = code.callObjectFunctionWithAssignment(
                    "lv_meter_indicator_t *",
                    "indicator",
                    "lv_meter_add_needle_line",
                    scaleObj,
                    this.width,
                    code.color(color),
                    this.radiusModifier
                );

                code.assingToStateVar(indicatorVar, indicatorObj);

                if (this.valueType == "literal") {
                    code.callObjectFunction(
                        "lv_meter_set_indicator_value",
                        indicatorObj,
                        this.value
                    );
                } else {
                    this.addToTick(
                        code,
                        code.lvglBuild ? indicatorVar : indicatorObj,
                        "value",
                        `scales[${scaleIndex}].indicators[${indicatorIndex}].value`,
                        "start_value",
                        "lv_meter_set_indicator_value"
                    );
                }
            },
            (color, indicatorVar) => {
                if (code.lvglBuild) {
                    const build = code.lvglBuild;
                    if (code.screensLifetimeSupport) {
                        build.line(
                            `if (${indicatorVar}) ${indicatorVar}->type_data.needle_line.color = ${color};`
                        );
                    } else {
                        build.line(
                            `${indicatorVar}->type_data.needle_line.color = ${color};`
                        );
                    }
                } else {
                    code.callObjectFunction(
                        "lvglMeterIndicatorNeedleLineSetColor",
                        indicatorVar,
                        color
                    );
                }
            }
        );
    }
}

registerClass("ZexMeterIndicatorNeedleLine", ZexMeterIndicatorNeedleLine);

////////////////////////////////////////////////////////////////////////////////

export class ZexMeterIndicatorScaleLines extends ZexMeterIndicator {
    colorStart: string;
    colorEnd: string;
    local: boolean;
    widthModifier: number;

    startValue: number | string;
    startValueType: ZexPropertyType;

    endValue: number | string;
    endValueType: ZexPropertyType;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            colorStart: observable,
            colorEnd: observable,
            local: observable,
            widthModifier: observable,
            startValue: observable,
            startValueType: observable,
            endValue: observable,
            endValueType: observable
        });
    }

    static classInfo = makeDerivedClassInfo(ZexMeterIndicator.classInfo, {
        properties: [
            {
                name: "colorStart",
                type: PropertyType.ThemedColor
            },
            {
                name: "colorEnd",
                type: PropertyType.ThemedColor
            },
            {
                name: "local",
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true
            },
            {
                name: "widthModifier",
                type: PropertyType.Number
            },
            ...makeLvglExpressionProperty(
                "startValue",
                "integer",
                "input",
                ["literal", "expression"],
                {}
            ),
            ...makeLvglExpressionProperty(
                "endValue",
                "integer",
                "input",
                ["literal", "expression"],
                {}
            )
        ],

        listLabel: (
            indicator: ZexMeterIndicatorScaleLines,
            collapsed: boolean
        ) => "Scale lines",

        defaultValue: {
            colorStart: "#000000",
            colorEnd: "#a0a0a0",
            local: false,
            widthModifier: 0,
            startValue: 0,
            startValueType: "literal",
            endValue: 30,
            endValueType: "literal"
        },

        check: (
            indicator: ZexMeterIndicatorScaleLines,
            messages: IMessage[]
        ) => {
            if (indicator.startValueType == "expression") {
                try {
                    const widget = getAncestorOfType<ZexWidget>(
                        indicator,
                        ZexWidget.classInfo
                    )!;

                    checkExpression(widget, indicator.startValue as string);
                } catch (err) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Invalid expression: ${err}`,
                            getChildOfObject(indicator, "startValue")
                        )
                    );
                }
            }

            if (indicator.endValueType == "expression") {
                try {
                    const widget = getAncestorOfType<ZexWidget>(
                        indicator,
                        ZexWidget.classInfo
                    )!;

                    checkExpression(widget, indicator.endValue as string);
                } catch (err) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Invalid expression: ${err}`,
                            getChildOfObject(indicator, "endValue")
                        )
                    );
                }
            }

            const project = ProjectEditor.getProject(indicator);

            if (!ColorFormat.isValid(indicator.colorStart, project)) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `invalid color`,
                        getChildOfObject(indicator, "colorStart")
                    )
                );
            }

            if (!ColorFormat.isValid(indicator.colorEnd, project)) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `invalid color`,
                        getChildOfObject(indicator, "colorEnd")
                    )
                );
            }
        }
    });

    override toLVGLCode(
        code: ZexCode,
        scaleObj: any,
        scaleIndex: number,
        indicatorIndex: number
    ) {
        const indicatorVar = code.genStateVar(
            this.objID,
            "lv_meter_indicator_t *",
            this.identifier ? `${this.identifier}!` : "indicator"
        );

        code.buildColor2(
            this,
            this.colorStart,
            this.colorEnd,
            () => indicatorVar,
            (colorStart, colorEnd, indicatorVar) => {
                const indicatorObj = code.callObjectFunctionWithAssignment(
                    "lv_meter_indicator_t *",
                    "indicator",
                    "lv_meter_add_scale_lines",
                    scaleObj,
                    code.color(colorStart),
                    code.color(colorEnd),
                    this.local,
                    this.widthModifier
                );

                code.assingToStateVar(indicatorVar, indicatorObj);

                if (this.startValueType == "literal") {
                    code.callObjectFunction(
                        "lv_meter_set_indicator_start_value",
                        indicatorObj,
                        this.startValue
                    );
                } else {
                    this.addToTick(
                        code,
                        code.lvglBuild ? indicatorVar : indicatorObj,
                        "startValue",
                        `scales[${scaleIndex}].indicators[${indicatorIndex}].startValue`,
                        "start_value",
                        "lv_meter_set_indicator_start_value"
                    );
                }

                if (this.endValueType == "literal") {
                    code.callObjectFunction(
                        "lv_meter_set_indicator_end_value",
                        indicatorObj,
                        this.endValue
                    );
                } else {
                    this.addToTick(
                        code,
                        code.lvglBuild ? indicatorVar : indicatorObj,
                        "endValue",
                        `scales[${scaleIndex}].indicators[${indicatorIndex}].endValue`,
                        "end_value",
                        "lv_meter_set_indicator_end_value"
                    );
                }
            },
            (colorStart, colorEnd, indicatorVar) => {
                if (code.lvglBuild) {
                    if (code.screensLifetimeSupport) {
                        code.blockStart(`if (${indicatorVar}) {`);
                    }

                    const build = code.lvglBuild;

                    build.line(
                        `${indicatorVar}->type_data.scale_lines.color_start = ${colorStart};`
                    );
                    build.line(
                        `${indicatorVar}->type_data.scale_lines.color_end = ${colorEnd};`
                    );

                    if (code.screensLifetimeSupport) {
                        code.blockEnd("}");
                    }
                } else {
                    if (colorStart != undefined) {
                        code.callObjectFunction(
                            "lvglMeterIndicatorScaleLinesSetColorStart",
                            indicatorVar,
                            colorStart
                        );
                    }

                    if (colorEnd != undefined) {
                        code.callObjectFunction(
                            "lvglMeterIndicatorScaleLinesSetColorEnd",
                            indicatorVar,
                            colorEnd
                        );
                    }
                }
            }
        );
    }
}

registerClass("ZexMeterIndicatorScaleLines", ZexMeterIndicatorScaleLines);

////////////////////////////////////////////////////////////////////////////////

export class ZexMeterIndicatorArc extends ZexMeterIndicator {
    width: number;
    color: string;
    radiusModifier: number;

    startValue: number | string;
    startValueType: ZexPropertyType;

    endValue: number | string;
    endValueType: ZexPropertyType;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            width: observable,
            color: observable,
            radiusModifier: observable,
            startValue: observable,
            startValueType: observable,
            endValue: observable,
            endValueType: observable
        });
    }

    static classInfo = makeDerivedClassInfo(ZexMeterIndicator.classInfo, {
        properties: [
            {
                name: "width",
                type: PropertyType.Number
            },
            {
                name: "color",
                type: PropertyType.ThemedColor
            },
            {
                name: "radiusModifier",
                type: PropertyType.Number
            },
            ...makeLvglExpressionProperty(
                "startValue",
                "integer",
                "input",
                ["literal", "expression"],
                {}
            ),
            ...makeLvglExpressionProperty(
                "endValue",
                "integer",
                "input",
                ["literal", "expression"],
                {}
            )
        ],

        listLabel: (indicator: ZexMeterIndicatorArc, collapsed: boolean) =>
            "Arc",

        defaultValue: {
            width: 2,
            color: "#000000",
            radiusModifier: 0,
            startValue: 0,
            startValueType: "literal",
            endValue: 30,
            endValueType: "literal"
        },

        check: (indicator: ZexMeterIndicatorArc, messages: IMessage[]) => {
            if (indicator.startValueType == "expression") {
                try {
                    const widget = getAncestorOfType<ZexWidget>(
                        indicator,
                        ZexWidget.classInfo
                    )!;

                    checkExpression(widget, indicator.startValue as string);
                } catch (err) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Invalid expression: ${err}`,
                            getChildOfObject(indicator, "startValue")
                        )
                    );
                }
            }

            if (indicator.endValueType == "expression") {
                try {
                    const widget = getAncestorOfType<ZexWidget>(
                        indicator,
                        ZexWidget.classInfo
                    )!;

                    checkExpression(widget, indicator.endValue as string);
                } catch (err) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Invalid expression: ${err}`,
                            getChildOfObject(indicator, "endValue")
                        )
                    );
                }
            }

            const project = ProjectEditor.getProject(indicator);
            if (
                indicator.color &&
                !ColorFormat.isValid(indicator.color, project)
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `invalid color`,
                        getChildOfObject(indicator, "color")
                    )
                );
            }
        }
    });

    override toLVGLCode(
        code: ZexCode,
        scaleObj: any,
        scaleIndex: number,
        indicatorIndex: number
    ) {
        const indicatorVar = code.genStateVar(
            this.objID,
            "lv_meter_indicator_t *",
            this.identifier ? `${this.identifier}!` : "indicator"
        );
        
        code.buildColor(
            this,
            this.color,
            () => indicatorVar,
            (color, indicatorVar) => {
                const indicatorObj = code.callObjectFunctionWithAssignment(
                    "lv_meter_indicator_t *",
                    "indicator",
                    "lv_meter_add_arc",
                    scaleObj,
                    this.width,
                    code.color(color),
                    this.radiusModifier
                );

                code.assingToStateVar(indicatorVar, indicatorObj);

                if (this.startValueType == "literal") {
                    code.callObjectFunction(
                        "lv_meter_set_indicator_start_value",
                        indicatorObj,
                        this.startValue
                    );
                } else {
                    this.addToTick(
                        code,
                        code.lvglBuild ? indicatorVar : indicatorObj,
                        "startValue",
                        `scales[${scaleIndex}].indicators[${indicatorIndex}].startValue`,
                        "start_value",
                        "lv_meter_set_indicator_start_value"
                    );
                }

                if (this.endValueType == "literal") {
                    code.callObjectFunction(
                        "lv_meter_set_indicator_end_value",
                        indicatorObj,
                        this.endValue
                    );
                } else {
                    this.addToTick(
                        code,
                        code.lvglBuild ? indicatorVar : indicatorObj,
                        "endValue",
                        `scales[${scaleIndex}].indicators[${indicatorIndex}].endValue`,
                        "end_value",
                        "lv_meter_set_indicator_end_value"
                    );
                }
            },
            (color, indicatorVar) => {
                if (code.lvglBuild) {
                    const build = code.lvglBuild;
                    if (code.screensLifetimeSupport) {
                        build.line(
                            `if (${indicatorVar}) ${indicatorVar}->type_data.arc.color = ${color};`
                        );
                    } else {
                        build.line(
                            `${indicatorVar}->type_data.arc.color = ${color};`
                        );
                    }
                } else {
                    code.callObjectFunction(
                        "lvglMeterIndicatorArcSetColor",
                        indicatorVar,
                        color
                    );
                }
            }
        );
    }
}

registerClass("ZexMeterIndicatorArc", ZexMeterIndicatorArc);

////////////////////////////////////////////////////////////////////////////////

class ZexMeterScale extends EezObject {
    identifier: string;

    minorTickCount: number;
    minorTickLineWidth: number;
    minorTickLength: number;
    minorTickColor: string;

    nthMajor: number;
    majorTickWidth: number;
    majorTickLength: number;
    majorTickColor: string;

    label: string;
    labelGap: number;

    scaleMin: number;
    scaleMax: number;
    scaleAngleRange: number;
    scaleRotation: number;

    indicators: ZexMeterIndicator[];

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "identifier",
                displayName: _("lvgl.widget.name", "Name"),
                type: PropertyType.String,
                isOptional: true
            },
            {
                name: "codeIdentifier",
                type: PropertyType.String,
                computed: true,
                formText: `This identifier will be used in the generated source code. It is different from the "Name" above because in the source code we are following "lowercase with underscore" naming convention.`,
                disabled: (object: ZexWidget) => object.codeIdentifier == undefined
            },            

            { name: "scaleMin", type: PropertyType.Number },
            { name: "scaleMax", type: PropertyType.Number },
            { name: "scaleAngleRange", type: PropertyType.Number },
            { name: "scaleRotation", type: PropertyType.Number },

            { name: "minorTickCount", type: PropertyType.Number },
            { name: "minorTickLineWidth", type: PropertyType.Number },
            { name: "minorTickLength", type: PropertyType.Number },
            {
                name: "minorTickColor",
                type: PropertyType.ThemedColor,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexMeterWidget",
                    "minorTickColor"
                )
            },

            {
                name: "nthMajor",
                displayName: _("lvgl.widget.majorTickDistance", "Major tick distance"),
                type: PropertyType.Number
            },
            {
                name: "majorTickWidth",
                displayName: _("lvgl.widget.majorTickLineWidth", "Major tick line width"),
                type: PropertyType.Number
            },
            { name: "majorTickLength", type: PropertyType.Number },
            {
                name: "majorTickColor",
                type: PropertyType.ThemedColor,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexMeterWidget",
                    "majorTickColor"
                )
            },

            makeExpressionProperty(
                {
                    name: "label",
                    displayName: _("lvgl.widget.majorTickLabel", "Major tick label"),
                    type: PropertyType.MultilineText,
                    disabled: object =>
                        !ProjectEditor.getProject(object).projectTypeTraits
                            .hasFlowSupport
                },
                "string"
            ),
            {
                name: "labelGap",
                displayName: _("lvgl.widget.majorTickLabelGap", "Major Tick label gap"),
                type: PropertyType.Number
            },

            {
                name: "indicators",
                type: PropertyType.Array,
                typeClass: ZexMeterIndicator,
                partOfNavigation: false,
                enumerable: false,
                defaultValue: []
            }
        ],

        listLabel: (scale: ZexMeterScale, collapsed: boolean) => "Scale",

        defaultValue: {
            minorTickCount: 41,
            minorTickLineWidth: 1,
            minorTickLength: 5,

            nthMajor: 8,
            majorTickWidth: 3,
            majorTickLength: 10,

            labelGap: 10,

            scaleMin: 0,
            scaleMax: 100,
            scaleAngleRange: 300,
            scaleRotation: 120,

            indicators: [
                Object.assign(
                    {},
                    { type: "NEEDLE_LINE" },
                    ZexMeterIndicatorNeedleLine.classInfo.defaultValue
                )
            ]
        },

        check: (scale: ZexMeterScale, messages: IMessage[]) => {
            if (
                ProjectEditor.getProject(scale).projectTypeTraits
                    .hasFlowSupport &&
                scale.label
            ) {
                try {
                    const widget = getAncestorOfType<ZexWidget>(
                        scale,
                        ZexWidget.classInfo
                    )!;

                    checkExpression(widget, scale.label);
                } catch (err) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Invalid expression: ${err}`,
                            getChildOfObject(scale, "label")
                        )
                    );
                }
            }

            const project = ProjectEditor.getProject(scale);

            // 没设值就是走设备端主题默认，不算错误
            if (
                scale.minorTickColor &&
                !ColorFormat.isValid(scale.minorTickColor, project)
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `invalid color`,
                        getChildOfObject(scale, "minorTickColor")
                    )
                );
            }

            if (
                scale.majorTickColor &&
                !ColorFormat.isValid(scale.majorTickColor, project)
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `invalid color`,
                        getChildOfObject(scale, "majorTickColor")
                    )
                );
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            identifier: observable,

            minorTickCount: observable,
            minorTickLineWidth: observable,
            minorTickLength: observable,
            minorTickColor: observable,

            nthMajor: observable,
            majorTickWidth: observable,
            majorTickLength: observable,
            majorTickColor: observable,

            label: observable,
            labelGap: observable,

            scaleMin: observable,
            scaleMax: observable,
            scaleAngleRange: observable,
            scaleRotation: observable
        });
    }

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
}

////////////////////////////////////////////////////////////////////////////////

export class ZexMeterWidget extends ZexWidget {
    scales: ZexMeterScale[];

    static classInfo = makeDerivedClassInfo(ZexWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType, projectStore) =>
            projectType === ProjectType.ZEX &&
            (!projectStore ||
                projectStore.project.settings.general.lvglVersion.startsWith(
                    "8."
                )),

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("lvgl.widget.meter"),

        properties: [
            {
                name: "scales",
                type: PropertyType.Array,
                typeClass: ZexMeterScale,
                propertyGridGroup: specificGroup,
                partOfNavigation: false,
                enumerable: false,
                defaultValue: []
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 180,
            height: 180,
            clickableFlag: true,
            scales: [Object.assign({}, ZexMeterScale.classInfo.defaultValue)]
        },

        icon: (
            <svg viewBox="0 0 32 32" fill="currentColor">
                <path d="M26 16a9.9283 9.9283 0 0 0-1.1392-4.6182l-1.4961 1.4961A7.9483 7.9483 0 0 1 24 16Zm-2.5859-6L22 8.5859l-4.7147 4.7147A2.9659 2.9659 0 0 0 16 13a3 3 0 1 0 3 3 2.9659 2.9659 0 0 0-.3006-1.2853ZM16 17a1 1 0 1 1 1-1 1.0013 1.0013 0 0 1-1 1Zm0-9a7.9515 7.9515 0 0 1 3.1223.6353l1.4961-1.4961A9.9864 9.9864 0 0 0 6 16h2a8.0092 8.0092 0 0 1 8-8Z" />
                <path d="M16 30a14 14 0 1 1 14-14 14.0158 14.0158 0 0 1-14 14Zm0-26a12 12 0 1 0 12 12A12.0137 12.0137 0 0 0 16 4Z" />
                <path
                    data-name="&lt;Transparent Rectangle&gt;"
                    fill="none"
                    d="M0 0h32v32H0z"
                />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN", "TICKS", "INDICATOR", "ITEMS"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE",

            oldInitFlags:
                "PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLLABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN",
            oldDefaultFlags:
                "CLICKABLE|PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLLABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN"
        },

        getAdditionalFlowProperties: (widget: ZexMeterWidget) => {
            const properties: PropertyInfo[] = [];
            for (
                let scaleIndex = 0;
                scaleIndex < widget.scales.length;
                scaleIndex++
            ) {
                const scale = widget.scales[scaleIndex];

                if (
                    ProjectEditor.getProject(widget).projectTypeTraits
                        .hasFlowSupport &&
                    scale.label
                ) {
                    properties.push(
                        Object.assign(
                            {},
                            findPropertyByNameInClassInfo(
                                ZexMeterScale.classInfo,
                                "label"
                            ),
                            {
                                name: `scales[${scaleIndex}].label`
                            }
                        )
                    );
                }

                for (
                    let indicatorIndex = 0;
                    indicatorIndex < scale.indicators.length;
                    indicatorIndex++
                ) {
                    const indicator = scale.indicators[indicatorIndex];
                    const classInfo = getClassInfo(indicator);
                    const flowProperties = classInfo.properties.filter(
                        propertyInfo =>
                            isFlowProperty(indicator, propertyInfo, [
                                "input",
                                "template-literal",
                                "assignable"
                            ])
                    );
                    flowProperties.forEach(flowProperty =>
                        properties.push(
                            Object.assign({}, flowProperty, {
                                name: `scales[${scaleIndex}].indicators[${indicatorIndex}].${flowProperty.name}`
                            })
                        )
                    );
                }
            }
            return properties;
        },

        check: (widget, messages) =>
            checkWidgetTypeLvglVersion(widget, messages, "8.")
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            scales: observable
        });
    }

    override toLVGLCode(code: ZexCode) {
        if (code.isV9) {
            // Meter widget doesn't exist in LVGL version 9.x
            code.createObject("lv_obj_create");
            return;
        }

        code.createObject("lv_meter_create");

        for (
            let scaleIndex = 0;
            scaleIndex < this.scales.length;
            scaleIndex++
        ) {
            const scale = this.scales[scaleIndex];

            code.blockStart("{");

            const scaleObj = code.callObjectFunctionWithAssignment(
                "lv_meter_scale_t *",
                "scale",
                "lv_meter_add_scale"
            );

            const scaleVar = code.genStateVar(
                scale.objID,
                "lv_meter_scale_t *",
                scale.identifier ? `${scale.identifier}!` : "scale"
            );

            code.buildColor2(
                this,
                scale.minorTickColor,
                scale.majorTickColor,
                () => scaleVar,
                (minorTickColor, majorTickColor, scaleVar) => {
                    code.assingToStateVar(scaleVar, "scale");

                    code.callObjectFunction(
                        "lv_meter_set_scale_ticks",
                        scaleObj,
                        Math.max(scale.minorTickCount, 2),
                        scale.minorTickLineWidth,
                        scale.minorTickLength,
                        code.color(minorTickColor)
                    );

                    code.callObjectFunction(
                        "lv_meter_set_scale_major_ticks",
                        scaleObj,
                        scale.nthMajor,
                        scale.majorTickWidth,
                        scale.majorTickLength,
                        code.color(majorTickColor),
                        scale.labelGap
                    );
                },
                (minorTickColor, majorTickColor, scaleVar) => {
                    if (code.lvglBuild) {
                        if (code.screensLifetimeSupport) {
                            code.blockStart(`if (${scaleVar}) {`);
                        }

                        const build = code.lvglBuild;

                        build.line(
                            `${scaleVar}->tick_color = ${minorTickColor};`
                        );
                        build.line(
                            `${scaleVar}->tick_major_color = ${majorTickColor};`
                        );

                        if (code.screensLifetimeSupport) {
                            code.blockEnd("}");
                        }
                    } else {
                        if (minorTickColor != undefined) {
                            code.callObjectFunction(
                                "lvglMeterScaleSetMinorTickColor",
                                scaleObj,
                                minorTickColor
                            );
                        }

                        if (majorTickColor != undefined) {
                            code.callObjectFunction(
                                "lvglMeterScaleSetMajorTickColor",
                                scaleObj,
                                majorTickColor
                            );
                        }
                    }
                }
            );

            code.callObjectFunction(
                "lv_meter_set_scale_range",
                scaleObj,
                scale.scaleMin,
                scale.scaleMax,
                scale.scaleAngleRange,
                scale.scaleRotation
            );

            for (
                let indicatorIndex = 0;
                indicatorIndex < scale.indicators.length;
                indicatorIndex++
            ) {
                const indicator = scale.indicators[indicatorIndex];

                code.blockStart("{");

                indicator.toLVGLCode(
                    code,
                    scaleObj,
                    scaleIndex,
                    indicatorIndex
                );

                code.blockEnd("}");
            }

            code.blockEnd("}");

            if (code.hasFlowSupport && scale.label) {
                code.addEventHandler("DRAW_PART_BEGIN", event => {
                    if (code.lvglBuild) {
                        const build = code.lvglBuild!;

                        code.callFreeFunctionWithAssignment(
                            "lv_obj_draw_part_dsc_t *",
                            "draw_part_dsc",
                            "lv_event_get_draw_part_dsc",
                            "e"
                        );

                        build.line(
                            `if (draw_part_dsc->class_p != &lv_meter_class) return;`
                        );
                        build.line(
                            `if (draw_part_dsc->type != LV_METER_DRAW_PART_TICK) return;`
                        );

                        build.line(`const char *temp;`);
                        build.line(
                            `g_eezFlowLvlgMeterTickIndex = draw_part_dsc->id;`
                        );

                        const componentIndex =
                            build.assets.getComponentIndex(this);
                        const propertyIndex =
                            build.assets.getComponentPropertyIndex(
                                this,
                                `scales[${scaleIndex}].label`
                            );

                        build.line(
                            `temp = evalTextProperty(flowState, ${componentIndex}, ${propertyIndex}, "Failed to evalute scale label in Meter widget");`
                        );

                        code.if("temp", () => {
                            build.line(`static char label[32];`);
                            build.line(`strncpy(label, temp, sizeof(label));`);
                            build.line(`label[sizeof(label) - 1] = 0;`);
                            build.line(`draw_part_dsc->text = label;`);
                            build.line(
                                `draw_part_dsc->text_length = sizeof(label);`
                            );
                        });
                    } else {
                        const pageRuntime = code.pageRuntime!;
                        const propExpr = getExpressionPropertyData(pageRuntime, this, `scales[${scaleIndex}].label`);
                        if (propExpr) {
                            code.callFreeFunction(
                                "onMeterTickLabelEventCallback",
                                event,
                                getFlowStateAddressIndex(pageRuntime),
                                propExpr.componentIndex,
                                propExpr.propertyIndex
                            );
                        }
                    }
                });
            }
        }
    }
}
