import { makeObservable, observable } from "mobx";
import { _ } from "eez-studio-shared/i18n";

import {
    IEezObject,
    makeDerivedClassInfo,
    PropertyType
} from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";
import { QR_CODE_ICON } from "project-editor/ui-components/icons";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zzxOwnPropertyDefaultFn } from "project-editor/zzx/widget-style-defaults";
import { makeZzxTextLangsProperty } from "project-editor/zzx/text-langs";

////////////////////////////////////////////////////////////////////////////////

export class ZzxQRCodeWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.qrcode", "QR Code"),

        properties: [
            makeZzxTextLangsProperty("text"),
            {
                name: "text",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "darkColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn("ZzxQRCodeWidget", "darkColor")
            },
            {
                name: "lightColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn(
                    "ZzxQRCodeWidget",
                    "lightColor"
                )
            },
            {
                name: "ecc",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "version",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "scale",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "zone",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 160,
            height: 160,
            clickableFlag: true,
            text: "https://envox.eu/",
            ecc: 1,
            version: 3,
            scale: 0,
            zone: 1
        },

        // 老工程：尺寸归一成正方形
        beforeLoadHook: (widget: IEezObject, jsWidget: any) => {
            const size = Math.min(jsWidget.width ?? 160, jsWidget.height ?? 160);
            jsWidget.width = size;
            jsWidget.height = size;
        },

        // 宽高联动：改一个另一个跟着变
        updateObjectValueHook: (widget: IEezObject, values: any) => {
            if (values.width === undefined && values.height === undefined) {
                return;
            }
            if (values.width !== undefined && values.height !== undefined) {
                const size = Math.min(values.width, values.height);
                values.width = size;
                values.height = size;
            } else if (values.width !== undefined) {
                values.height = values.width;
            } else {
                values.width = values.height;
            }
        },

        icon: QR_CODE_ICON,

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICK_FOCUSABLE|SCROLLABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_CHAIN|SCROLL_WITH_ARROW|SNAPPABLE|PRESS_LOCK|GESTURE_BUBBLE|ADV_HITTEST"
        }
    });

    text: string;
    darkColor: string;
    lightColor: string;
    ecc: number;
    version: number;
    scale: number;
    zone: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            text: observable,
            darkColor: observable,
            lightColor: observable,
            ecc: observable,
            version: observable,
            scale: observable,
            zone: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        const size = Math.min(this.width, this.height);
        const text = this.text;

        if (code.isV9) {
            code.createObject("lv_qrcode_create");
            code.callObjectFunction("lv_qrcode_set_size", size);

            code.buildColor(
                this,
                this.darkColor,
                () => code.objectAccessor,
                darkColor => {
                    code.callObjectFunction(
                        "lv_qrcode_set_dark_color",
                        code.color(darkColor)
                    );
                },
                (darkColor, obj) => {
                    if (code.lvglBuild && code.screensLifetimeSupport) {
                        const build = code.lvglBuild;
                        build.line(
                            `if (${obj}) lv_qrcode_set_dark_color(${obj}, ${code.color(
                                darkColor
                            )});`
                        );
                    } else {
                        code.callFreeFunction(
                            "lv_qrcode_set_dark_color",
                            obj,
                            code.color(darkColor)
                        );
                        code.callFreeFunction(
                            "lv_qrcode_update",
                            obj,
                            code.stringLiteral(text),
                            text.length
                        );
                    }
                }
            );

            code.buildColor(
                this,
                this.lightColor,
                () => code.objectAccessor,
                lightColor => {
                    code.callObjectFunction(
                        "lv_qrcode_set_light_color",
                        code.color(lightColor)
                    );
                },
                (lightColor, obj) => {
                    if (code.lvglBuild && code.screensLifetimeSupport) {
                        const build = code.lvglBuild;
                        build.line(
                            `if (${obj}) lv_qrcode_set_light_color(${obj}, ${code.color(
                                lightColor
                            )});`
                        );
                    } else {
                        code.callFreeFunction(
                            "lv_qrcode_set_light_color",
                            obj,
                            code.color(lightColor)
                        );
                        code.callFreeFunction(
                            "lv_qrcode_update",
                            obj,
                            code.stringLiteral(text),
                            text.length
                        );
                    }
                }
            );
        } else {
            code.buildColor2(
                this,
                this.darkColor,
                this.lightColor,
                () => undefined,
                (darkColor, lightColor) => {
                    code.createObject(
                        "lv_qrcode_create",
                        size,
                        code.color(darkColor),
                        code.color(lightColor)
                    );
                },
                () => {
                    // do nothing since QR code widget in version LVGL 8.x doesn't have
                    // lv_qrcode_set_dark_color and lv_qrcode_set_light_color functions
                }
            );
        }

        code.callObjectFunction(
            "lv_qrcode_update",
            code.stringLiteral(text),
            text.length
        );
    }
}
