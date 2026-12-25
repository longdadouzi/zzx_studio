import React from "react";
import { observable, computed, action, makeObservable } from "mobx";
import css from "css";
import * as FlexLayout from "flexlayout-react";

import {
    fileExistsSync,
    getFileNameWithoutExtension
} from "eez-studio-shared/util-electron";
import { pascalCase } from "eez-studio-shared/string";
import { _ } from "eez-studio-shared/i18n";

import { showGenericDialog } from "eez-studio-ui/generic-dialog";

import {
    ClassInfo,
    PropertyInfo,
    registerClass,
    IEezObject,
    EezObject,
    PropertyType,
    ProjectType,
    MessageType,
    IMessage,
    PropertyProps,
    EnumItem
} from "project-editor/core/object";
import {
    getChildOfObject,
    Message,
    propertyNotSetMessage,
    propertyInvalidValueMessage,
    ProjectStore,
    getProjectStore,
    LayoutModels,
    createObject,
    updateObject
} from "project-editor/store";
import {
    isLVGLProject,
    isNotDashboardProject,
    isNotLVGLProject,
    isNotV1Project
} from "project-editor/project/project-type-traits";

import type { Action } from "project-editor/features/action/action";
import type { ProjectVariables } from "project-editor/features/variable/variable";
import type { Scpi } from "project-editor/features/scpi/scpi";
import type { InstrumentCommands } from "project-editor/features/instrument-commands/instrument-commands";
import type { Shortcuts } from "project-editor/features/shortcuts/project-shortcuts";
import type { ExtensionDefinition } from "project-editor/features/extension-definitions/extension-definitions";
import type { MicroPython } from "project-editor/features/micropython/micropython";
import type { ZzxCommands } from "project-editor/features/zzx-commands/zzx-commands";

import { visitObjects } from "project-editor/core/search";
import {
    Color,
    Theme,
    getProjectWithThemes
} from "project-editor/features/style/theme";
import type { Page } from "project-editor/features/page/page";
import type { Style } from "project-editor/features/style/style";
import type { Font } from "project-editor/features/font/font";
import type { Bitmap } from "project-editor/features/bitmap/bitmap";
import { ProjectEditor } from "project-editor/project-editor-interface";
import {
    ZZX_MODELS,
    zzxModelById,
    zzxModelResolution
} from "project-editor/zzx/model-catalog";
import {
    ZZX_BAUD_OPTIONS,
    ZZX_PROTOCOL_IDS,
    ZZX_CHECKSUM_IDS,
    zzxProtocolLabel,
    zzxChecksumLabel,
    zzxChecksumDefaults
} from "project-editor/zzx/device-config";
import {
    ZzxVersionPartPropertyUI,
    normalizeZzxVersionPart
} from "project-editor/zzx/version-property";
import { zzxPageAddr } from "project-editor/zzx/zzx-addresses";
import { Texts } from "project-editor/features/texts";
import { Readme } from "project-editor/features/readme";
import { Changes } from "project-editor/features/changes";
import { validators } from "eez-studio-shared/validation";
import { createProjectTypeTraits } from "./project-type-traits";
import type { LVGLStyle, LVGLStyles } from "project-editor/lvgl/style";
import { Assets } from "project-editor/project/assets";
import { getProject } from "project-editor/project/helper";
import { ImportDirectiveCustomUI } from "project-editor/project/ui/AssetsUsage";
import { observer } from "mobx-react";
import { extensions } from "eez-studio-shared/extensions/extensions";
import { Button } from "eez-studio-ui/button";
import { showSelectProjectExtensionDialog } from "home/extensions-manager/select-project-extension-dialog";

export { ProjectType } from "project-editor/core/object";

import { isArray } from "eez-studio-shared/util";
import type { CommandsProtocolType } from "eez-studio-shared/extensions/extension";
import type { LVGLGroups } from "project-editor/lvgl/groups";
import { settingsController } from "home/settings";
import { to16bitsColor } from "eez-studio-shared/color";

export * from "project-editor/project/assets";
export * from "project-editor/project/helper";

////////////////////////////////////////////////////////////////////////////////

export class BuildConfiguration extends EezObject {
    name: string;
    description: string;
    properties: string;
    screenOrientation: "landscape" | "portrait";

    static classInfo: ClassInfo = {
        properties: [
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
                name: "properties",
                type: PropertyType.JSON
            },
            {
                name: "screenOrientation",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "landscape"
                    },
                    {
                        id: "portrait"
                    }
                ],
                disabled: isNotV1Project
            }
        ],
        newItem: async (parent: IEezObject) => {
            const result = await showGenericDialog({
                dialogDefinition: {
                    title: "New Configuration",
                    fields: [
                        {
                            name: "name",
                            type: "string",
                            validators: [
                                validators.required,
                                validators.unique({}, parent)
                            ]
                        }
                    ]
                },
                values: {},
                modal: true,
                backdrop: "static"
            });

            const buildConfigurationProperties: Partial<BuildConfiguration> = {
                name: result.values.name
            };

            const project = ProjectEditor.getProject(parent);

            const buildConfiguration = createObject<BuildConfiguration>(
                project._store,
                buildConfigurationProperties,
                BuildConfiguration
            );

            return buildConfiguration;
        },
        check: (object: BuildConfiguration, messages: IMessage[]) => {
            if (object.properties) {
                try {
                    JSON.parse(object.properties);
                } catch (err) {
                    messages.push(
                        propertyInvalidValueMessage(object, "properties")
                    );
                }
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            name: observable,
            description: observable,
            properties: observable,
            screenOrientation: observable
        });
    }
}

registerClass("BuildConfiguration", BuildConfiguration);

////////////////////////////////////////////////////////////////////////////////

export class BuildFile extends EezObject {
    fileName: string;
    description?: string;
    template: string;

    static classInfo: ClassInfo = {
        label: (buildFile: BuildFile) => {
            return buildFile.fileName;
        },
        properties: [
            {
                name: "fileName",
                type: PropertyType.String,
                unique: true
            },
            {
                name: "description",
                type: PropertyType.MultilineText
            },
            {
                name: "template",
                type: PropertyType.String,
                hideInPropertyGrid: true
            }
        ],
        newItem: async (parent: IEezObject) => {
            const result = await showGenericDialog({
                dialogDefinition: {
                    title: "New File",
                    fields: [
                        {
                            name: "fileName",
                            type: "string",
                            validators: [
                                validators.required,
                                validators.filePath,
                                validators.unique({}, parent)
                            ]
                        }
                    ]
                },
                values: {}
            });

            const buildFileProperties: Partial<BuildFile> = {
                fileName: result.values.fileName,
                template: ""
            };

            const project = ProjectEditor.getProject(parent);

            const buildFile = createObject<BuildFile>(
                project._store,
                buildFileProperties,
                BuildFile
            );

            return buildFile;
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            fileName: observable,
            description: observable,
            template: observable
        });
    }
}

registerClass("BuildFile", BuildFile);

////////////////////////////////////////////////////////////////////////////////

function isFilesPropertyEnumerable(object: IEezObject): boolean {
    const project: Project = getProject(object);
    return !!(
        project.pages ||
        project.actions ||
        (project.variables && project.variables.globalVariables)
    );
}

export class Build extends EezObject {
    configurations: BuildConfiguration[];
    files: BuildFile[];
    destinationFolder?: string;
    separateFolderForImagesAndFonts?: boolean;
    lvglInclude: string;
    screensLifetimeSupport: boolean;
    generateSourceCodeForEezFramework: boolean;
    compressFlowDefinition: boolean;
    executionQueueSize: number;
    expressionEvaluatorStackSize: number;
    imageExportMode: "source" | "binary";
    fontExportMode: "source" | "binary";
    fileSystemPath: string;
    useDockerDesktop: boolean;

    static classInfo: ClassInfo = {
        label: () => "Build",
        properties: [
            {
                name: "configurations",
                type: PropertyType.Array,
                typeClass: BuildConfiguration,
                enumerable: object => !isLVGLProject(object),
                hideInPropertyGrid: true,
                showOnlyChildrenInTree: false
            },
            {
                name: "files",
                type: PropertyType.Array,
                typeClass: BuildFile,
                hideInPropertyGrid: true,
                showOnlyChildrenInTree: false,
                enumerable: isFilesPropertyEnumerable
            },
            {
                name: "destinationFolder",
                type: PropertyType.RelativeFolder
            },
            {
                name: "separateFolderForImagesAndFonts",
                displayName: "Store image and font files in a separate folder",
                checkboxStyleSwitch: true,
                type: PropertyType.Boolean,
                disabled: isNotLVGLProject
            },
            {
                name: "imageExportMode",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "source",
                        label: "Source code"
                    },
                    {
                        id: "binary",
                        label: "Binary"
                    }
                ],
                enumDisallowUndefined: true,
                disabled: (object: Build) => isNotLVGLProject(object)
            },
            {
                name: "fontExportMode",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "source",
                        label: "Source code"
                    },
                    {
                        id: "binary",
                        label: "Binary"
                    }
                ],
                enumDisallowUndefined: true,
                disabled: (object: Build) => isNotLVGLProject(object)
            },
            {
                name: "fileSystemPath",
                type: PropertyType.String,
                disabled: (object: Build) =>
                    isNotLVGLProject(object) ||
                    (object.imageExportMode == "source" &&
                        object.fontExportMode == "source")
            },
            {
                name: "lvglInclude",
                displayName: "LVGL include",
                type: PropertyType.String,
                disabled: isNotLVGLProject
            },
            {
                name: "screensLifetimeSupport",
                checkboxStyleSwitch: true,
                type: PropertyType.Boolean,
                disabled: isNotLVGLProject
            },
            {
                name: "useDockerDesktop",
                displayName: "Use Docker Desktop for full simulator",
                checkboxStyleSwitch: true,
                type: PropertyType.Boolean,
                disabled: isNotLVGLProject
            },
            {
                name: "generateSourceCodeForEezFramework",
                displayName:
                    "Generate source code for EEZ Flow engine (eez-framework)",
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                disabled: object =>
                    isNotLVGLProject(object) ||
                    !getProject(object).projectTypeTraits.hasFlowSupport
            },
            {
                name: "compressFlowDefinition",
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                disabled: (object: Build) =>
                    isNotLVGLProject(object) ||
                    !getProject(object).projectTypeTraits.hasFlowSupport ||
                    !object.generateSourceCodeForEezFramework
            },
            {
                name: "executionQueueSize",
                type: PropertyType.Number,
                disabled: (object: Build) =>
                    isNotLVGLProject(object) ||
                    !getProject(object).projectTypeTraits.hasFlowSupport ||
                    !object.generateSourceCodeForEezFramework
            },
            {
                name: "expressionEvaluatorStackSize",
                type: PropertyType.Number,
                disabled: (object: Build) =>
                    isNotLVGLProject(object) ||
                    !getProject(object).projectTypeTraits.hasFlowSupport ||
                    !object.generateSourceCodeForEezFramework
            }
        ],

        beforeLoadHook: (object: Build, jsObject: Partial<Build>) => {
            if (!jsObject.lvglInclude) {
                jsObject.lvglInclude = "lvgl/lvgl.h";
            }

            if (jsObject.generateSourceCodeForEezFramework == undefined) {
                jsObject.generateSourceCodeForEezFramework = false;
            }

            if (jsObject.compressFlowDefinition == undefined) {
                jsObject.compressFlowDefinition = false;
            }

            if (jsObject.executionQueueSize == undefined) {
                jsObject.executionQueueSize = 1000;
            }

            if (jsObject.expressionEvaluatorStackSize == undefined) {
                jsObject.expressionEvaluatorStackSize = 20;
            }

            if (jsObject.separateFolderForImagesAndFonts == undefined) {
                jsObject.separateFolderForImagesAndFonts = false;
            }

            if (jsObject.screensLifetimeSupport == undefined) {
                jsObject.screensLifetimeSupport = false;
            }

            if (jsObject.useDockerDesktop == undefined) {
                jsObject.useDockerDesktop = true;
            }

            if ((jsObject as any).fontsAreStoredInFilesystem === true) {
                jsObject.fontExportMode = "binary";
            }

            if ((jsObject as any).fontsFilesystemPath != undefined) {
                jsObject.fileSystemPath = (jsObject as any).fontsFilesystemPath;
            }

            if (jsObject.imageExportMode == undefined) {
                jsObject.imageExportMode = "source";
            }

            if (jsObject.fontExportMode == undefined) {
                jsObject.fontExportMode = "source";
            }

            if (jsObject.fileSystemPath == undefined) {
                jsObject.fileSystemPath = "";
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            configurations: observable,
            files: observable,
            destinationFolder: observable,
            separateFolderForImagesAndFonts: observable,
            imageExportMode: observable,
            fontExportMode: observable,
            fileSystemPath: observable,
            lvglInclude: observable,
            screensLifetimeSupport: observable,
            useDockerDesktop: observable,
            generateSourceCodeForEezFramework: observable,
            compressFlowDefinition: observable,
            executionQueueSize: observable,
            expressionEvaluatorStackSize: observable
        });
    }
}

registerClass("Build", Build);

////////////////////////////////////////////////////////////////////////////////

export class ImportDirective extends EezObject {
    projectFilePath: string;
    importAs: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "projectFilePath",
                type: PropertyType.RelativeFile,
                fileFilters: [
                    { name: "ZZX Project", extensions: ["zzx-project", "eez-project"] },
                    { name: "All Files", extensions: ["*"] }
                ],
                isOptional: false
            },
            {
                name: "importAs",
                type: PropertyType.String,
                unique: true
            },
            {
                name: "customUI",
                displayName: "Actions",
                type: PropertyType.Any,
                computed: true,
                propertyGridRowComponent: ImportDirectiveCustomUI,
                skipSearch: true,
                hideInPropertyGrid: (importObject: ImportDirective) =>
                    !importObject.project
            }
        ],
        listLabel: (importDirective: ImportDirective, collapsed: boolean) => {
            if (!collapsed) return "";
            if (importDirective.importAs) {
                return `"${importDirective.projectFilePath}" As ${importDirective.importAs}`;
            }
            return importDirective.projectFilePath;
        },
        defaultValue: {},
        check: (object: ImportDirective, messages: IMessage[]) => {
            if (object.projectFilePath) {
                if (
                    !fileExistsSync(
                        getProjectStore(object).getAbsoluteFilePath(
                            object.projectFilePath
                        )
                    )
                ) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            "File doesn't exists",
                            getChildOfObject(object, "projectFilePath")
                        )
                    );
                }
            } else {
                messages.push(propertyNotSetMessage(object, "projectFilePath"));
            }
        }
        /*
        ,getImportedProject: (importDirective: ImportDirective) => ({
            findReferencedObject: (
                root: IEezObject,
                referencedObjectCollectionPath: string,
                referencedObjectName: string
            ) => {
                const object = findReferencedObject(
                    root as Project,
                    referencedObjectCollectionPath,
                    referencedObjectName
                );
                if (object && getProject(object) == importDirective.project) {
                    return object;
                }
                return undefined;
            }
        })
        */
    };

    constructor() {
        super();

        makeObservable(this, {
            project: computed
        });
    }

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            projectFilePath: observable,
            importAs: observable
        });
    }

    get project(): Project | undefined {
        const projectStore = getProjectStore(this);
        return this.projectFilePath
            ? projectStore.openProjectsManager.getImportDirectiveProject(this)
            : undefined;
    }
}

registerClass("ImportDirective", ImportDirective);

////////////////////////////////////////////////////////////////////////////////

export const ExtensionDirectiveCustomUI = observer((props: PropertyProps) => {
    if (props.objects.length != 1) {
        return null;
    }
    const extensionDirective = props.objects[0] as ExtensionDirective;
    return extensions.get(extensionDirective.extensionName) ? null : (
        <Button
            color="primary"
            size="small"
            onClick={() => {}}
            style={{ marginTop: 10 }}
        >
            Install
        </Button>
    );
});

export class ExtensionDirective extends EezObject {
    extensionName: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "extensionName",
                type: PropertyType.String,

                onSelect: async (
                    object: IEezObject,
                    propertyInfo: PropertyInfo
                ) => {
                    const project = ProjectEditor.getProject(object);

                    const extensionName =
                        await showSelectProjectExtensionDialog(
                            project.settings.general.extensions.map(
                                extension => extension.extensionName
                            )
                        );

                    updateObject(object, {
                        extensionName
                    });
                }
            },
            {
                name: "customUI",
                displayName: " ",
                type: PropertyType.Any,
                computed: true,
                propertyGridRowComponent: ExtensionDirectiveCustomUI
            }
        ],
        listLabel: (object: ExtensionDirective, collapsed: boolean) => {
            if (!collapsed) return "";
            return object.extensionName;
        },
        defaultValue: {},
        check: (object: ExtensionDirective, messages: IMessage[]) => {
            if (object.extensionName) {
                if (!object.isInstalled) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Extension ${object.extensionName} is not installed`,
                            getChildOfObject(object, "extensionName")
                        )
                    );
                }
            } else {
                messages.push(propertyNotSetMessage(object, "extensionName"));
            }
        }
    };

    constructor() {
        super();

        makeObservable(this, {
            isInstalled: computed
        });
    }

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            extensionName: observable
        });
    }

    get isInstalled() {
        return (
            !this.extensionName ||
            extensions.get(this.extensionName) != undefined
        );
    }
}

registerClass("ExtensionDirective", ExtensionDirective);

////////////////////////////////////////////////////////////////////////////////

export class ResourceFile extends EezObject {
    filePath: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "filePath",
                type: PropertyType.RelativeFile,
                fileFilters: [{ name: "All Files", extensions: ["*"] }],
                isOptional: false
            }
        ],
        listLabel: (resourceFile: ResourceFile, collapsed: boolean) => {
            if (!collapsed) return "";
            return resourceFile.filePath;
        },
        defaultValue: {},
        check: (object: ResourceFile, messages: IMessage[]) => {
            if (object.filePath) {
                if (
                    !fileExistsSync(
                        getProjectStore(object).getAbsoluteFilePath(
                            object.filePath
                        )
                    )
                ) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            "File doesn't exists",
                            getChildOfObject(object, "filePath")
                        )
                    );
                }
            } else {
                messages.push(propertyNotSetMessage(object, "filePath"));
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            filePath: observable
        });
    }
}

registerClass("ResourceFile", ResourceFile);

////////////////////////////////////////////////////////////////////////////////

export type ProjectVersion = "v1" | "v2" | "v3";

export const PROJECT_TYPE_NAMES: { [key: string]: string } = {
    [ProjectType.UNDEFINED]: "Undefined",
    [ProjectType.FIRMWARE]: "EEZ-GUI",
    [ProjectType.FIRMWARE_MODULE]: "EEZ-GUI Library",
    [ProjectType.LVGL]: "LVGL",
    [ProjectType.EEZ_GUI_LITE]: "EEZ-GUI Lite",
    [ProjectType.ZZX]: "zZX",
    [ProjectType.ZZX_V3]: "zZX V3"
};

// zZX 家族：V1（ZZX 运行时）与 V3（LVGL 后端），工程设置项共用
export function isZzxProjectType(projectType: ProjectType) {
    return projectType === ProjectType.ZZX || projectType === ProjectType.ZZX_V3;
}

export type LVGLVersion = "8.4.0" | "9.2.2" | "9.3.0" | "9.4.0" | "9.5.0";
// zZX project version (1.0 only)
export type ZzxProjectVersion = "8.4.0";
// zZX runtime LVGL version — supports all LVGL versions used by ZZX widgets
export type ZzxVersion = LVGLVersion;

export class General extends EezObject {
    projectVersion: ProjectVersion = "v3";
    projectType: ProjectType;
    commandsProtocol: CommandsProtocolType;
    lvglVersion: LVGLVersion;
    zzxVersion: ZzxProjectVersion;
    zzxV3Version: string = "1.0";
    zzxModel: string;
    zzxBaudRate: string;
    zzxBacklight: number;
    zzxVersionMajor: string;
    zzxVersionMinor: string;
    zzxProtocol: string;
    zzxChecksum: string;
    zzxChecksumExpr: string;
    zzxTouchUpload: boolean;
    zzxPageEventUpload: boolean;
    zzxStartPage?: string;
    commandsDocFolder?: string;
    masterProject: string;
    extensions: ExtensionDirective[];
    imports: ImportDirective[];
    flowSupport: boolean;
    displayWidth: number;
    displayHeight: number;
    circularDisplay: boolean;
    displayBorderRadius: number;
    darkTheme: boolean;
    colorBpp: string;
    bitmapColorFormat: string;
    //css: string;

    icon: string;
    title: string;

    description: string;
    image: string;
    keywords: string;
    targetPlatform: string;
    targetPlatformLink: string;
    author: string;
    authorLink: string;
    minStudioVersion: string;
    resourceFiles: ResourceFile[];

    hiddenWidgetLines: "visible" | "dimmed" | "hidden";
    dimmedLinesOpacity: number;

    embedBitmaps: boolean;

    embedFonts: boolean;
    cacheFonts: boolean;

    defaultStyleForUserWidgetInEditor: string;

    static classInfo: ClassInfo = {
        label: () => "General",
        updateObjectValueHook(object: General, values: any) {
            // 分辨率跟型号走：改型号时把 displayWidth / displayHeight 一起改掉
            if (values.zzxModel !== undefined) {
                const model = zzxModelById(values.zzxModel);
                if (model) {
                    values.displayWidth = model.width;
                    values.displayHeight = model.height;
                    values.circularDisplay = model.round;

                    // 画布也跟型号走：页面和根 Screen 一起改成型号的画布尺寸
                    const projectStore = ProjectEditor.getProjectStore(object);
                    for (const page of ProjectEditor.getProject(object)
                        .userPages) {
                        projectStore.updateObject(page, {
                            width: model.width,
                            height: model.height
                        });
                        const screenWidget = page.lvglScreenWidget;
                        if (screenWidget) {
                            projectStore.updateObject(screenWidget, {
                                width: model.width,
                                height: model.height
                            });
                        }
                    }
                }
            }

            // 换档位时校验回到该档位的默认值，之后用户再改就是覆盖
            if (values.zzxProtocol !== undefined) {
                values.zzxChecksum = zzxChecksumDefaults(values.zzxProtocol);
            }
        },
        properties: [
            {
                name: "projectType",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: ProjectType.UNDEFINED,
                        label: PROJECT_TYPE_NAMES[ProjectType.UNDEFINED]
                    },
                    {
                        id: ProjectType.FIRMWARE,
                        label: PROJECT_TYPE_NAMES[ProjectType.FIRMWARE]
                    },
                    {
                        id: ProjectType.FIRMWARE_MODULE,
                        label: PROJECT_TYPE_NAMES[ProjectType.FIRMWARE_MODULE]
                    },
                    {
                        id: ProjectType.LVGL,
                        label: PROJECT_TYPE_NAMES[ProjectType.LVGL]
                    }
                ],
                readOnlyInPropertyGrid: (general: General) =>
                    general.projectType != ProjectType.UNDEFINED
            },
            {
                name: "projectVersion",
                displayName: (object: General) => {
                    if (object.projectType == ProjectType.RESOURCE) {
                        return "Target BB3 firmware";
                    }
                    return "Project version";
                },
                type: PropertyType.Enum,
                enumItems: (object: General) => {
                    if (object.projectType == ProjectType.RESOURCE) {
                        return [
                            { id: "v2", label: "1.7.X or older" },
                            { id: "v3", label: "1.8 or newer" }
                        ];
                    } else {
                        return [{ id: "v1" }, { id: "v2" }, { id: "v3" }];
                    }
                },
                disabled: (general: General) =>
                    general.projectType != ProjectType.UNDEFINED &&
                    general.projectType != ProjectType.RESOURCE &&
                    general.projectVersion == "v3"
            },
            {
                name: "commandsProtocol",
                type: PropertyType.Enum,
                enumItems: [
                    { id: "SCPI", label: "SCPI" },
                    { id: "PROPRIETARY", label: "Proprietary" }
                ],
                enumDisallowUndefined: true,
                readOnlyInPropertyGrid: true,
                disabled: (general: General) =>
                    general.projectType != ProjectType.FIRMWARE
            },
            {
                name: "lvglVersion",
                displayName: _("settings.lvglVersion", "LVGL version"),
                type: PropertyType.Enum,
                enumItems: [
                    { id: "8.4.0", label: "8.4.0" },
                    { id: "9.2.2", label: "9.2.2" },
                    { id: "9.3.0", label: "9.3.0" },
                    { id: "9.4.0", label: "9.4.0" },
                    { id: "9.5.0", label: "9.5.0" }
                ],
                enumDisallowUndefined: true,
                disabled: (general: General) =>
                    general.projectType != ProjectType.LVGL
            },
            {
                name: "zzxVersion",
                displayName: "zZX version",
                type: PropertyType.Enum,
                enumItems: [
                    { id: "1.0", label: "1.0" }
                ],
                enumDisallowUndefined: true,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType),
                defaultValue: "1.0"
            },
            {
                name: "zzxV3Version",
                displayName: _("zzx.v3.version", "zZX V3 version"),
                type: PropertyType.Enum,
                enumItems: [
                    { id: "1.0", label: "1.0" }
                ],
                enumDisallowUndefined: true,
                disabled: (general: General) =>
                    general.projectType !== ProjectType.ZZX_V3,
                defaultValue: "1.0"
            },
            {
                name: "zzxModel",
                displayName: _("settings.zzxModel", "Screen model"),
                type: PropertyType.Enum,
                enumItems: () =>
                    ZZX_MODELS.map(model => ({
                        id: model.id,
                        label: `${model.name}  ${zzxModelResolution(model)}`
                    })),
                // 不选型号 = 调试工程，分辨率可手改，所以这里允许空
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxBaudRate",
                displayName: _("settings.zzxBaudRate", "Device baud rate"),
                type: PropertyType.Enum,
                enumItems: ZZX_BAUD_OPTIONS.map(baud => ({
                    id: baud.toString(),
                    label: baud.toString()
                })),
                enumDisallowUndefined: true,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxBacklight",
                displayName: _("settings.zzxBacklight", "Default backlight (%)"),
                type: PropertyType.Number,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxTouchUpload",
                displayName: _("settings.zzxTouchUpload", "Send touch position to MCU"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                defaultValue: false,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxPageEventUpload",
                displayName: _("settings.zzxPageEventUpload", "Report page change to MCU"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                defaultValue: false,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxStartPage",
                displayName: _("settings.zzxStartPage", "Start page"),
                type: PropertyType.Enum,
                enumItems: (general: General) => {
                    const items: EnumItem[] = [
                        {
                            id: "",
                            label: _(
                                "settings.zzxStartPage.default",
                                "Default (smallest page address)"
                            )
                        },
                        {
                            id: "none",
                            label: _("settings.zzxStartPage.none", "No start page")
                        }
                    ];
                    let project: any;
                    try {
                        project = ProjectEditor.getProject(general);
                    } catch (err) {
                        return items;
                    }
                    for (const page of project?.userPages || []) {
                        const addr = zzxPageAddr(page);
                        if (addr === undefined) continue;
                        items.push({
                            id: String(addr),
                            label: `${page.name}  ${addr}`
                        });
                    }
                    return items;
                },
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxVersionMajor",
                displayName: _("settings.zzxVersionMajor", "Version (major)"),
                type: PropertyType.String,
                defaultValue: "01",
                propertyGridColumnComponent: ZzxVersionPartPropertyUI,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxVersionMinor",
                displayName: _("settings.zzxVersionMinor", "Version (minor)"),
                type: PropertyType.String,
                defaultValue: "00",
                propertyGridColumnComponent: ZzxVersionPartPropertyUI,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxProtocol",
                displayName: _("settings.zzxProtocol", "Command set"),
                type: PropertyType.Enum,
                enumItems: ZZX_PROTOCOL_IDS.map(id => ({
                    id: id,
                    label: zzxProtocolLabel(id)
                })),
                enumDisallowUndefined: true,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType)
            },
            {
                name: "zzxChecksum",
                displayName: _("settings.zzxChecksum", "Checksum"),
                type: PropertyType.Enum,
                enumItems: ZZX_CHECKSUM_IDS.map(id => ({
                    id: id,
                    label: zzxChecksumLabel(id)
                })),
                enumDisallowUndefined: true,
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType) ||
                    general.zzxProtocol == "M0"
            },
            {
                name: "zzxChecksumExpr",
                displayName: _("settings.zzxChecksumExpr", "Checksum expression"),
                type: PropertyType.String,
                formText: _(
                    "settings.zzxChecksumExpr.formText",
                    "Byte access b[i], sum(b[a..b]) and xor(b[a..b]) with operators, for example: xor(b[0..3]) + b[4]"
                ),
                disabled: (general: General) =>
                    !isZzxProjectType(general.projectType) ||
                    general.zzxProtocol == "M0" ||
                    general.zzxChecksum != "custom"
            },
            {
                name: "commandsDocFolder",
                displayName: (object: General) =>
                    getProject(object).scpi
                        ? "SCPI documentation folder"
                        : "Commands documentation folder",
                type: PropertyType.RelativeFolder,
                disabled: (object: IEezObject) => {
                    const project = getProject(object);
                    return !project.scpi && !project.instrumentCommands;
                }
            },
            {
                name: "masterProject",
                type: PropertyType.RelativeFile,
                fileFilters: [
                    { name: "ZZX Project", extensions: ["zzx-project", "eez-project"] },
                    { name: "All Files", extensions: ["*"] }
                ],
                disabled: (general: General) => {
                    return !(
                        general.projectType == ProjectType.RESOURCE ||
                        general.projectType == ProjectType.APPLET ||
                        general.projectType == ProjectType.FIRMWARE
                    );
                }
            },
            {
                name: "extensions",
                type: PropertyType.Array,
                typeClass: ExtensionDirective,
                defaultValue: [],
                partOfNavigation: false,
                enumerable: false,
                hideInPropertyGrid: true,
                formText:
                    "After adding an extension, you need to reload the project to see the changes. To reload the project select 'Reload Project' from the 'File' menu.",
                disabled: (general: General) =>
                    ProjectEditor.getProject(general).projectTypeTraits.isIEXT
            },
            {
                name: "imports",
                type: PropertyType.Array,
                typeClass: ImportDirective,
                defaultValue: [],
                hideInPropertyGrid: true,
                disabled: (general: General) => {
                    const project = getProject(general);
                    return (
                        !!project.masterProject ||
                        project.projectTypeTraits.isApplet ||
                        project.projectTypeTraits.isIEXT
                    );
                }
            },
            /*
            {
                name: "css",
                type: PropertyType.CSS
            },
            */
            {
                name: "displayWidth",
                displayName: _("settings.displayWidth", "Display width"),
                type: PropertyType.Number,
                // 选了型号的工程分辨率跟型号走：照样显示，只是不能改
                readOnlyInPropertyGrid: (general: General) =>
                    isZzxProjectType(general.projectType) &&
                    !!general.zzxModel,
                hideInPropertyGrid: (general: General) =>
                    !ProjectEditor.getProject(general).projectTypeTraits
                        .hasDisplaySizeProperty
            },
            {
                name: "displayHeight",
                displayName: _("settings.displayHeight", "Display height"),
                type: PropertyType.Number,
                readOnlyInPropertyGrid: (general: General) =>
                    isZzxProjectType(general.projectType) &&
                    !!general.zzxModel,
                hideInPropertyGrid: (general: General) =>
                    !ProjectEditor.getProject(general).projectTypeTraits
                        .hasDisplaySizeProperty
            },
            {
                name: "circularDisplay",
                displayName: _("settings.circularDisplay", "Circular display"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                disabled: isNotLVGLProject
            },
            {
                name: "displayBorderRadius",
                displayName: _("settings.displayBorderRadius", "Display border radius"),
                type: PropertyType.Number,
                disabled: (general: General) =>
                    isNotLVGLProject(general) || general.circularDisplay
            },
            {
                name: "darkTheme",
                displayName: _("settings.darkTheme", "Dark theme"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                disabled: isNotLVGLProject
            },
            {
                name: "colorBpp",
                displayName: _("settings.colorBpp", "Color BPP"),
                type: PropertyType.Enum,
                enumItems: [
                    { id: "16", label: "16 bit" },
                    { id: "32", label: "32 bit" }
                ],
                disabled: (general: General) => {
                    const project = getProject(general);
                    return !project.projectTypeTraits.isFirmware;
                }
            },
            {
                name: "bitmapColorFormat",
                displayName: _("settings.bitmapColorFormat", "Bitmap color format"),
                type: PropertyType.Enum,
                enumItems: [
                    { id: "RGB", label: "RGB" },
                    { id: "BGR", label: "BGR" }
                ],
                disabled: (general: General) => {
                    const project = getProject(general);
                    return !project.projectTypeTraits.isFirmware;
                }
            },
            {
                name: "flowSupport",
                displayName: _("settings.flowSupport", "Flow support"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                disabled: (general: General) => {
                    return (
                        general.projectType != ProjectType.FIRMWARE &&
                        general.projectType != ProjectType.FIRMWARE_MODULE &&
                        general.projectType != ProjectType.LVGL &&
                        !isZzxProjectType(general.projectType)
                    );
                }
            },
            {
                name: "hiddenWidgetLines",
                displayName: _("settings.hiddenWidgetLines", "Hidden widget lines"),
                type: PropertyType.Enum,
                enumItems: [
                    { id: "visible", label: _("settings.fullyVisible", "Fully visible") },
                    { id: "dimmed", label: _("settings.dimmed", "Dimmed") },
                    { id: "hidden", label: _("settings.hidden", "Hidden") }
                ],
                enumDisallowUndefined: true,
                disabled: (general: General) => {
                    return (
                        !general.flowSupport &&
                        general.projectType != ProjectType.DASHBOARD
                    );
                }
            },
            {
                name: "dimmedLinesOpacity",
                displayName: _("settings.dimmedLinesOpacity", "Dimmed lines opacity (%)"),
                type: PropertyType.Number,
                disabled: (general: General) => {
                    return (
                        (!general.flowSupport &&
                            general.projectType != ProjectType.DASHBOARD) ||
                        general.hiddenWidgetLines != "dimmed"
                    );
                }
            },
            {
                name: "embedBitmaps",
                displayName: _("settings.embedBitmaps", "Embed bitmaps inside zzx-project file"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true
            },
            {
                name: "embedFonts",
                displayName: _("settings.embedFonts", "Embed fonts inside zzx-project file"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                disabled: (general: General) => {
                    return general.projectType != ProjectType.LVGL;
                }
            },
            {
                name: "cacheFonts",
                displayName: _("settings.cacheFonts", "Cache font definitions"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true,
                disabled: (general: General) => {
                    return general.projectType != ProjectType.LVGL;
                }
            },
            {
                name: "defaultStyleForUserWidgetInEditor",
                displayName: _("settings.defaultStyleForUserWidgetInEditor", "Default style for user widget in editor"),
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "allStyles",
                disabled: isLVGLProject
            },
            {
                name: "title",
                displayName: _("settings.title", "Title"),
                type: PropertyType.String,
                disabled: isNotDashboardProject
            },
            {
                name: "icon",
                displayName: _("settings.icon", "Icon"),
                type: PropertyType.Image,
                embeddedImage: true,
                disabled: isNotDashboardProject
            },

            {
                name: "description",
                displayName: _("settings.description", "Description"),
                type: PropertyType.MultilineText
            },
            {
                name: "image",
                displayName: _("settings.image", "Image"),
                type: PropertyType.Image,
                embeddedImage: true
            },
            {
                name: "resourceFiles",
                type: PropertyType.Array,
                typeClass: ResourceFile,
                defaultValue: [],
                partOfNavigation: false,
                enumerable: false,
                disabled: (general: General) =>
                    general.projectType == ProjectType.IEXT
            }
        ],
        check: (general: General, messages: IMessage[]) => {
            if (isZzxProjectType(general.projectType)) {
                if (general.zzxChecksum == "custom" && !general.zzxChecksumExpr) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            "Checksum expression is not set",
                            getChildOfObject(general, "zzxChecksumExpr")
                        )
                    );
                }
            }

            if (general.masterProject) {
                const projectStore = getProjectStore(general);
                if (
                    !fileExistsSync(
                        projectStore.getAbsoluteFilePath(general.masterProject)
                    )
                ) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            "File doesn't exists",
                            getChildOfObject(general, "masterProject")
                        )
                    );
                }
            }

            const projectStore = getProjectStore(general);

            if (
                projectStore.projectTypeTraits.isFirmware &&
                projectStore.projectTypeTraits.hasFlowSupport
            ) {
                if (general.displayWidth < 1 || general.displayWidth > 1280) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Display width must be between 1 and 1280 `,
                            getChildOfObject(general, "displayWidth")
                        )
                    );
                }

                if (general.displayHeight < 1 || general.displayHeight > 1280) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Display height must be between 1 and 1280 `,
                            getChildOfObject(general, "displayHeight")
                        )
                    );
                }
            }
        },
        beforeLoadHook(object: IEezObject, jsObject: any) {
            if (!jsObject.projectType) {
                if (jsObject.projectVersion === "v1") {
                    jsObject.projectType = ProjectType.FIRMWARE;
                } else {
                    if (!jsObject.projectVersion) {
                        jsObject.projectVersion = "v3";
                    }

                    if (jsObject.masterProject) {
                        jsObject.projectType = ProjectType.RESOURCE;
                    } else if (jsObject.namespace) {
                        jsObject.projectType = ProjectType.FIRMWARE_MODULE;
                    } else {
                        jsObject.projectType = ProjectType.FIRMWARE;
                    }
                }
            } else {
                if (jsObject.projectType == "master") {
                    jsObject.projectType = ProjectType.FIRMWARE;
                }
            }

            if (jsObject.projectType == "firmware") {
                if (jsObject.displayWidth == undefined) {
                    jsObject.displayWidth = 480;
                }

                if (jsObject.displayHeight == undefined) {
                    jsObject.displayHeight = 272;
                }
            }

            if (jsObject.projectType == "lvgl") {
                if (jsObject.lvglVersion == undefined) {
                    jsObject.lvglVersion = "8.4.0";
                }
                if (jsObject.lvglVersion == "8.3") {
                    jsObject.lvglVersion = "8.4.0";
                } else if (jsObject.lvglVersion == "9.0") {
                    jsObject.lvglVersion = "9.2.2";
                }
            }

            if (jsObject.colorBpp == undefined) {
                jsObject.colorBpp = "16";
            }

            if (jsObject.colorFormat != undefined) {
                jsObject.bitmapColorFormat = jsObject.colorFormat;
            }
            if (jsObject.bitmapColorFormat == undefined) {
                if (
                    jsObject.projectType == ProjectType.FIRMWARE ||
                    jsObject.projectType == ProjectType.FIRMWARE_MODULE ||
                    jsObject.projectType == ProjectType.RESOURCE ||
                    jsObject.projectType == ProjectType.APPLET
                ) {
                    jsObject.bitmapColorFormat = jsObject.flowSupport ? "RGB" : "BGR";
                } else if (jsObject.projectType == ProjectType.LVGL) {
                    jsObject.bitmapColorFormat = "BGR";
                } else {
                    jsObject.bitmapColorFormat = "RGB";
                }
            }

            // MIGRATION TO LOW RES
            if ((window as any).__eezProjectMigration) {
                jsObject.displayWidth =
                    __eezProjectMigration.displayTargetWidth;
                jsObject.displayHeight =
                    __eezProjectMigration.displayTargetHeight;
            }

            if (jsObject.commandsDocFolder == undefined) {
                jsObject.commandsDocFolder = jsObject.scpiDocFolder;
            }

            if (
                jsObject.projectType == ProjectType.IEXT ||
                jsObject.projectType == ProjectType.FIRMWARE
            ) {
                if (jsObject.commandsProtocol == undefined) {
                    jsObject.commandsProtocol = "SCPI";
                }
            }

            if (jsObject.displayBorderRadius == undefined) {
                jsObject.displayBorderRadius = 0;
            }

            if (jsObject.hiddenWidgetLines == undefined) {
                jsObject.hiddenWidgetLines = "dimmed";
            }

            if (jsObject.dimmedLinesOpacity == undefined) {
                jsObject.dimmedLinesOpacity = "20";
            }

            if (jsObject.embedBitmaps == undefined) {
                jsObject.embedBitmaps = true;
            }

            if (jsObject.embedFonts == undefined) {
                jsObject.embedFonts = true;
            }

            if (jsObject.cacheFonts == undefined) {
                jsObject.cacheFonts = false;
            }

            if (isZzxProjectType(jsObject.projectType)) {
                // zzxModel 不补默认值：没选型号的是调试工程，分辨率要能手动改
                if (!jsObject.zzxBaudRate) {
                    jsObject.zzxBaudRate = "115200";
                }
                if (jsObject.zzxBacklight == undefined) {
                    jsObject.zzxBacklight = 100;
                }
                jsObject.zzxVersionMajor = normalizeZzxVersionPart(
                    jsObject.zzxVersionMajor,
                    "01"
                );
                jsObject.zzxVersionMinor = normalizeZzxVersionPart(
                    jsObject.zzxVersionMinor,
                    "00"
                );
                if (!jsObject.zzxProtocol) {
                    jsObject.zzxProtocol = "Z2";
                }

                if (jsObject.zzxTouchUpload == undefined) {
                    jsObject.zzxTouchUpload = false;
                }
                if (jsObject.zzxPageEventUpload == undefined) {
                    jsObject.zzxPageEventUpload = false;
                }

                // 老工程没有校验字段，按档位默认值补齐
                if (!jsObject.zzxChecksum) {
                    jsObject.zzxChecksum = zzxChecksumDefaults(jsObject.zzxProtocol);
                }
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        // makeEditable 早于 beforeLoadHook，字段还不存在，先建位再 makeObservable
        (this as any).zzxModel = undefined;
        (this as any).zzxBaudRate = undefined;
        (this as any).zzxBacklight = undefined;
        (this as any).zzxVersionMajor = undefined;
        (this as any).zzxVersionMinor = undefined;
        (this as any).zzxProtocol = undefined;
        (this as any).zzxChecksum = undefined;
        (this as any).zzxChecksumExpr = undefined;
        (this as any).zzxTouchUpload = undefined;
        (this as any).zzxPageEventUpload = undefined;
        (this as any).zzxStartPage = undefined;

        makeObservable(this, {
            projectVersion: observable,
            projectType: observable,
            lvglVersion: observable,
            zzxModel: observable,
            zzxBaudRate: observable,
            zzxBacklight: observable,
            zzxVersionMajor: observable,
            zzxVersionMinor: observable,
            zzxProtocol: observable,
            zzxChecksum: observable,
            zzxChecksumExpr: observable,
            zzxTouchUpload: observable,
            zzxPageEventUpload: observable,
            zzxStartPage: observable,
            commandsDocFolder: observable,
            masterProject: observable,
            extensions: observable,
            imports: observable,
            flowSupport: observable,
            displayWidth: observable,
            displayHeight: observable,
            circularDisplay: observable,
            displayBorderRadius: observable,
            darkTheme: observable,
            colorBpp: observable,
            bitmapColorFormat: observable,
            description: observable,
            image: observable,
            keywords: observable,
            targetPlatform: observable,
            targetPlatformLink: observable,
            author: observable,
            authorLink: observable,
            minStudioVersion: observable,
            resourceFiles: observable,
            commandsProtocol: observable,
            hiddenWidgetLines: observable,
            dimmedLinesOpacity: observable,
            embedBitmaps: observable,
            embedFonts: observable,
            cacheFonts: observable,
            defaultStyleForUserWidgetInEditor: observable
        });
    }
}

registerClass("General", General);

////////////////////////////////////////////////////////////////////////////////

export class Settings extends EezObject {
    general: General;
    build: Build;

    static classInfo: ClassInfo = {
        label: () => "Settings",
        properties: [
            {
                name: "general",
                type: PropertyType.Object,
                typeClass: General,
                hideInPropertyGrid: true
            },
            {
                name: "build",
                type: PropertyType.Object,
                typeClass: Build,
                hideInPropertyGrid: true,
                enumerable: false
            }
        ],
        hideInProperties: true,
        icon: "material:settings"
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            general: observable,
            build: observable
        });
    }
}

registerClass("Settings", Settings);

////////////////////////////////////////////////////////////////////////////////

let projectClassInfo: ClassInfo;
let numProjectFeatures = 0;
let builtinProjectProperties: PropertyInfo[];
let projectProperties: PropertyInfo[] = [];

function getProjectClassInfo() {
    if (!projectClassInfo) {
        builtinProjectProperties = [
            {
                name: "settings",
                type: PropertyType.Object,
                typeClass: Settings,
                hideInPropertyGrid: true
            },
            {
                name: "colors",
                type: PropertyType.Array,
                typeClass: Color,
                hideInPropertyGrid: true
            },
            {
                name: "themes",
                type: PropertyType.Array,
                typeClass: Theme,
                hideInPropertyGrid: true
            },
            {
                name: "themesVersion",
                type: PropertyType.Number,
                hideInPropertyGrid: true
            }
        ];

        projectClassInfo = {
            label: () => "Project",
            properties: projectProperties,
            beforeLoadHook: (project: Project, projectJs: any) => {
                // 老工程没有自定义指令集合，补一个空的
                if (projectJs.zzxCommands == undefined) {
                    projectJs.zzxCommands = { commands: [] };
                }

                // lvglStyles / lvglGroups 必须是对象，外部生成的文件可能写成数组
                if (Array.isArray(projectJs.lvglStyles)) {
                    projectJs.lvglStyles = { styles: [], defaultStyles: {} };
                } else if (projectJs.lvglStyles) {
                    if (!projectJs.lvglStyles.styles) {
                        projectJs.lvglStyles.styles = [];
                    }
                    if (!projectJs.lvglStyles.defaultStyles) {
                        projectJs.lvglStyles.defaultStyles = {};
                    }
                }
                if (Array.isArray(projectJs.lvglGroups)) {
                    projectJs.lvglGroups = { groups: [] };
                } else if (projectJs.lvglGroups) {
                    if (!projectJs.lvglGroups.groups) {
                        projectJs.lvglGroups.groups = [];
                    }
                }

                if (
                    projectJs.settings.general.projectType == ProjectType.LVGL
                ) {
                    if (projectJs.themesVersion == undefined) {
                        projectJs.themesVersion = 1;
                        projectJs.themes = [{ name: "Default" }];
                        projectJs.colors = [];
                    }

                    delete projectJs.styles;
                    delete projectJs.texts;

                    if (!projectJs.lvglGroups) {
                        projectJs.lvglGroups = {};
                    }

                    if (!projectJs.lvglGroups.groups) {
                        projectJs.lvglGroups.groups = [];
                    }
                }

                if (projectJs.data) {
                    projectJs.globalVariables = projectJs.data;
                    delete projectJs.data;
                }

                if (projectJs.globalVariables) {
                    projectJs.variables = {
                        globalVariables: projectJs.globalVariables,
                        structures: []
                    };
                    delete projectJs.globalVariables;
                }

                if (projectJs.variables) {
                    if (!projectJs.variables.enums) {
                        projectJs.variables.enums = [];
                    }

                    const enums = projectJs.variables.enums as {
                        name: string;
                        members: {
                            name: string;
                            value: number;
                        }[];
                    }[];

                    for (const globalVariable of projectJs.variables
                        .globalVariables) {
                        if (globalVariable.enumItems) {
                            try {
                                const enumItems = JSON.parse(
                                    globalVariable.enumItems
                                );

                                if (isArray(enumItems)) {
                                    const prefix = pascalCase(
                                        globalVariable.name
                                    );
                                    let name = prefix;

                                    let i = 0;
                                    while (true) {
                                        if (
                                            !enums.find(
                                                enumItem =>
                                                    enumItem.name == name
                                            )
                                        ) {
                                            break;
                                        }
                                        name = prefix + i++;
                                    }

                                    const members = enumItems.map(
                                        (name: string, value: number) => ({
                                            name,
                                            value
                                        })
                                    );

                                    enums.push({
                                        name,
                                        members
                                    });

                                    globalVariable.enum = name;
                                } else {
                                    globalVariable.enum =
                                        globalVariable.enumItems;
                                }
                            } catch (err) {
                                globalVariable.enum = globalVariable.enumItems;
                            }
                            delete globalVariable.enumItems;
                        }
                    }
                }

                if (projectJs.gui) {
                    Object.assign(projectJs, projectJs.gui);
                    delete projectJs.gui;
                }

                if (projectJs.pages) {
                    projectJs.userPages = projectJs.pages.filter(
                        (page: any) =>
                            !(
                                page.isUsedAsCustomWidget ||
                                page.isUsedAsUserWidget
                            )
                    );

                    projectJs.userWidgets = projectJs.pages.filter(
                        (page: any) =>
                            page.isUsedAsCustomWidget || page.isUsedAsUserWidget
                    );

                    delete projectJs.pages;
                }

                if (projectJs.styles) {
                    const rootStyles = [];
                    for (const style1 of projectJs.styles) {
                        if (!style1.childStyles) {
                            style1.childStyles = [];
                        }

                        if (style1.inheritFrom) {
                            let found = false;
                            for (const style2 of projectJs.styles) {
                                if (style2.name == style1.inheritFrom) {
                                    if (!style2.childStyles) {
                                        style2.childStyles = [style1];
                                    } else {
                                        style2.childStyles.push(style1);
                                    }
                                    found = true;
                                    break;
                                }
                            }
                            if (!found) {
                                style1.useStyle = style1.inheritFrom;
                                rootStyles.push(style1);
                            }
                            delete style1.inheritFrom;
                        } else {
                            rootStyles.push(style1);
                        }
                    }
                    projectJs.styles = rootStyles;
                }

                if (projectJs.settings.general.css) {
                    let ast;

                    try {
                        ast = css.parse(projectJs.settings.general.css);

                        if (ast.stylesheet) {
                            const rules = [];
                            for (const stylesheetRule of ast.stylesheet.rules) {
                                if (stylesheetRule.type == "rule") {
                                    const rule = stylesheetRule as css.Rule;
                                    if (rule.selectors) {
                                        let declarations = "";
                                        rule.declarations?.forEach(
                                            declarationOrComment => {
                                                if (
                                                    declarationOrComment.type ==
                                                    "declaration"
                                                ) {
                                                    const declaration =
                                                        declarationOrComment as css.Declaration;
                                                    declarations += `${declaration.property}: ${declaration.value};\n`;
                                                }
                                            }
                                        );

                                        if (!projectJs.styles) {
                                            projectJs.styles = [
                                                {
                                                    name: "default"
                                                }
                                            ];
                                        }

                                        for (const selector of rule.selectors) {
                                            const parts = selector.split(/\s+/);

                                            let styleName = parts[0];
                                            if (styleName.startsWith(".")) {
                                                styleName = styleName.slice(1);
                                            }

                                            const style = projectJs.styles.find(
                                                (style: any) =>
                                                    style.name == styleName
                                            );

                                            let css;
                                            if (parts.length > 1) {
                                                css = `${parts
                                                    .slice(1)
                                                    .join(
                                                        ""
                                                    )} { ${declarations} }`;
                                            } else {
                                                css = declarations;
                                            }

                                            if (style) {
                                                if (style.css) {
                                                    style.css += "\n" + css;
                                                } else {
                                                    style.css += css;
                                                }
                                            } else {
                                                projectJs.styles.push({
                                                    name: styleName,
                                                    css: declarations
                                                });
                                            }
                                        }
                                        continue;
                                    }
                                }

                                rules.push(stylesheetRule);
                            }
                            ast.stylesheet.rules = rules;
                        }

                        //console.log(ast);
                        //projectJs.settings.general.css = css.stringify(ast);
                    } catch (err) {
                        console.error(err);
                    }

                    delete projectJs.settings.general.css;
                }
            }
        };
    }

    let projectFeatures = ProjectEditor.extensions;
    if (numProjectFeatures != projectFeatures.length) {
        numProjectFeatures = projectFeatures.length;

        let projectFeatureProperties = projectFeatures.map(projectFeature => {
            return {
                name: projectFeature.key,
                displayName: projectFeature.displayName,
                type: projectFeature.type,
                typeClass: projectFeature.typeClass,
                isOptional: (project: Project) => {
                    if (
                        project.settings.general.projectType == ProjectType.LVGL
                    ) {
                        if (
                            projectFeature.key == "fonts" ||
                            projectFeature.key == "bitmaps" ||
                            projectFeature.key == "lvglStyles" ||
                            projectFeature.key == "lvglGroups"
                        ) {
                            return true;
                        }
                        if (
                            projectFeature.key == "styles" ||
                            projectFeature.key == "texts" ||
                            projectFeature.key == "micropython" ||
                            projectFeature.key == "extensionDefinitions" ||
                            projectFeature.key == "scpi" ||
                            projectFeature.key == "instrumentCommands" ||
                            projectFeature.key == "shortcuts"
                        ) {
                            return true;
                        }
                    } else {
                        if (
                            projectFeature.key == "lvglStyles" ||
                            projectFeature.key == "lvglGroups"
                        ) {
                            return true;
                        }
                    }
                    return !projectFeature.mandatory;
                },
                hideInPropertyGrid: true,
                check: (object: IEezObject, messages: IMessage[]) => {
                    if (projectFeature.check) {
                        projectFeature.check(
                            getProjectStore(object),
                            object,
                            messages
                        );
                    }
                },
                enumerable: projectFeature.enumerable
            } as PropertyInfo;
        });

        projectProperties.splice(
            0,
            projectProperties.length,
            ...builtinProjectProperties.concat(projectFeatureProperties)
        );
    }

    return projectClassInfo;
}

export class Project extends EezObject {
    _store!: ProjectStore;
    _isReadOnly: boolean = false;
    _isDashboardBuild: boolean = false;
    _fullyLoaded = false;
    _assets = new Assets(this);

    settings: Settings;
    variables: ProjectVariables;
    actions: Action[];
    userPages: Page[];
    userWidgets: Page[];
    styles: Style[];
    lvglStyles: LVGLStyles;
    lvglGroups: LVGLGroups;
    bitmaps: Bitmap[];
    fonts: Font[];
    texts: Texts;
    readme: Readme;
    scpi: Scpi;
    instrumentCommands: InstrumentCommands;
    shortcuts: Shortcuts;
    micropython: MicroPython;
    extensionDefinitions: ExtensionDefinition[];
    changes: Changes;
    zzxCommands: ZzxCommands;

    colors: Color[];
    themes: Theme[];
    themesVersion: number;

    constructor() {
        super();

        makeObservable(this, {
            _themeColors: observable,
            pages: computed,
            projectName: computed,
            importDirective: computed,
            masterProject: computed({ keepAlive: true }),
            allGlobalVariables: computed({ keepAlive: true }),
            allVisibleGlobalVariables: computed({ keepAlive: true }),
            importAsList: computed({ keepAlive: true }),
            colorToIndexMap: computed,
            buildColors: computed({ keepAlive: true }),
            projectTypeTraits: computed,
            _objectsMap: computed,
            missingExtensions: computed,
            allStyles: computed,
            allLvglStyles: computed
        });
    }

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            _fullyLoaded: observable,
            settings: observable,
            variables: observable,
            actions: observable,
            userPages: observable,
            userWidgets: observable,
            styles: observable,
            lvglStyles: observable,
            lvglGroups: observable,
            fonts: observable,
            texts: observable,
            readme: observable,
            bitmaps: observable,
            scpi: observable,
            instrumentCommands: observable,
            shortcuts: observable,
            micropython: observable,
            extensionDefinitions: observable,
            changes: observable,
            zzxCommands: observable,
            colors: observable,
            themes: observable,

            setThemeColor: action
        });
    }

    get _objectsMap() {
        const objectsMap = new Map<string, EezObject>();

        for (const object of visitObjects(this)) {
            if (object instanceof EezObject) {
                objectsMap.set(object.objID, object);
            }
        }

        return objectsMap;
    }

    get pages() {
        return [...this.userPages, ...this.userWidgets];
    }

    get projectTypeTraits() {
        return createProjectTypeTraits(this);
    }

    get projectName() {
        if (this._store.project === this) {
            return this._store.filePath
                ? getFileNameWithoutExtension(this._store.filePath)
                : "<current project>";
        }

        if (this.importDirective) {
            return getFileNameWithoutExtension(
                this._store.getAbsoluteFilePath(
                    this.importDirective.projectFilePath
                )
            );
        }

        if (this._store.project.masterProject == this) {
            return getFileNameWithoutExtension(
                this._store.project.settings.general.masterProject
            );
        }

        throw "unknown project";
    }

    get importDirective() {
        return this._store.project.settings.general.imports.find(
            importDirective => importDirective.project === this
        );
    }

    static get classInfo(): ClassInfo {
        return getProjectClassInfo();
    }

    get masterProject(): Project | undefined {
        return this._store.openProjectsManager.getMasterProject(this);
    }

    get allGlobalVariables() {
        let allVariables = [];

        for (const project of this._store.openProjectsManager.projects) {
            if (project.variables) {
                allVariables.push(...project.variables.globalVariables);
            }
        }

        if (this.masterProject) {
            if (this.masterProject.variables) {
                for (const variable of this.masterProject.variables
                    .globalVariables) {
                    if (variable.id != undefined) {
                        allVariables.push(variable);
                    }
                }
            }
        }

        return allVariables;
    }

    get allVisibleGlobalVariables() {
        let allVariables = this.variables
            ? [...this.variables.globalVariables]
            : [];
        for (const importDirective of this.settings.general.imports) {
            if (importDirective.project) {
                allVariables.push(
                    ...importDirective.project.variables.globalVariables
                );
            }
        }
        if (this.masterProject) {
            if (this.masterProject.variables) {
                for (const variable of this.masterProject.variables
                    .globalVariables) {
                    if (variable.id != undefined) {
                        allVariables.push(variable);
                    }
                }
            }
        }
        return allVariables;
    }

    get importAsList() {
        return this.settings.general.imports
            .filter(importDirective => !!importDirective.importAs)
            .map(importDirective => importDirective.importAs);
    }

    get allActions() {
        let allActions = this.actions;
        for (const importDirective of this.settings.general.imports) {
            if (importDirective.project) {
                allActions.push(...importDirective.project.actions);
            }
        }
        return allActions;
    }

    _themeColors = new Map<string, string>();

    getThemeColor(themeId: string, colorId: string) {
        return this._themeColors.get(themeId + colorId) || "#000000";
    }

    setThemeColor(themeId: string, colorId: string, color: string) {
        this._themeColors.set(themeId + colorId, color);
    }

    get colorToIndexMap() {
        const map = new Map<String, number>();
        this.colors.forEach((color, i) => map.set(color.name, i));
        return map;
    }

    get buildColors() {
        const colors: Color[] = [];

        const projectWithThemes = getProjectWithThemes(this._store);

        for (const color of projectWithThemes.colors) {
            const id = color.id;
            if (id != undefined) {
                colors[id] = color;
            }
        }

        for (const color of projectWithThemes.colors) {
            const id = color.id;
            if (id == undefined) {
                let j;
                for (j = 0; j < colors.length; j++) {
                    if (colors[j] == undefined) {
                        colors[j] = color;
                        break;
                    }
                }
                if (j == colors.length) {
                    colors.push(color);
                }
            }
        }

        for (let i = 0; i < colors.length; i++) {
            if (!colors[i]) {
                for (let j = 0; j < colors.length; j++) {
                    if (colors[j]) {
                        colors[i] = colors[j];
                        break;
                    }
                }
            }
        }

        return colors;
    }

    toColorBpp(colorStr: string) {
        if (this.projectTypeTraits.isFirmware && this.settings.general.colorBpp == "16") {
            return to16bitsColor(colorStr);
        } else {
            return colorStr;
        }
    }

    enableTabs(projectType?: ProjectType, flowSupport?: boolean) {
        function enableTab(
            layoutModel: FlexLayout.Model,
            tabId: string,
            tabJson: FlexLayout.IJsonTabNode,
            addNextToTabId: string,
            enabled: boolean
        ) {
            if (enabled) {
                if (!layoutModel.getNodeById(tabId)) {
                    const addNexToTab = layoutModel.getNodeById(
                        addNextToTabId
                    ) as FlexLayout.TabNode;

                    if (addNexToTab) {
                        layoutModel.doAction(
                            FlexLayout.Actions.addNode(
                                tabJson,
                                addNexToTab.getParent()!.getId(),
                                FlexLayout.DockLocation.CENTER,
                                -1,
                                false
                            )
                        );
                    }
                }
            } else {
                layoutModel.doAction(FlexLayout.Actions.deleteTab(tabId));
            }
        }

        function enableTabOnBorder(
            layoutModel: FlexLayout.Model,
            tabId: string,
            tabJson: FlexLayout.IJsonTabNode,
            borderLocation: FlexLayout.DockLocation,
            enabled: boolean
        ) {
            if (enabled) {
                if (!layoutModel.getNodeById(tabId)) {
                    const borderNode = layoutModel
                        .getBorderSet()
                        .getBorders()
                        .find(border => border.getLocation() == borderLocation);

                    if (borderNode) {
                        layoutModel.doAction(
                            FlexLayout.Actions.addNode(
                                tabJson,
                                borderNode.getId(),
                                FlexLayout.DockLocation.CENTER,
                                -1,
                                false
                            )
                        );
                    }
                }
            } else {
                layoutModel.doAction(FlexLayout.Actions.deleteTab(tabId));
            }
        }

        if (projectType == undefined) {
            projectType = this.settings.general.projectType;
        }

        if (flowSupport == undefined) {
            flowSupport =
                this.projectTypeTraits.hasFlowSupport &&
                !this.projectTypeTraits.isIEXT;
        }

        // ZZX：用户控件模板列在「页面」右边的标签里，同一个 tabset 一次只显示一个
        if (isZzxProjectType(projectType)) {
            enableTab(
                this._store.layoutModels.rootEditor,
                LayoutModels.USER_WIDGETS_TAB_ID,
                LayoutModels.WIDGETS_TAB,
                LayoutModels.PAGES_TAB_ID,
                true
            );
        }

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.STYLES_TAB_ID,
            LayoutModels.STYLES_TAB,
            FlexLayout.DockLocation.RIGHT,
            this.styles != undefined || this.lvglStyles != undefined
        );

        // zZX 家族没有分组与断点：右侧这两个标签不显示
        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.LVGL_GROUPS_TAB_ID,
            LayoutModels.LVGL_GROUPS_TAB,
            FlexLayout.DockLocation.RIGHT,
            this.lvglGroups != undefined && !isZzxProjectType(projectType)
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.FONTS_TAB_ID,
            LayoutModels.FONTS_TAB,
            FlexLayout.DockLocation.RIGHT,
            this.fonts != undefined
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.BITMAPS_TAB_ID,
            LayoutModels.BITMAPS_TAB,
            FlexLayout.DockLocation.RIGHT,
            this.bitmaps != undefined
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.THEMES_TAB_ID,
            LayoutModels.THEMES_TAB,
            FlexLayout.DockLocation.RIGHT,
            true //!this.projectTypeTraits.isLVGL
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.TEXTS_TAB_ID,
            LayoutModels.TEXTS_TAB,
            FlexLayout.DockLocation.LEFT,
            this.texts != undefined
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.SCPI_TAB_ID,
            LayoutModels.SCPI_TAB,
            FlexLayout.DockLocation.LEFT,
            this.scpi != undefined
        );
        enableTabOnBorder(
            this._store.layoutModels.rootEditorForIEXT,
            LayoutModels.SCPI_TAB_ID,
            LayoutModels.SCPI_TAB,
            FlexLayout.DockLocation.LEFT,
            this.scpi != undefined
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.INSTRUMENT_COMMANDS_TAB_ID,
            LayoutModels.INSTRUMENT_COMMANDS_TAB,
            FlexLayout.DockLocation.LEFT,
            this.instrumentCommands != undefined
        );
        enableTabOnBorder(
            this._store.layoutModels.rootEditorForIEXT,
            LayoutModels.INSTRUMENT_COMMANDS_TAB_ID,
            LayoutModels.INSTRUMENT_COMMANDS_TAB,
            FlexLayout.DockLocation.LEFT,
            this.instrumentCommands != undefined
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.EXTENSION_DEFINITIONS_TAB_ID,
            LayoutModels.EXTENSION_DEFINITIONS_TAB,
            FlexLayout.DockLocation.LEFT,
            this.extensionDefinitions != undefined
        );

        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.CHANGES_TAB_ID,
            LayoutModels.CHANGES_TAB,
            FlexLayout.DockLocation.LEFT,
            this.changes != undefined
        );
        enableTabOnBorder(
            this._store.layoutModels.rootEditorForIEXT,
            LayoutModels.CHANGES_TAB_ID,
            LayoutModels.CHANGES_TAB,
            FlexLayout.DockLocation.LEFT,
            this.changes != undefined
        );

        enableTab(
            this._store.layoutModels.rootEditor,
            LayoutModels.BREAKPOINTS_TAB_ID,
            LayoutModels.BREAKPOINTS_TAB,
            LayoutModels.COMPONENTS_PALETTE_TAB_ID,
            flowSupport && !isZzxProjectType(projectType)
        );

        enableTab(
            this._store.layoutModels.rootEditor,
            LayoutModels.COMPONENTS_PALETTE_TAB_ID,
            LayoutModels.COMPONENTS_PALETTE_TAB,
            LayoutModels.PROPERTIES_TAB_ID,
            settingsController.showComponentsPaletteInProjectEditor
        );

        // ZZX：自定义指令放在右侧标签条最后
        // 条件只看工程类型：zzxCommands 在工程加载完才有值，早期判断会把 tab 删掉
        enableTabOnBorder(
            this._store.layoutModels.rootEditor,
            LayoutModels.ZZX_COMMANDS_TAB_ID,
            LayoutModels.ZZX_COMMANDS_TAB,
            FlexLayout.DockLocation.RIGHT,
            isZzxProjectType(projectType)
        );
    }

    get missingExtensions() {
        return this.settings.general.extensions.filter(
            extension => !extension.isInstalled
        );
    }

    get allStyles() {
        const styles: Style[] = [];

        function addStyles(style: Style) {
            styles.push(style);
            for (const childStyle of style.childStyles) {
                addStyles(childStyle);
            }
        }

        if (this.styles) {
            for (const style of this.styles) {
                addStyles(style);
            }
        }

        return styles;
    }

    get allLvglStyles() {
        const lvglStyles: LVGLStyle[] = [];

        function addStyles(style: LVGLStyle) {
            lvglStyles.push(style);
            for (const childStyle of style.childStyles) {
                addStyles(childStyle);
            }
        }

        if (this.lvglStyles) {
            for (const style of this.lvglStyles.styles) {
                addStyles(style);
            }
        }

        return lvglStyles;
    }
}

registerClass("Project", Project);

////////////////////////////////////////////////////////////////////////////////
