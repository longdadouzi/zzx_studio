import React from "react";
import { makeObservable, observable } from "mobx";

import {
    ClassInfo,
    EezObject,
    IMessage,
    makeDerivedClassInfo,
    PropertyType
} from "project-editor/core/object";

import { IFieldProperties, IWasmFlowRuntime } from "eez-studio-types";

import { findBitmap, ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { ProjectEditor } from "project-editor/project-editor-interface";
import {
    createObject,
    propertyNotFoundMessage,
    propertyNotSetMessage
} from "project-editor/store";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";
import { fitOverrideSize } from "project-editor/zzx/canvas-render/fit-mode";
import { showGenericDialog } from "eez-studio-ui/generic-dialog";
import { Bitmap } from "project-editor/features/bitmap/bitmap";
import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////

class ZzxAnimationImage extends EezObject {
    image: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "image",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "bitmaps"
            }
        ],

        listLabel: (animationImage: ZzxAnimationImage, collapsed: boolean) =>
            collapsed
                ? animationImage.image
                    ? animationImage.image
                    : "Image not set"
                : "",

        defaultValue: {},

        check: (animationImage: ZzxAnimationImage, messages: IMessage[]) => {
            if (animationImage.image) {
                const bitmap = findBitmap(
                    ProjectEditor.getProject(animationImage),
                    animationImage.image
                );

                if (!bitmap) {
                    messages.push(
                        propertyNotFoundMessage(animationImage, "image")
                    );
                }
            } else {
                messages.push(propertyNotSetMessage(animationImage, "image"));
            }
        },

        newItem: async (parentObject: ZzxAnimationImage[]) => {
            const project = ProjectEditor.getProject(parentObject);

            const bitmaps: Bitmap[] =
                project._store.lvglIdentifiers.bitmaps.filter(
                    bitmap =>
                        !parentObject.find(
                            lvglAnimationImage =>
                                lvglAnimationImage.image == bitmap.name
                        )
                );

            if (bitmaps.length == 0) {
                return createObject<ZzxAnimationImage>(
                    project._store,
                    {},
                    ZzxAnimationImage
                );
            }

            const fields: IFieldProperties[] = [];

            fields.push({
                name: "image",
                type: "enum",
                enumItems: bitmaps.map(bitmap => ({
                    id: bitmap.name,
                    label: bitmap.name
                }))
            });

            if (parentObject.length == 0) {
                fields.push({
                    name: "numImages",
                    displayName: _("lvgl.widget.numImages", "No. of images"),
                    type: "integer"
                });
            }

            const result = await showGenericDialog({
                dialogDefinition: {
                    fields
                },
                values: {
                    image: bitmaps.length > 0 ? bitmaps[0].name : undefined,
                    numImages: 1
                },
                dialogContext: project
            });

            const objects = [];

            const numImages = result.values.numImages ?? 1;

            let bitmapIndex = bitmaps.findIndex(
                bitmap => bitmap.name == result.values.image
            );

            for (let i = 0; i < numImages; i++, bitmapIndex++) {
                objects.push(
                    createObject<ZzxAnimationImage>(
                        project._store,
                        {
                            image:
                                bitmapIndex >= 0 && bitmapIndex < bitmaps.length
                                    ? bitmaps[bitmapIndex].name
                                    : undefined
                        },
                        ZzxAnimationImage
                    )
                );
            }

            if (objects.length > 1) {
                project._store.addObjects(parentObject, objects);
                return undefined;
            }

            return objects[0];
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            image: observable
        });
    }
}

////////////////////////////////////////////////////////////////////////////////

export class ZzxAnimationImageWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("lvgl.widget.animationimage"),

        properties: [
            {
                name: "images",
                type: PropertyType.Array,
                typeClass: ZzxAnimationImage,
                propertyGridGroup: specificGroup,
                partOfNavigation: false,
                enumerable: false,
                defaultValue: []
            },
            {
                name: "duration",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: () => true
            },
            {
                name: "interval",
                displayName: "Frame interval (ms)",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "repeatInfinite",
                type: PropertyType.Boolean,
                propertyGridGroup: specificGroup,
                checkboxStyleSwitch: true
            },
            {
                name: "repeat",
                displayName: _("lvgl.widget.repeatCount", "Repeat count"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: (widget: ZzxAnimationImageWidget) =>
                    widget.repeatInfinite
            },
            {
                name: "fitMode",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "AUTO",
                        label: "自适应"
                    },
                    {
                        id: "TILE",
                        label: "平铺"
                    },
                    {
                        id: "FILL",
                        label: "拉伸铺满"
                    },
                    {
                        id: "CROP",
                        label: "裁剪"
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 180,
            height: 100,
            duration: 1000,
            interval: 100,
            fitMode: "AUTO",
            repeatInfinite: true,
            repeat: 1
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M22 11H12a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V12a1 1 0 0 0-1-1m-1 10h-8v-8h8ZM2 13a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h10a1 1 0 0 1 0 2H3v9a1 1 0 0 1-1 1m15-7a1 1 0 0 1 0 2H8v9a1 1 0 0 1-2 0V7a1 1 0 0 1 1-1Z"
                    fill="currentcolor"
                />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "ADV_HITTEST|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    images: ZzxAnimationImage[];
    duration: number;
    interval: number;
    fitMode: string;
    repeatInfinite: boolean;
    repeat: number;

    _bitmapPtrBuffer: number;
    _bitmapPtrBufferWasm: IWasmFlowRuntime;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            images: observable,
            duration: observable,
            interval: observable,
            fitMode: observable,
            repeatInfinite: observable,
            repeat: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_animimg_create");

        const project = ProjectEditor.getProject(this);

        const bitmaps: Bitmap[] = [];
        for (const animationImage of this.images) {
            const bitmap = findBitmap(project, animationImage.image);
            if (!bitmap) {
                continue;
            }
            if (bitmap.images && bitmap.images.length > 0) {
                bitmaps.push(...bitmap.images);
            } else {
                bitmaps.push(bitmap);
            }
        }

        const images = bitmaps
            .map(bitmap => code.imageObject(bitmap))
            .filter(image => image);

        if (images.length > 0) {
            if (!code.lvglBuild) {
                // 控件框尺寸：自适应模式 = 图片原始尺寸
                const override = fitOverrideSize(this);
                if (override.w != undefined || override.h != undefined) {
                    const rect = this.getLvglCreateRect();
                    code.callObjectFunction(
                        "lv_obj_set_size",
                        override.w != undefined ? override.w : rect.width,
                        override.h != undefined ? override.h : rect.height
                    );
                }
            }

            let imagesArg;
            if (code.lvglBuild) {
                const build = code.lvglBuild;

                build.blockStart(
                    `static const ${
                        build.isV9 ? "lv_image_dsc_t" : "lv_img_dsc_t"
                    } *images[${images.length}] = {`
                );
                images.forEach(image => {
                    build.line(`${image},`);
                });
                build.blockEnd("};");

                imagesArg = "(const void **)images";
            } else {
                const runtime = code.pageRuntime!;

                const bitmapPtrArray = new Uint32Array(images.length);
                for (let i = 0; i < images.length; i++) {
                    bitmapPtrArray[i] = images[i];
                }

                const bitmapPtrBuffer = runtime.wasm._malloc(
                    bitmapPtrArray.length * bitmapPtrArray.BYTES_PER_ELEMENT
                );

                runtime.wasm.HEAPU32.set(bitmapPtrArray, bitmapPtrBuffer >> 2);

                imagesArg = bitmapPtrBuffer;
            }

            code.callObjectFunction(
                "lv_animimg_set_src",
                imagesArg,
                images.length
            );

            if (code.pageRuntime) {
                const runtime = code.pageRuntime!;

                if (
                    this._bitmapPtrBuffer &&
                    this._bitmapPtrBufferWasm == runtime.wasm
                ) {
                    runtime.wasm._free(this._bitmapPtrBuffer);
                }
                this._bitmapPtrBuffer = imagesArg as number;
                this._bitmapPtrBufferWasm = runtime.wasm;
            }

            const interval =
                this.interval != undefined && this.interval > 0
                    ? this.interval
                    : Math.max(
                          1,
                          Math.round((this.duration || 1000) / images.length)
                      );

            code.callObjectFunction(
                "lv_animimg_set_duration",
                interval * images.length
            );

            code.callObjectFunction(
                "lv_animimg_set_repeat_count",
                this.repeatInfinite
                    ? code.constant("LV_ANIM_REPEAT_INFINITE")
                    : this.repeat
            );

            code.callObjectFunction("lv_animimg_start");
        }
    }
}
