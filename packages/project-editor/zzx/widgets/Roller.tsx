import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { observable, makeObservable } from "mobx";

import {
    IEezObject,
    PropertyType,
    makeDerivedClassInfo
} from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { makeZzxTextLangsProperty } from "project-editor/zzx/text-langs";
import { clampVisibleRows } from "project-editor/zzx/roller-rows";

import {
    lvglStates,
    lvglStates_V9_5_0,
    ROLLER_MODES,
    ROLLER_DISPLAY_MODES,
    ROLLER_DIRECTIONS,
    ROLLER_TEXT_DIRS,
    ROLLER_TEXT_POSITIONS,
    ROLLER_SELECTED_BG_MODES
} from "project-editor/zzx/lvgl-constants";

import { ZzxWidget } from "./internal";
import {
    ZzxPropertyType,
    makeLvglExpressionProperty
} from "../expression-property";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

const COMPARE_ROLLER_OPTIONS_FUNCTION = `int compareRollerOptions(lv_roller_t *roller, const char *new_val, const char *cur_val, lv_roller_mode_t mode) {
    (void)(mode);

    uint32_t new_option_count = 1;

    for (int i = 0; ; i++) {
        if (new_val[i] == '\\0') {
            if (cur_val[i] != '\\0' && cur_val[i] != '\\n') {
                return 1;
            }
            break;
        }

        if (new_val[i] != cur_val[i]) {
            return 1;
        }
 
        if (new_val[i] == '\\n') {
            new_option_count++;
        }
    }

#if LVGL_VERSION_MAJOR >= 9
    return lv_roller_get_option_count((const lv_obj_t *)roller) == new_option_count ? 0 : 1;    
#else
    return lv_roller_get_option_cnt((const lv_obj_t *)roller) == new_option_count ? 0 : 1;    
#endif
}

`;

////////////////////////////////////////////////////////////////////////////////

export class ZzxRollerWidget extends ZzxWidget {
    options: string;
    optionsType: ZzxPropertyType;

    selected: number | string;
    selectedType: ZzxPropertyType;

    mode: keyof typeof ROLLER_MODES;

    /** 显示模式：文字 / 图片 / 图片+文字 */
    displayMode: keyof typeof ROLLER_DISPLAY_MODES;

    /** 滚动方向：垂直 / 水平 */
    direction: keyof typeof ROLLER_DIRECTIONS;

    /** 文字绘制方向：横排 / 竖排 */
    textDir: keyof typeof ROLLER_TEXT_DIRS;

    /** 文字相对图片的位置 */
    textPos: keyof typeof ROLLER_TEXT_POSITIONS;

    /** 选中背景：盖住图片 / 只作文字背景 */
    selectedBgMode: keyof typeof ROLLER_SELECTED_BG_MODES;

    /** 弧形排布的角度范围（0.1 度），0 = 直线排布 */
    arc: number;

    /** 圆弧半径（像素） */
    arcRadius: number;

    /** 选中带圆角（像素），0 = 跟样式里的选中带圆角 */
    bandRadius: number;

    /** 可见行数：直线排布时是同时显示几项，弧形排布时是弧上摆几项 */
    visibleRows: number;

    /** 每项未选中的图片（位图资源，成员按选项顺序排） */
    itemImages: string;

    /** 每项选中的图片（位图资源，成员按选项顺序排） */
    itemImagesSelected: string;

    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Input",
        componentPaletteLabel: _("lvgl.widget.roller"),

        properties: [
            makeZzxTextLangsProperty("options"),
            ...makeLvglExpressionProperty(
                "options",
                "array:string",
                "input",
                ["literal", "translated-literal", "expression"],
                {
                    propertyGridGroup: specificGroup
                }
            ),
            ...makeLvglExpressionProperty(
                "selected",
                "integer",
                "assignable",
                ["literal", "expression"],
                {
                    propertyGridGroup: specificGroup
                }
            ),
            {
                name: "mode",
                type: PropertyType.Enum,
                enumItems: Object.keys(ROLLER_MODES).map(id => ({
                    id,
                    label: id
                })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "displayMode",
                type: PropertyType.Enum,
                enumItems: Object.keys(ROLLER_DISPLAY_MODES).map(id => ({
                    id,
                    label: id
                })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "direction",
                type: PropertyType.Enum,
                enumItems: Object.keys(ROLLER_DIRECTIONS).map(id => ({
                    id,
                    label: id
                })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "textDir",
                type: PropertyType.Enum,
                enumItems: Object.keys(ROLLER_TEXT_DIRS).map(id => ({
                    id,
                    label: id
                })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "textPos",
                type: PropertyType.Enum,
                enumItems: (object: any) =>
                    Object.keys(ROLLER_TEXT_POSITIONS)
                        .filter(id => {
                            /* 垂直方向只有上下，水平方向只有左右 */
                            const vertical = object.direction != "HORIZONTAL";
                            return vertical
                                ? id == "TOP" || id == "BOTTOM"
                                : id == "LEFT" || id == "RIGHT";
                        })
                        .map(id => ({
                            id,
                            label: id
                        })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: (widget: ZzxRollerWidget) =>
                    widget.displayMode != "IMAGE_TEXT"
            },
            {
                name: "selectedBgMode",
                type: PropertyType.Enum,
                enumItems: Object.keys(ROLLER_SELECTED_BG_MODES).map(id => ({
                    id,
                    label: id
                })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: (widget: ZzxRollerWidget) =>
                    widget.displayMode == "TEXT"
            },
            {
                name: "arc",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "arcRadius",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: (widget: ZzxRollerWidget) =>
                    !widget.arc
            },
            {
                name: "bandRadius",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "visibleRows",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "itemImages",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "bitmaps",
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: (widget: ZzxRollerWidget) =>
                    widget.displayMode == "TEXT"
            },
            {
                name: "itemImagesSelected",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "bitmaps",
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: (widget: ZzxRollerWidget) =>
                    widget.displayMode == "TEXT"
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 80,
            height: 100,
            clickableFlag: true,
            options: "Option 1\nOption 2\nOption 3",
            optionsType: "literal",
            selected: 0,
            selectedType: "literal",
            mode: "NORMAL",
            displayMode: "TEXT",
            direction: "VERTICAL",
            textDir: "HORIZONTAL",
            textPos: "TOP",
            selectedBgMode: "COVER",
            arc: 0,
            arcRadius: 0,
            bandRadius: 0,
            visibleRows: 3
        },

        beforeLoadHook: (
            object: ZzxRollerWidget,
            jsObject: Partial<ZzxRollerWidget>
        ) => {
            if (jsObject.optionsType == undefined) {
                jsObject.optionsType = "literal";
            }

            if (jsObject.selected == undefined) {
                jsObject.selected = 0;
                jsObject.selectedType = "literal";
            }

            if (jsObject.displayMode == undefined) {
                jsObject.displayMode = "TEXT";
            }
            if (jsObject.direction == undefined) {
                jsObject.direction = "VERTICAL";
            }
            if (jsObject.textDir == undefined) {
                jsObject.textDir = "HORIZONTAL";
            }
            if (jsObject.textPos == undefined) {
                jsObject.textPos = "TOP";
            }
            if (jsObject.selectedBgMode == undefined) {
                jsObject.selectedBgMode = "COVER";
            }
            if (jsObject.arc == undefined) {
                jsObject.arc = 0;
            }
            if (jsObject.arcRadius == undefined) {
                jsObject.arcRadius = 0;
            }
            if (jsObject.bandRadius == undefined) {
                jsObject.bandRadius = 0;
            }
            if (jsObject.visibleRows == undefined) {
                jsObject.visibleRows = 3;
            } else {
                jsObject.visibleRows = clampVisibleRows(jsObject.visibleRows);
            }
        },

        // 可见行数只允许奇数：填了偶数就向下取整
        updateObjectValueHook: (widget: IEezObject, values: any) => {
            if (values.visibleRows === undefined) {
                return;
            }
            values.visibleRows = clampVisibleRows(values.visibleRows);
        },

        icon: (
            <svg
                viewBox="0 0 24 24"
                strokeWidth="2"
                stroke="currentColor"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
                <path d="M11 6h9"></path>
                <path d="M11 12h9"></path>
                <path d="M12 18h8"></path>
                <path d="M4 16a2 2 0 1 1 4 0c0 .591 -.5 1 -1 1.5l-3 2.5h4"></path>
                <path d="M6 10v-6l-2 2"></path>
            </svg>
        ),

        lvgl: {
            parts: ["MAIN", "SELECTED"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLL_CHAIN_HOR|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE",

            oldInitFlags: "PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE",
            oldDefaultFlags:
                "CLICKABLE|PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE"
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            options: observable,
            optionsType: observable,
            selected: observable,
            selectedType: observable,
            mode: observable,
            displayMode: observable,
            direction: observable,
            textDir: observable,
            textPos: observable,
            selectedBgMode: observable,
            arc: observable,
            arcRadius: observable,
            bandRadius: observable,
            visibleRows: observable,
            itemImages: observable,
            itemImagesSelected: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        /* 预览用 ZZX 自绘的 roller：弧形排布 / 竖排文字这些扩展只有它有；
           固件 C 代码还是原生 lv_roller */
        const isZzxRoller = !code.lvglBuild;

        if (isZzxRoller) {
            code.createObject("zzxRollerCreate");

            code.callObjectFunction(
                "zzxRollerSetVisibleRows",
                this.visibleRows ?? 3
            );
            code.callObjectFunction(
                "zzxRollerSetDirection",
                ROLLER_DIRECTIONS[this.direction] ?? 0
            );
            code.callObjectFunction(
                "zzxRollerSetDisplayMode",
                ROLLER_DISPLAY_MODES[this.displayMode] ?? 0
            );
            code.callObjectFunction(
                "zzxRollerSetTextDir",
                ROLLER_TEXT_DIRS[this.textDir] ?? 0
            );
            code.callObjectFunction(
                "zzxRollerSetTextPos",
                ROLLER_TEXT_POSITIONS[this.textPos] ?? 0
            );
            code.callObjectFunction(
                "zzxRollerSetSelectedBgMode",
                ROLLER_SELECTED_BG_MODES[this.selectedBgMode] ?? 0
            );
            code.callObjectFunction("zzxRollerSetArc", this.arc ?? 0);
            code.callObjectFunction(
                "zzxRollerSetArcRadius",
                this.arcRadius ?? 0
            );
            code.callObjectFunction(
                "zzxRollerSetBandRadius",
                this.bandRadius ?? 0
            );
            code.callObjectFunction(
                "zzxRollerSetInfinite",
                this.mode == "INFINITE" ? 1 : 0
            );

            // options
            code.callObjectFunction(
                "zzxRollerSetOptions",
                code.stringProperty(this.optionsType, this.options)
            );
        } else {
            code.createObject(`lv_roller_create`);

            // options
            code.callObjectFunction(
                "lv_roller_set_options",
                code.stringProperty(this.optionsType, this.options),
                code.constant(`LV_ROLLER_MODE_${this.mode}`)
            );
        }

        if (this.optionsType == "expression") {
            code.addToTick("options", () => {
                const new_val = code.evalStringArrayPropertyAndJoin(
                    "const char *",
                    "new_val",
                    this.options,
                    "Failed to evaluate Options in Roller widget"
                );

                const cur_val = code.callObjectFunctionWithAssignment(
                    "const char *",
                    "cur_val",
                    isZzxRoller ? "zzxRollerGetOptions" : "lv_roller_get_options"
                );

                if (code.lvglBuild) {
                    const build = code.lvglBuild;

                    if (!code.hasFlowSupport) {
                        build.addFunction("compareRollerOptions", () => {
                            build.text(COMPARE_ROLLER_OPTIONS_FUNCTION);
                        });
                    }

                    build.blockStart(
                        `if (compareRollerOptions((lv_roller_t *)${code.objectAccessor}, new_val, cur_val, LV_ROLLER_MODE_${this.mode}) != 0) {`
                    );

                    code.tickChangeStart();
                    code.callObjectFunction(
                        "lv_roller_set_options",
                        new_val,
                        code.constant(`LV_ROLLER_MODE_${this.mode}`)
                    );
                    code.tickChangeEnd();

                    build.blockEnd(`}`);
                } else if (isZzxRoller) {
                    code.tickChangeStart();
                    code.callObjectFunction(
                        "zzxRollerSetOptionsIfChanged",
                        new_val
                    );
                    code.tickChangeEnd();
                } else {
                    if (
                        code.callObjectFunction(
                            "compareRollerOptions",
                            new_val,
                            cur_val,
                            code.constant(`LV_ROLLER_MODE_${this.mode}`)
                        )
                    ) {
                        code.tickChangeStart();
                        code.callObjectFunction(
                            "lv_roller_set_options",
                            new_val,
                            code.constant(`LV_ROLLER_MODE_${this.mode}`)
                        );
                        code.tickChangeEnd();
                    }
                }
            });
        }

        // selected
        if (this.selectedType == "literal") {
            if (this.selected != 0) {
                code.callObjectFunction(
                    isZzxRoller
                        ? "zzxRollerSetSelected"
                        : "lv_roller_set_selected",
                    this.selected,
                    code.constant("LV_ANIM_OFF")
                );
            }
        } else {
            code.addToTick("selected", () => {
                if (code.lvglBuild) {
                    code.blockStart(
                        `if (!(lv_obj_get_state(${code.objectAccessor}) & LV_STATE_EDITED)) {`
                    );
                } else {
                    if (
                        code.callObjectFunction("lv_obj_get_state") &
                        (code.isLVGLVersion(["9.5.0"]) ? lvglStates_V9_5_0.EDITED : lvglStates.EDITED)
                    ) {
                        return;
                    }
                }

                const new_val = code.evalIntegerProperty(
                    "int32_t",
                    "new_val",
                    this.selected as string,
                    "Failed to evaluate Selected in Roller widget"
                );

                const cur_val = code.callObjectFunctionWithAssignment(
                    "int32_t",
                    "cur_val",
                    isZzxRoller
                        ? "zzxRollerGetSelected"
                        : "lv_roller_get_selected"
                );

                code.ifNotEqual(new_val, cur_val, () => {
                    code.tickChangeStart();

                    code.callObjectFunction(
                        isZzxRoller
                            ? "zzxRollerSetSelected"
                            : "lv_roller_set_selected",
                        new_val,
                        code.constant("LV_ANIM_OFF")
                    );

                    code.tickChangeEnd();
                });

                if (code.lvglBuild) {
                    code.blockEnd("}");
                }
            });

            code.addEventHandler(
                "VALUE_CHANGED",
                (event, tick_value_change_obj) => {
                    const ta = code.callFreeFunctionWithAssignment(
                        "lv_obj_t *",
                        "ta",
                        code.lv_event_get_target,
                        event
                    );

                    code.ifNotEqual(tick_value_change_obj, ta, () => {
                        const value = code.callFreeFunctionWithAssignment(
                            "int32_t",
                            "value",
                            isZzxRoller
                                ? "zzxRollerGetSelected"
                                : "lv_roller_get_selected",
                            ta
                        );

                        code.assignIntegerProperty(
                            "selected",
                            this.selected as string,
                            value,
                            "Failed to assign Selected in Roller widget"
                        );
                    });
                }
            );
        }
    }
}
