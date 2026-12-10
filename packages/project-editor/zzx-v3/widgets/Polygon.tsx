import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import {
    makeDerivedClassInfo,
    PropertyType,
    IEezObject
} from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxV3Widget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { makeZzxTextLangsProperty } from "project-editor/zzx/text-langs";
import { filterFloat } from "eez-studio-shared/validation-filters";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";
import type { IResizeHandler } from "project-editor/flow/flow-interfaces";
import type { AutoSize } from "project-editor/flow/component";

// 顶点包围盒 —— 控件几何按顶点自适应

interface PolygonBox {
    minX: number;
    minY: number;
    width: number;
    height: number;
    points: string;
}

function formatCoord(value: number): string {
    const rounded = Math.round(value * 100) / 100;
    return `${rounded}`;
}

/** "10,10 90,10 50,80" → [10,10,90,10,50,80]；点数不对或含非法数字时返回 null */
function parsePolygonPoints(points: string): number[] | null {
    if (!points) {
        return null;
    }

    const values = points
        .trim()
        .split(/\s+|,/)
        .map((value: string) => filterFloat(value));

    if (
        values.length < 6 ||
        values.length % 2 != 0 ||
        values.some((v: number) => isNaN(v))
    ) {
        return null;
    }

    return values;
}

/** 顶点包围盒；点集同时转成「以包围盒左上角为原点」的写法 */
function polygonBox(points: string): PolygonBox | null {
    const values = parsePolygonPoints(points);
    if (!values) {
        return null;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < values.length; i += 2) {
        minX = Math.min(minX, values[i]);
        maxX = Math.max(maxX, values[i]);
        minY = Math.min(minY, values[i + 1]);
        maxY = Math.max(maxY, values[i + 1]);
    }

    const rebased: string[] = [];
    for (let i = 0; i < values.length; i += 2) {
        rebased.push(
            `${formatCoord(values[i] - minX)},${formatCoord(
                values[i + 1] - minY
            )}`
        );
    }

    return {
        minX,
        minY,
        width: maxX - minX,
        height: maxY - minY,
        points: rebased.join(" ")
    };
}

interface PolygonGeometry {
    left?: number;
    top?: number;
    width?: number;
    height?: number;
    points?: string;
}

// 原点挪到包围盒左上角、尺寸取包围盒 —— 选中框正好贴着图形
// 点集同时转成以包围盒左上角为原点，图形在画布上的位置不变
function applyPolygonGeometry(
    target: PolygonGeometry,
    currentLeft: number,
    currentTop: number,
    points: string
) {
    const box = polygonBox(points);
    if (!box) {
        return;
    }

    target.left = currentLeft + box.minX;
    target.top = currentTop + box.minY;
    target.width = box.width;
    target.height = box.height;
    target.points = box.points;
}

////////////////////////////////////////////////////////////////////////////////

export class ZzxV3PolygonWidget extends ZzxV3Widget {
    static classInfo = makeDerivedClassInfo(ZzxV3Widget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX_V3,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.polygon", "Polygon"),

        properties: [
            makeZzxTextLangsProperty("text"),
            {
                name: "points",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "text",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 80,
            height: 70,
            clickableFlag: true,
            points: "0,0 80,0 40,70",
            text: ""
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path d="M12 3 21.5 20h-19z" fill="currentcolor" />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        },

        // 读进来的老工程：几何按顶点包围盒归位
        beforeLoadHook: (widget: IEezObject, jsWidget: any) => {
            applyPolygonGeometry(
                jsWidget,
                jsWidget.left ?? 0,
                jsWidget.top ?? 0,
                jsWidget.points ?? ""
            );
        },

        // 点集改了：控件几何跟着顶点走
        updateObjectValueHook: (widget: IEezObject, values: any) => {
            if (
                values.points === undefined &&
                values.width === undefined &&
                values.height === undefined
            ) {
                return;
            }

            const polygon = widget as ZzxV3PolygonWidget;

            applyPolygonGeometry(
                values,
                values.left ?? polygon.left ?? 0,
                values.top ?? polygon.top ?? 0,
                values.points ?? polygon.points ?? ""
            );
        }
    });

    points: string;
    text: string;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            points: observable,
            text: observable
        });
    }

    get pointsStrArr() {
        return this.points.trim().split(/\s+|,/);
    }

    /** 尺寸跟着顶点走，属性面板里不让手动改 */
    override getResizeHandlers(): IResizeHandler[] | undefined | false {
        return [];
    }

    /** 尺寸由顶点决定，不让画布实测值回写模型 */
    override get autoSize(): AutoSize {
        return "none";
    }

    /** 选中框取模型尺寸，就是顶点包围盒 */
    override get componentWidth() {
        return this.width ?? 0;
    }

    override get componentHeight() {
        return this.height ?? 0;
    }

    override toLVGLCode(code: ZzxCode) {
        // 多边形画成轮廓线，没有填充
        code.createObject("lv_line_create");

        if (!this.points) {
            return;
        }

        const values = this.pointsStrArr.map(valueStr => filterFloat(valueStr));

        if (
            values.length % 2 != 0 ||
            values.findIndex(value => isNaN(value)) != -1
        ) {
            return;
        }

        const numPoints = values.length / 2;

        if (code.lvglBuild) {
            const build = code.lvglBuild;

            build.blockStart(
                `static ${
                    build.isV9 ? "lv_point_precise_t" : "lv_point_t"
                } polygon_points[] = {`
            );

            for (let i = 0; i < numPoints; i++) {
                if (build.isV9) {
                    build.line(
                        `{ ${values[2 * i]}, ${values[2 * i + 1]} }${
                            i == numPoints - 1 ? "" : ","
                        }`
                    );
                } else {
                    build.line(
                        `{ ${Math.floor(values[2 * i])}, ${Math.floor(
                            values[2 * i + 1]
                        )} }${i == numPoints - 1 ? "" : ","}`
                    );
                }
            }

            build.blockEnd(`};`);

            code.callObjectFunction(
                "lv_line_set_points",
                "polygon_points",
                numPoints
            );
        } else {
            const runtime = code.pageRuntime;
            if (!runtime) {
                return;
            }

            const valuesArray = new Float32Array(values);
            const valuesBuffer = runtime.wasm._malloc(
                valuesArray.length * valuesArray.BYTES_PER_ELEMENT
            );

            runtime.wasm.HEAPF32.set(valuesArray, valuesBuffer >> 2);

            code.callObjectFunction(
                "lvglLineSetPoints",
                valuesBuffer,
                numPoints
            );

            runtime.wasm._free(valuesBuffer);
        }
    }
}
