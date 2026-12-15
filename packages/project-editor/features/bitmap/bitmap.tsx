import fs from "fs";
import path from "path";
import React from "react";
import {
    computed,
    observable,
    action,
    makeObservable,
    runInAction,
    autorun
    //,autorun
} from "mobx";
import { _ } from "eez-studio-shared/i18n";
import { observer } from "mobx-react";
import { dialog, getCurrentWindow } from "@electron/remote";

import * as notification from "eez-studio-ui/notification";
import { Button } from "eez-studio-ui/button";

import {
    ClassInfo,
    IEezObject,
    EezObject,
    registerClass,
    PropertyType,
    MessageType,
    PropertyProps,
    IMessage
} from "project-editor/core/object";
import { validators } from "eez-studio-shared/validation";
import { fileExistsSync } from "eez-studio-shared/util-electron";

import {
    createObject,
    getChildOfObject,
    getProjectStore,
    getUniquePropertyValue,
    Message,
    ProjectStore,
    propertyNotSetMessage
} from "project-editor/store";

import { getThemedColor } from "project-editor/features/style/theme";

import { showGenericDialog } from "project-editor/core/util";

import {
    AbsoluteFolderInput,
    MultipleAbsoluteFileInput
} from "project-editor/ui-components/FileInput";
import { findStyle } from "project-editor/project/project";
import type { Project } from "project-editor/project/project";

import { ProjectEditor } from "project-editor/project-editor-interface";
import { generalGroup } from "project-editor/ui-components/PropertyGrid/groups";
import {
    isDashboardProject,
    isEezGuiLiteProject,
    isLVGLProject,
    isNotLVGLProject,
    isZZXV1Project
} from "project-editor/project/project-type-traits";
import { IFieldProperties } from "eez-studio-types";
import type { ProjectEditorFeature } from "project-editor/store/features";
import { getLvglBitmapColorFormats } from "project-editor/lvgl/lvgl-versions";
import {
    CF_RGB565A8,
    CF_TRUE_COLOR,
    CF_TRUE_COLOR_ALPHA
} from "project-editor/lvgl/lvgl-constants";
import {
    DEFAULT_SGL_COLOR_FORMAT,
    DEFAULT_SGL_COMPRESSION,
    isSglColorFormat,
    isSglCompression,
    isSglCompressionSupported,
    isSglRgb565ColorFormat,
    SGL_COLOR_FORMATS,
    SGL_COMPRESSIONS,
    SGL_QOI_COLOR_FORMAT
} from "project-editor/zzx/sgl-image";
import type {
    SglColorFormat,
    SglCompression
} from "project-editor/zzx/sgl-image";

////////////////////////////////////////////////////////////////////////////////

// The SGL color formats don't have a direct LVGL counterpart for all the
// formats. Map the SGL color format to the LVGL compatible color format
// (CF id) used by the internal bitmap pipeline (simulator and code generation)
function getLvglColorFormatForSglColorFormat(colorFormat: SglColorFormat) {
    switch (colorFormat) {
        case "RGB565":
        case "ARGB8565":
            // RGB565 with an 8 bit alpha channel
            return CF_RGB565A8;
        case "RGB888":
            return CF_TRUE_COLOR;
        default:
            // ARGB8888, ARGB4444, ARGB2222 and RGB332 are stored as ARGB8888
            return CF_TRUE_COLOR_ALPHA;
    }
}

// Legacy (pre SGL) zZX bitmaps were using the "bpp" property with the
// non LVGL values: 16 (RGB565) or 32 (ARGB8888)
function getSglColorFormatForLegacyBpp(bpp: number | undefined) {
    switch (bpp) {
        case 32:
            return "ARGB8888" as SglColorFormat;
        case 24:
            return "RGB888" as SglColorFormat;
        case 16:
            return "RGB565" as SglColorFormat;
        default:
            return DEFAULT_SGL_COLOR_FORMAT;
    }
}

// zZX (SGL) image options stored in the project file for every bitmap
export interface SglImageOptions {
    colorFormat: SglColorFormat;
    compression: SglCompression;
    rgb565Swap: boolean;
}

////////////////////////////////////////////////////////////////////////////////

const ExportBitmapFilePropertyGridUI = observer(
    class ExportBitmapFilePropertyGridUI extends React.Component<PropertyProps> {
        export = async () => {
            const bitmap = this.props.objects[0] as Bitmap;

            // for example: data:image/png;base64,
            const i = bitmap.image.indexOf("/");
            const j = bitmap.image.indexOf(";");
            const k = bitmap.image.indexOf(",");

            const ext = bitmap.image.substring(i + 1, j);

            const result = await dialog.showSaveDialog(getCurrentWindow(), {
                filters: [{ name: "All Files", extensions: ["*"] }],
                defaultPath: bitmap.name + "." + ext
            });
            let filePath = result.filePath;

            if (filePath) {
                const bin = Buffer.from(
                    bitmap.image.substring(k + 1),
                    "base64"
                );
                try {
                    await fs.promises.writeFile(filePath, bin);
                    notification.info(`Bitmap file exported.`);
                } catch (error) {
                    notification.error(error.toString());
                }
            }
        };

        render() {
            if (this.props.objects.length > 1) {
                return null;
            }
            return (
                <div style={{ marginTop: 10 }}>
                    <Button color="primary" size="small" onClick={this.export}>
                        Export Bitmap File
                    </Button>
                </div>
            );
        }
    }
);

////////////////////////////////////////////////////////////////////////////////

// 文件夹位图：images[] 里有成员才算
function isFolderBitmap(bitmap: Bitmap) {
    return !!bitmap.images && bitmap.images.length > 0;
}

export class Bitmap extends EezObject {
    id: number | undefined;
    name: string;
    description?: string;
    image: string;
    bpp: number;
    alwaysBuild: boolean;
    style?: string;
    lvglBinaryOutputFormat: number;
    lvglDither: boolean;

    // zZX (SGL) image options
    colorFormat?: SglColorFormat;
    compression?: SglCompression;
    rgb565Swap?: boolean;

    // 文件夹位图的成员
    images?: Bitmap[];

    constructor() {
        super();

        makeObservable<Bitmap, "_imageElement">(this, {
            backgroundColor: computed,
            _imageElement: observable,
            imageElement: computed({ keepAlive: true }),
            bitmapData: computed({ keepAlive: true })
        });
    }

    override makeEditable() {
        super.makeEditable();

        makeObservable<Bitmap>(this, {
            id: observable,
            name: observable,
            description: observable,
            image: observable,
            bpp: observable,
            alwaysBuild: observable,
            style: observable,
            lvglBinaryOutputFormat: observable,
            lvglDither: observable,
            colorFormat: observable,
            compression: observable,
            rgb565Swap: observable,
            images: observable
        });
    }

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "id",
                type: PropertyType.Number,
                isOptional: true,
                unique: true,
                propertyGridGroup: generalGroup,
                disabled: (bitmap: Bitmap) =>
                    isLVGLProject(bitmap) || isDashboardProject(bitmap) || isEezGuiLiteProject(bitmap)
            },
            {
                name: "name",
                type: PropertyType.String,
                unique: true
            },
            {
                name: "description",
                type: PropertyType.MultilineText
            },
            {
                name: "image",
                type: PropertyType.Image,
                skipSearch: true,
                disableBitmapPreview: true,
                hideInPropertyGrid: (bitmap: Bitmap) =>
                    isFolderBitmap(bitmap),
                embeddedImage: (bitmap: Bitmap) => {
                    const project = ProjectEditor.getProject(bitmap);
                    return project.settings.general.embedBitmaps;
                }
            },
            {
                name: "bpp",
                displayName: (bitmap: Bitmap) =>
                    isLVGLProject(bitmap) ? "Color format" : "Bits per pixel",
                type: PropertyType.Enum,
                enumItems: (bitmap: Bitmap) =>
                    isLVGLProject(bitmap)
                        ? getLvglBitmapColorFormats(bitmap)
                        : [{ id: 16 }, { id: 32 }],
                defaultValue: 16,
                disabled: isDashboardProject,
                // zZX projects expose the SGL color format instead (see below)
                hideInPropertyGrid: (bitmap: Bitmap) => isZZXV1Project(bitmap)
            },
            {
                name: "colorFormat",
                displayName: "Color format",
                type: PropertyType.Enum,
                enumItems: SGL_COLOR_FORMATS,
                hideInPropertyGrid: (bitmap: Bitmap) => !isZZXV1Project(bitmap),
                disabled: isDashboardProject
            },
            {
                name: "compression",
                displayName: "Compression",
                type: PropertyType.Enum,
                enumItems: SGL_COMPRESSIONS,
                hideInPropertyGrid: (bitmap: Bitmap) => !isZZXV1Project(bitmap),
                disabled: isDashboardProject
            },
            {
                name: "rgb565Swap",
                displayName: "RGB565 swap",
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                hideInPropertyGrid: (bitmap: Bitmap) => !isZZXV1Project(bitmap),
                disabled: (bitmap: Bitmap) =>
                    isDashboardProject(bitmap) ||
                    !isSglRgb565ColorFormat(
                        bitmap.colorFormat ?? DEFAULT_SGL_COLOR_FORMAT
                    )
            },
            {
                name: "lvglBinaryOutputFormat",
                displayName: (bitmap: Bitmap) => "Binary output format",
                type: PropertyType.Enum,
                enumItems: [
                    { id: 0, label: "RGB332" },
                    { id: 1, label: "RGB565" },
                    { id: 2, label: "RGB565 Swap" },
                    { id: 3, label: "RGB888" }
                ],
                defaultValue: 3,
                // zZX projects use the SGL image options instead
                hideInPropertyGrid: (bitmap: Bitmap) => isZZXV1Project(bitmap),
                disabled: (bitmap: Bitmap) => {
                    if (isNotLVGLProject(bitmap)) {
                        return true;
                    }

                    const project = ProjectEditor.getProject(bitmap);

                    if (project.settings.general.lvglVersion.startsWith("9.")) {
                        return true;
                    }

                    return project.settings.build.imageExportMode != "binary";
                }
            },
            {
                name: "lvglDither",
                displayName: (bitmap: Bitmap) => "Dither image",
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                // zZX projects use the SGL image options instead
                hideInPropertyGrid: (bitmap: Bitmap) => isZZXV1Project(bitmap),
                disabled: (bitmap: Bitmap) => {
                    if (isNotLVGLProject(bitmap)) {
                        return true;
                    }

                    const project = ProjectEditor.getProject(bitmap);

                    if (project.settings.general.lvglVersion.startsWith("9.")) {
                        return true;
                    }

                    return false;
                }
            },
            {
                name: "style",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "allStyles",
                disabled: (bitmap: Bitmap) =>
                    isLVGLProject(bitmap) ||
                    isDashboardProject(bitmap) ||
                    bitmap.bpp == 32
            },
            {
                name: "alwaysBuild",
                displayName: "Always add to the generated code",
                type: PropertyType.Boolean,
                disabled: object =>
                    isLVGLProject(object) || isDashboardProject(object)
            },
            {
                name: "customUI",
                type: PropertyType.Any,
                computed: true,
                propertyGridRowComponent: ExportBitmapFilePropertyGridUI,
                skipSearch: true,
                hideInPropertyGrid: (bitmap: Bitmap) =>
                    bitmap.image &&
                    typeof bitmap.image == "string" &&
                    bitmap.image.startsWith("data:image/")
                        ? false
                        : true
            }
        ],
        propertiesPanelLabel: (bitmap: Bitmap) => {
            return `Bitmap: ${bitmap.name}`;
        },
        check: (bitmap: Bitmap, messages: IMessage[]) => {
            const projectStore = getProjectStore(bitmap);

            if (bitmap.image) {
                if (!bitmap.image.startsWith("data:image/")) {
                    const absoluteFilePath = ProjectEditor.getProjectStore(bitmap).getAbsoluteFilePath(bitmap.image);
                    if (!fileExistsSync(absoluteFilePath)) {
                        messages.push(
                            new Message(
                                MessageType.ERROR,
                                `Bitmap image file '${absoluteFilePath}' not found`,
                                getChildOfObject(bitmap, "image")
                            )
                        );
                    }
                }
            } else {
                messages.push(propertyNotSetMessage(bitmap, "image"));
            }

            ProjectEditor.checkAssetId(
                projectStore,
                "bitmaps",
                bitmap,
                messages
            );
        },
        newItem: async (parent: IEezObject) => {
            const projectStore = getProjectStore(parent);

            // zZX projects reuse the LVGL bitmap pipeline, but with the SGL
            // color formats and compression options
            const isZZX = projectStore.projectTypeTraits.isZZXV1;
            const isLVGL =
                projectStore.projectTypeTraits.isLVGL || isZZX;

            // GIF 不开放：运行时要把整块 GIF 读进 RAM
            const gifAllowed = !isZZX;

            // used to update a field value from the dialog (used to keep the
            // SGL color format and the compression in sync)
            let setDialogValue:
                | ((fieldProperties: any, value: any) => void)
                | undefined;

            const result = await showGenericDialog(projectStore, {
                dialogDefinition: {
                    title: "New Bitmap",
                    fields: [
                        {
                            name: "name",
                            type: "string",
                            validators: [
                                validators.required,
                                validators.invalidCharacters("."),
                                validators.unique({}, parent)
                            ],
                            visible: (values: any) => {
                                return !(
                                    values.imageFilePaths &&
                                    values.imageFilePaths.length > 1
                                );
                            }
                        },
                        {
                            name: "imageFilePaths",
                            displayName: "Image",
                            type: MultipleAbsoluteFileInput,
                            visible: (values: any) => !values.folderPath,
                            validators: [validators.required],
                            options: {
                                filters: [
                                    {
                                        name: "Image files",
                                        extensions: gifAllowed
                                            ? ["png", "jpg", "jpeg", "gif"]
                                            : ["png", "jpg", "jpeg"]
                                    },
                                    { name: "All Files", extensions: ["*"] }
                                ]
                            }
                        },
                        ...(isZZX
                            ? [
                                  {
                                      name: "folderPath",
                                      displayName: "Folder",
                                      type: AbsoluteFolderInput,
                                      visible: (values: any) =>
                                          !values.imageFilePaths ||
                                          values.imageFilePaths.length == 0,
                                      validators: [validators.required]
                                  },
                                  {
                                      name: "colorFormat",
                                      displayName: "Color format",
                                      type: "enum",
                                      enumItems: SGL_COLOR_FORMATS
                                  } as IFieldProperties,
                                  {
                                      name: "compression",
                                      displayName: "Compression",
                                      type: "enum",
                                      enumItems: SGL_COMPRESSIONS
                                  } as IFieldProperties,
                                  {
                                      name: "rgb565Swap",
                                      displayName: "RGB565 swap",
                                      type: "boolean",
                                      checkboxStyleSwitch: true
                                  } as IFieldProperties
                              ]
                            : isLVGL
                            ? [
                                  {
                                      name: "bpp",
                                      displayName: "Color format",
                                      type: "enum",
                                      enumItems:
                                          getLvglBitmapColorFormats(parent)
                                  } as IFieldProperties
                              ]
                            : projectStore.projectTypeTraits.isDashboard
                            ? []
                            : [
                                  {
                                      name: "bpp",
                                      displayName: "Bits per pixel",
                                      type: "enum",
                                      enumItems: [16, 32]
                                  } as IFieldProperties
                              ])
                    ]
                },
                values: {
                    bpp: isLVGL ? CF_TRUE_COLOR_ALPHA : 32,
                    colorFormat: DEFAULT_SGL_COLOR_FORMAT,
                    compression: DEFAULT_SGL_COMPRESSION,
                    rgb565Swap: false
                },
                setOnChangeCallback: onChange => {
                    setDialogValue = onChange;
                },
                onValueChange: (name: string, value: any) => {
                    if (!isZZX || !setDialogValue) {
                        return;
                    }

                    if (name == "compression" && value == "QOI") {
                        // QOI compression is implemented in SGL only for
                        // RGB565 images
                        setDialogValue(
                            { name: "colorFormat" },
                            SGL_QOI_COLOR_FORMAT
                        );
                    } else if (
                        name == "colorFormat" &&
                        value != SGL_QOI_COLOR_FORMAT
                    ) {
                        // the new color format is not compatible with the
                        // QOI compression
                        setDialogValue(
                            { name: "compression" },
                            DEFAULT_SGL_COMPRESSION
                        );
                    }
                },
                modal: true,
                backdrop: "static"
            });

            const bpp: number = result.values.bpp;

            // zZX (SGL) image options
            let sglOptions: SglImageOptions | undefined;

            if (isZZX) {
                let colorFormat: SglColorFormat = isSglColorFormat(
                    result.values.colorFormat
                )
                    ? result.values.colorFormat
                    : DEFAULT_SGL_COLOR_FORMAT;

                let compression: SglCompression = isSglCompression(
                    result.values.compression
                )
                    ? result.values.compression
                    : DEFAULT_SGL_COMPRESSION;

                // QOI compression is implemented in SGL only for RGB565 images
                if (compression == "QOI" && colorFormat != SGL_QOI_COLOR_FORMAT) {
                    colorFormat = SGL_QOI_COLOR_FORMAT;
                }

                if (!isSglCompressionSupported(colorFormat, compression)) {
                    compression = DEFAULT_SGL_COMPRESSION;
                }

                sglOptions = {
                    colorFormat,
                    compression,
                    rgb565Swap: !!result.values.rgb565Swap
                };
            }

            if (result.values.folderPath) {
                return createFolderBitmap(
                    projectStore,
                    result.values.folderPath,
                    result.values.name,
                    bpp,
                    sglOptions
                );
            }

            if (result.values.imageFilePaths.length == 1) {
                const name: string = result.values.name;

                return createBitmap(
                    projectStore,
                    result.values.imageFilePaths[0],
                    undefined,
                    name,
                    bpp,
                    sglOptions
                );
            } else {
                projectStore.undoManager.setCombineCommands(true);

                for (let i = 0; i < result.values.imageFilePaths.length; i++) {
                    const filePath = result.values.imageFilePaths[i];

                    let name = getUniquePropertyValue(
                        projectStore.project.bitmaps,
                        "name",
                        path.parse(filePath).name
                    ) as string;

                    const bitmap = await createBitmap(
                        projectStore,
                        filePath,
                        undefined,
                        name,
                        bpp,
                        sglOptions
                    );
                    if (bitmap) {
                        projectStore.addObject(parent, bitmap);
                    }
                }

                projectStore.undoManager.setCombineCommands(false);

                return undefined;
            }
        },
        icon: "material:image",
        updateObjectValueHook: (bitmap: Bitmap, values: any) => {
            const isZZX = isZZXV1Project(bitmap);

            if (values.image != undefined && bitmap.image != values.image) {
                const project = ProjectEditor.getProject(bitmap);

                if (project.projectTypeTraits.isLVGL || isZZX) {
                    project._store.updateObject(bitmap, {});
                }
            }

            if (!isZZX) {
                return;
            }

            // zZX (SGL) image options: keep the color format and the
            // compression always consistent with each other
            let colorFormat: SglColorFormat = isSglColorFormat(
                values.colorFormat ?? bitmap.colorFormat
            )
                ? (values.colorFormat ?? bitmap.colorFormat)!
                : DEFAULT_SGL_COLOR_FORMAT;

            let compression: SglCompression = isSglCompression(
                values.compression ?? bitmap.compression
            )
                ? (values.compression ?? bitmap.compression)!
                : DEFAULT_SGL_COMPRESSION;

            const colorFormatChanged = values.colorFormat !== undefined;
            const compressionChanged = values.compression !== undefined;

            if (compressionChanged) {
                // QOI compression is implemented in SGL only for RGB565 images
                if (
                    compression == "QOI" &&
                    colorFormat != SGL_QOI_COLOR_FORMAT
                ) {
                    colorFormat = SGL_QOI_COLOR_FORMAT;
                    values.colorFormat = colorFormat;
                }
            } else if (colorFormatChanged) {
                // the new color format is not compatible with the current
                // compression, so drop the compression
                if (!isSglCompressionSupported(colorFormat, compression)) {
                    compression = DEFAULT_SGL_COMPRESSION;
                    values.compression = compression;
                }
            }

            // safety net, make sure the combination is always valid
            if (!isSglCompressionSupported(colorFormat, compression)) {
                if (compression == "QOI") {
                    colorFormat = SGL_QOI_COLOR_FORMAT;
                    values.colorFormat = colorFormat;
                } else {
                    compression = DEFAULT_SGL_COMPRESSION;
                    values.compression = compression;
                }
            }

            // keep the internal (LVGL compatible) color format in sync
            if (values.colorFormat !== undefined) {
                values.bpp = getLvglColorFormatForSglColorFormat(colorFormat);
            }
        },

        // MIGRATION TO LOW RES
        beforeLoadHook: (bitmap: Bitmap, jsWidget: Partial<Bitmap>) => {
            if ((window as any).__eezProjectMigration) {
                const dispose = autorun(() => {
                    const image = bitmap.imageElement;
                    if (image) {
                        dispose();

                        setTimeout(() => {
                            let canvas = document.createElement("canvas");
                            canvas.width = Math.floor(
                                (image.width *
                                    __eezProjectMigration.displayTargetWidth) /
                                    __eezProjectMigration.displaySourceWidth
                            );
                            canvas.height = Math.floor(
                                (image.height *
                                    __eezProjectMigration.displayTargetHeight) /
                                    __eezProjectMigration.displaySourceHeight
                            );

                            let ctx = canvas.getContext("2d");
                            if (ctx == null) {
                                return;
                            }

                            if (bitmap.backgroundColor !== "transparent") {
                                ctx.fillStyle = bitmap.backgroundColor;
                                ctx.fillRect(0, 0, canvas.width, canvas.height);
                            } else {
                                ctx.clearRect(
                                    0,
                                    0,
                                    canvas.width,
                                    canvas.height
                                );
                            }

                            ctx.drawImage(
                                image,
                                0,
                                0,
                                canvas.width,
                                canvas.height
                            );

                            runInAction(() => {
                                bitmap.image = canvas.toDataURL();
                            });
                        }, 1000);
                    }
                });
            }

            if (bitmap.lvglBinaryOutputFormat == undefined) {
                bitmap.lvglBinaryOutputFormat = 3;
            }

            if (bitmap.lvglDither == undefined) {
                bitmap.lvglDither = false;
            }
        }
    };

    private _imageElement: HTMLImageElement | null | undefined = undefined;
    private _imageElementImage: string;

    get backgroundColor() {
        if (
            !isLVGLProject(this) &&
            !isDashboardProject(this) &&
            this.bpp !== 32
        ) {
            const style = findStyle(
                ProjectEditor.getProject(this),
                this.style || "default"
            );
            if (style && style.backgroundColorProperty) {
                return getThemedColor(
                    getProjectStore(this),
                    style.backgroundColorProperty
                ).colorValue;
            }
        }
        return "transparent";
    }

    get imageSrc() {
        if (!this.image) {
            return "";
        }

        if (this.image.startsWith("data:image/")) {
            return this.image;
        }

        return ProjectEditor.getProjectStore(this).getAbsoluteFilePath(
            this.image
        );
    }

    get imageElement() {
        if (!this.image) {
            return null;
        }

        if (
            this._imageElement === undefined ||
            this.image !== this._imageElementImage
        ) {
            let imageElement = new Image();
            imageElement.src = this.imageSrc;

            imageElement.onload = action(() => {
                this._imageElement = imageElement;
                this._imageElementImage = this.image;
            });

            imageElement.onerror = action(() => {
                this._imageElement = null;
                this._imageElementImage = this.image;
            });

            return undefined;
        }

        return this._imageElement;
    }

    getBitmapData(bpp: number, bitmapColorFormat: string) {
        const image = this.imageElement;
        if (!(image instanceof HTMLImageElement)) {
            return image;
        }

        let canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;

        let ctx = canvas.getContext("2d");
        if (ctx == null) {
            return undefined;
        }

        if (this.backgroundColor !== "transparent") {
            ctx.fillStyle = this.backgroundColor;
            ctx.fillRect(0, 0, image.width, image.height);
        } else {
            ctx.clearRect(0, 0, image.width, image.height);
        }

        ctx.drawImage(image, 0, 0);

        let imageData = ctx.getImageData(0, 0, image.width, image.height).data;

        const isLVGL = isLVGLProject(this);

        const bytesPerPixel = bpp == 32 ? 4 : bpp == 24 ? 3 : isLVGL ? 3 : 2; // for LVGL 16 bit is actually RGB565A8 (24 bit)

        let pixels = new Uint8Array(bytesPerPixel * image.width * image.height);

        const rgb = bitmapColorFormat === "BGR" ? false : true;

        for (let i = 0; i < 4 * image.width * image.height; i += 4) {
            let r = imageData[i];
            let g = imageData[i + 1];
            let b = imageData[i + 2];
            let a = imageData[i + 3];

            if (bpp === 32) {
                if (rgb) {
                    pixels[i] = r;
                    pixels[i + 1] = g;
                    pixels[i + 2] = b;
                    pixels[i + 3] = a;
                } else {
                    pixels[i] = b;
                    pixels[i + 1] = g;
                    pixels[i + 2] = r;
                    pixels[i + 3] = a;
                }
            } else if (bpp == 24) {
                if (rgb) {
                    pixels[3 * (i / 4) + 0] = r;
                    pixels[3 * (i / 4) + 1] = g;
                    pixels[3 * (i / 4) + 2] = b;
                } else {
                    pixels[3 * (i / 4) + 0] = b;
                    pixels[3 * (i / 4) + 1] = g;
                    pixels[3 * (i / 4) + 2] = r;
                }
            } else {
                // rrrrrggggggbbbbb
                pixels[i / 2] = ((g & 28) << 3) | (b >> 3);
                pixels[i / 2 + 1] = (r & 248) | (g >> 5);

                if (isLVGL) {
                    pixels[2 * image.width * image.height + i / 4] = a;
                }
            }
        }

        return {
            width: image.width,
            height: image.height,
            bpp,
            pixels
        };
    }

    get bitmapData() {
        return this.getBitmapData(this.bpp, ProjectEditor.getProject(this).settings.general.bitmapColorFormat);
    }

    async getEmbeddedImage() {
        if (this.image.startsWith("data:image/")) {
            return this.image;
        }

        const absoluteFilePath = ProjectEditor.getProjectStore(this).getAbsoluteFilePath(this.image);

        const imageData = await fs.promises.readFile(
            absoluteFilePath,
            "base64"
        );

        const ext = path.extname(absoluteFilePath).toLowerCase();
        let fileType: string;
        if (ext == ".jpg" || ext == ".jpeg") {
            fileType = "image/jpg";
        } else {
            fileType = "image/png";
        }

        return `data:${fileType};base64,` + imageData;
    }
}

// 文件夹位图：images[] 里每个成员一张图
const imagePropertyIndex = Bitmap.classInfo.properties.findIndex(
    propertyInfo => propertyInfo.name == "image"
);

Bitmap.classInfo.properties.splice(imagePropertyIndex + 1, 0, {
    name: "images",
    type: PropertyType.Array,
    typeClass: Bitmap,
    isOptional: true,
    hideInPropertyGrid: (bitmap: Bitmap) =>
        !isZZXV1Project(bitmap) || !isFolderBitmap(bitmap)
});

registerClass("Bitmap", Bitmap);

function getImageForFilePath(
    projectStore: ProjectStore,
    filePath: string,
    fileType?: string
) {
    if (!projectStore.project.settings.general.embedBitmaps) {
        return projectStore.getFilePathRelativeToProjectPath(filePath);
    }

    if (fileType == undefined) {
        const ext = path.extname(filePath).toLowerCase();
        fileType = ext == ".jpg" || ext == ".jpeg" ? "image/jpg" : "image/png";
    }

    return `data:${fileType};base64,` + fs.readFileSync(filePath, "base64");
}

function makeBitmapProperties(
    projectStore: ProjectStore,
    image: string,
    name: string,
    bpp?: number,
    sglOptions?: SglImageOptions
) {
    const isZZX = projectStore.projectTypeTraits.isZZXV1;

    if (bpp == undefined) {
        bpp =
            projectStore.projectTypeTraits.isLVGL || isZZX
                ? CF_TRUE_COLOR_ALPHA
                : 32;
    }

    const bitmapProperties: Partial<Bitmap> = {
        name,
        image,
        bpp,
        alwaysBuild: false
    };

    if (isZZX) {
        const colorFormat = sglOptions?.colorFormat ?? DEFAULT_SGL_COLOR_FORMAT;
        const compression = sglOptions?.compression ?? DEFAULT_SGL_COMPRESSION;

        bitmapProperties.colorFormat = colorFormat;
        bitmapProperties.compression = compression;
        bitmapProperties.rgb565Swap = sglOptions?.rgb565Swap ?? false;

        // keep the internal (LVGL compatible) color format in sync
        bitmapProperties.bpp = getLvglColorFormatForSglColorFormat(colorFormat);
    }

    return bitmapProperties;
}

export async function createBitmap(
    projectStore: ProjectStore,
    filePath: string,
    fileType?: string,
    name?: string,
    bpp?: number,
    sglOptions?: SglImageOptions
) {
    if (!name) {
        name = getUniquePropertyValue(
            projectStore.project.bitmaps,
            "name",
            path.parse(filePath).name
        ) as string;
    }

    try {
        const image = getImageForFilePath(projectStore, filePath, fileType);

        return createObject<Bitmap>(
            projectStore,
            makeBitmapProperties(projectStore, image, name, bpp, sglOptions),
            Bitmap
        );
    } catch (err) {
        notification.error(err);
        return undefined;
    }
}

// 文件夹位图：成员按文件名升序，控件里选中它就展开成很多项
export async function createFolderBitmap(
    projectStore: ProjectStore,
    folderPath: string,
    name?: string,
    bpp?: number,
    sglOptions?: SglImageOptions
) {
    try {
        const fileNames = (await fs.promises.readdir(folderPath))
            .filter(fileName => /\.(png|jpe?g)$/i.test(fileName))
            .sort();

        if (fileNames.length == 0) {
            notification.error(`No image files found in '${folderPath}'`);
            return undefined;
        }

        if (!name) {
            name = getUniquePropertyValue(
                projectStore.project.bitmaps,
                "name",
                path.basename(folderPath)
            ) as string;
        }

        const members = fileNames.map(fileName =>
            makeBitmapProperties(
                projectStore,
                getImageForFilePath(
                    projectStore,
                    path.join(folderPath, fileName)
                ),
                path.parse(fileName).name,
                bpp,
                sglOptions
            )
        );

        const folderProperties = makeBitmapProperties(
            projectStore,
            members[0].image!,
            name,
            bpp,
            sglOptions
        );
        folderProperties.images = members as Bitmap[];

        return createObject<Bitmap>(projectStore, folderProperties, Bitmap);
    } catch (err) {
        notification.error(err);
        return undefined;
    }
}

export async function createBitmapFromFile(
    projectStore: ProjectStore,
    file: File,
    filePath: string
) {
    const isZZX = projectStore.projectTypeTraits.isZZXV1;

    let bpp =
        projectStore.projectTypeTraits.isLVGL || isZZX
            ? CF_TRUE_COLOR_ALPHA
            : 32;

    let name = getUniquePropertyValue(
        projectStore.project.bitmaps,
        "name",
        path.parse(file.name).name
    ) as string;

    try {

        let image;

        if (projectStore.project.settings.general.embedBitmaps) {
            let fileType = file.type;
            if (file.type == undefined) {
                const ext = path.extname(file.name).toLowerCase();
                if (ext == ".jpg" || ext == ".jpeg") {
                    fileType = "image/jpg";
                } else {
                    fileType = "image/png";
                }
            }

            const arrayBuffer = await file.arrayBuffer();
            const base64 = btoa(
                String.fromCharCode.apply(null, new Uint8Array(arrayBuffer))
            );

            image = `data:${fileType};base64,` + base64;
        } else {
            image = projectStore.getFilePathRelativeToProjectPath(filePath);
        }

        const bitmapProperties: Partial<Bitmap> = {
            name,
            image,
            bpp,
            alwaysBuild: false
        };

        if (isZZX) {
            bitmapProperties.colorFormat = DEFAULT_SGL_COLOR_FORMAT;
            bitmapProperties.compression = DEFAULT_SGL_COMPRESSION;
            bitmapProperties.rgb565Swap = false;

            bitmapProperties.bpp = getLvglColorFormatForSglColorFormat(
                DEFAULT_SGL_COLOR_FORMAT
            );
        }

        const bitmap = createObject<Bitmap>(
            projectStore,
            bitmapProperties,
            Bitmap
        );

        return bitmap;
    } catch (err) {
        notification.error(err.toString());
        return undefined;
    }
}

////////////////////////////////////////////////////////////////////////////////

export interface BitmapData {
    width: number;
    height: number;
    bpp: number;
    style?: string;
    pixels: Uint8Array;
}

export function getBitmapData(
    bitmap: Bitmap,
    bppOverride?: number,
    bitmapColorFormatOverride?: string
): BitmapData {
    const bitmapData =
        bppOverride != undefined || bitmapColorFormatOverride != undefined
            ? bitmap.getBitmapData(
                    bppOverride != undefined ? bppOverride : bitmap.bpp,
                    bitmapColorFormatOverride != undefined
                        ? bitmapColorFormatOverride
                        : ProjectEditor.getProject(bitmap).settings.general
                            .bitmapColorFormat
                )
            : bitmap.bitmapData;


    if (bitmapData) {
        return bitmapData;
    }

    return {
        width: 1,
        height: 1,
        bpp: 32,
        pixels: new Uint8Array([0, 0, 0, 0])
    };
}

// this function makes sure that bitmap is eventually loaded
export async function getBitmapDataAsync(
    bitmap: Bitmap,
    bppOverride?: number,
    bitmapColorFormatOverride?: string
): Promise<BitmapData> {
    while (true) {
        const bitmapData =
            bppOverride != undefined || bitmapColorFormatOverride != undefined
                ? bitmap.getBitmapData(
                      bppOverride != undefined ? bppOverride : bitmap.bpp,
                      bitmapColorFormatOverride != undefined
                          ? bitmapColorFormatOverride
                          : ProjectEditor.getProject(bitmap).settings.general
                                .bitmapColorFormat
                  )
                : bitmap.bitmapData;
        if (bitmapData) {
            return bitmapData;
        }
        if (bitmapData === null) {
            return {
                width: 1,
                height: 1,
                bpp: 32,
                pixels: new Uint8Array([0, 0, 0, 0])
            };
        }

        // still loading, wait for 10 ms
        await new Promise(resolve => setTimeout(resolve, 10));
    }
}

export async function preloadAllBitmaps(projectStore: ProjectStore) {
    const bitmaps: Bitmap[] = [];
    for (const project of projectStore.project._store.openProjectsManager
        .projects) {
        bitmaps.push(...project.bitmaps);
    }

    return Promise.all(bitmaps.map(bitmap => getBitmapDataAsync(bitmap)));
}

////////////////////////////////////////////////////////////////////////////////

const feature: ProjectEditorFeature = {
    name: "eezstudio-project-feature-bitmap",
    version: "0.1.0",
    description: "Bitmaps support for your project",
    author: "EEZ",
    authorLogo: "../eez-studio-ui/_images/eez_logo.png",
    displayName: _("feature.bitmaps", "Bitmaps"),
    mandatory: false,
    key: "bitmaps",
    type: PropertyType.Array,
    typeClass: Bitmap,
    icon: "material:image",
    create: () => [],
    afterLoadProject: (project: Project) => {
        // zZX (SGL) projects store the image options (color format,
        // compression and RGB565 byte swap) in the project file
        if (!project.projectTypeTraits.isZZXV1) {
            return;
        }

        for (const bitmap of project.bitmaps) {
            if (!isSglColorFormat(bitmap.colorFormat)) {
                // migrate the legacy "bpp" value
                bitmap.colorFormat = getSglColorFormatForLegacyBpp(bitmap.bpp);
            }

            if (!isSglCompression(bitmap.compression)) {
                bitmap.compression = DEFAULT_SGL_COMPRESSION;
            }

            if (bitmap.rgb565Swap == undefined) {
                bitmap.rgb565Swap = false;
            }

            // QOI compression is implemented in SGL only for RGB565 images
            if (
                bitmap.compression == "QOI" &&
                bitmap.colorFormat != SGL_QOI_COLOR_FORMAT
            ) {
                bitmap.colorFormat = SGL_QOI_COLOR_FORMAT;
            }

            if (
                !isSglCompressionSupported(
                    bitmap.colorFormat,
                    bitmap.compression
                )
            ) {
                bitmap.compression = DEFAULT_SGL_COMPRESSION;
            }

            // keep the internal (LVGL compatible) color format in sync
            bitmap.bpp = getLvglColorFormatForSglColorFormat(
                bitmap.colorFormat
            );
        }
    },
    check: (projectStore, object: EezObject[], messages: IMessage[]) => {
        if (object.length > 65535) {
            messages.push(
                new Message(
                    MessageType.ERROR,
                    "Max. 65535 bitmaps are supported",
                    object
                )
            );
        }

        if (
            !projectStore.projectTypeTraits.isDashboard &&
            !projectStore.projectTypeTraits.isLVGL &&
            !projectStore.projectTypeTraits.isZZX &&
            !findStyle(projectStore.project, "default")
        ) {
            messages.push(
                new Message(
                    MessageType.ERROR,
                    "'Default' style is missing.",
                    object
                )
            );
        }
    }
};

export default feature;
