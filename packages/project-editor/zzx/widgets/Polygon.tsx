import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { filterFloat } from "eez-studio-shared/validation-filters";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxPolygonWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.polygon", "Polygon"),

        properties: [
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
            width: 120,
            height: 100,
            clickableFlag: true,
            points: "10,10 90,10 50,80",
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
