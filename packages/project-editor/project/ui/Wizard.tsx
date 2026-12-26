import { dialog, getCurrentWindow } from "@electron/remote";
import fs from "fs";
import { rmdir } from "fs/promises";
import path from "path";
import React from "react";
import ReactDOM from "react-dom";
import { SimpleGitProgressEvent } from "simple-git";
import classNames from "classnames";
import {
    action,
    reaction,
    observable,
    runInAction,
    makeObservable,
    computed,
    IReactionDisposer,
    IObservableValue,
    autorun
} from "mobx";
import { observer } from "mobx-react";

import {
    getHomePath,
    readJsObjectFromFile
} from "eez-studio-shared/util-electron";
import { stringCompare } from "eez-studio-shared/string";
import {
    DEFAULT_PROJECTS_FOLDER,
    migrateProjectsFolder,
    PROJECT_FILE_EXTENSION
} from "eez-studio-shared/project-file";
import { _ } from "eez-studio-shared/i18n";

import { showDialog } from "eez-studio-ui/dialog";
import { Loader } from "eez-studio-ui/loader";
import { ITreeNode, Tree } from "eez-studio-ui/tree";
import { SearchInput } from "eez-studio-ui/search-input";
import { Icon } from "eez-studio-ui/icon";

import { openProject } from "home/tabs-store";

import {
    LVGL_PROJECT_ICON,
    LVGL_WITH_FLOW_PROJECT_ICON
} from "project-editor/ui-components/icons";
import {
    ZEX_ICON_INTERFACE,
    ZEX_ICON_PIXEL_STREAM
} from "project-editor/zex/project-icons";
import { examplesCatalog } from "project-editor/store/examples-catalog";
import { ZEX_ICON_MODEL } from "project-editor/zex/action-icons";
import {
    ZEX_MODELS,
    ZEX_TIERS,
    zexModelById,
    zexModelResolution,
    zexModelsOfTier,
    zexTierFolderId,
    zexTierIdFromFolder,
    zexTierName
} from "project-editor/zex/model-catalog";

import {
    LVGLVersion,
    PROJECT_TYPE_NAMES,
    ProjectType
} from "project-editor/project/project";
import { ButtonAction } from "eez-studio-ui/action";
import { compareVersions } from "eez-studio-shared/util";

// from https://envox.eu/gitea
interface TemplateProject {
    clone_url: string;
    html_url: string;

    full_name: string;
    name: string;

    _image_url: string;

    _projectType: string;
    _description: string;
    _keywords?: string;
    _displayWidth?: number;
    _displayHeight?: number;
    _targetPlatform?: string;
    _targetPlatformLink?: string;
}

export interface ExampleProject {
    repository: string;
    eezProjectPath: string;
    folder: string;
    projectName: string;

    projectType: string;
    description: string;
    image: string;
    keywords: string;
    displayWidth?: number;
    displayHeight?: number;
    targetPlatform?: string;
    targetPlatformLink?: string;
    author?: string;
    authorLink?: string;
    minStudioVersion?: string;
    resourceFiles: string[];
}

interface IProjectType {
    id: string;

    repository?: string;
    eezProjectPath?: string;
    folder?: string;

    projectName: string;
    defaultProjectName?: string;

    projectType: string;
    description: string;
    image: React.ReactNode;
    keywords?: string;
    displayWidth?: number;
    displayHeight?: number;
    targetPlatform?: string;
    targetPlatformLink?: string;
    language?: string;
    resourceFiles?: string[];
    projectFileUrl?:
        | string
        | { "8.4.0": string; "9.2.2": string; "9.3.0": string; "9.4.0": string; "9.5.0": string; };

    author?: string;
    authorLink?: string;
}

// Helper function to get local path for bundled templates
// For ZEX, templates are bundled at build/project-editor/templates/ — no network needed.
function getTemplatePathOrUrl(relativePath: string): string {
    // __dirname for Wizard.js is build/project-editor/project/ui/
    // templates/ is at build/project-editor/templates/ (two levels up from project/ui/)
    return path.join(
        __dirname + "/../..",
        "templates",
        relativePath.replace(/^templates\//, "")
    );
}

// Load a template file from the local file system
async function loadTemplateFile(
    filePath: string,
    resultType: "json" | "buffer"
): Promise<any> {
    if (resultType === "json") {
        return readJsObjectFromFile(filePath);
    } else {
        return fs.promises.readFile(filePath);
    }
}

const SAVED_OPTIONS_VERSION = 12;

/** zEX V3 的控件类名带 V3 中缀：模板里的 Zex*Widget 全部换成 ZexV3*Widget */
function rewriteZexV3WidgetTypes(node: any) {
    if (node == null || typeof node != "object") {
        return;
    }

    if (Array.isArray(node)) {
        node.forEach(rewriteZexV3WidgetTypes);
        return;
    }

    for (const key of Object.keys(node)) {
        const value = node[key];

        if (
            typeof value == "string" &&
            value.startsWith("Zex") &&
            !value.startsWith("ZexV3")
        ) {
            // "Zex" 是前缀：ZexScreenWidget → ZexV3ScreenWidget
            node[key] = "ZexV3" + value.substring(3);
        } else {
            rewriteZexV3WidgetTypes(value);
        }
    }
}

// ZEX Studio: 暂时隐藏 LVGL 工程入口（代码保留，把这行改回 true 即恢复）
const SHOW_LVGL_PROJECT_TYPES = false;

enum SaveOptionsFlags {
    All,
    View
}

export class WizardModel {
    section: "templates" | "examples" = "templates";
    folder: string | undefined = "_allTemplates";
    type: string | undefined = ProjectType.ZEX;

    static makeTemplatesWizardModel() {
        const wizardModel = new WizardModel();

        wizardModel.section = "templates";
        wizardModel.folder = "_allTemplates";
        wizardModel.type = ProjectType.ZEX;

        wizardModel.location = getHomePath(DEFAULT_PROJECTS_FOLDER);

        return wizardModel;
    }

    static makeExamplesWizardModel() {
        const wizardModel = new WizardModel();

        wizardModel.section = "examples";
        wizardModel.folder = "_allExamples";
        wizardModel.type = undefined;

        wizardModel.location = getHomePath(
            DEFAULT_PROJECTS_FOLDER + path.sep + "examples"
        );

        return wizardModel;
    }

    _name: string | undefined;
    get name() {
        return this._name;
    }
    set name(value: string | undefined) {
        runInAction(() => {
            this._name = value;
        });
    }

    nameError: string | undefined;

    location: string | undefined = getHomePath(DEFAULT_PROJECTS_FOLDER);
    locationError: string | undefined;

    createDirectory: boolean = true;

    bb3ProjectOption: "download" | "local" = "download";
    bb3ProjectFileDownloadError: string | undefined;
    bb3ProjectFile: string | undefined;
    bb3ProjectFileError: string | undefined;

    projectVersion: string = "v3";

    createProjectInProgress: boolean = false;

    projectCreationError: React.ReactNode | undefined;

    gitClone: boolean = true;
    gitInit: boolean = true;

    progress: string = "";

    searchText: string = "";

    dispose1: IReactionDisposer;
    dispose2: IReactionDisposer;

    lastOptions: {
        location: string | undefined;
        createDirectory: boolean;
        bb3ProjectOption: "download" | "local";
        bb3ProjectFile: string | undefined;
        projectVersion: string;
        gitClone: boolean;
        gitInit: boolean;
        lvglVersion: string;
    };

    lvglVersion: LVGLVersion = "8.4.0";

    constructor() {
        makeObservable(this, {
            createProjectInProgress: observable,
            section: observable,
            folder: observable,
            type: observable,
            _name: observable,
            nameError: observable,
            location: observable,
            locationError: observable,
            createDirectory: observable,
            bb3ProjectOption: observable,
            bb3ProjectFileDownloadError: observable,
            bb3ProjectFile: observable,
            bb3ProjectFileError: observable,
            projectVersion: observable,
            projectCreationError: observable,
            gitClone: observable,
            gitInit: observable,
            lvglVersion: observable,
            selectedTemplateProject: computed,
            validateName: action,
            validateLocation: action,
            progress: observable,
            searchText: observable,
            onSearchChange: action.bound,
            standardProjectTypes: computed,
            bb3ProjectTypes: computed,
            templateProjectTypes: computed,
            allTemplateProjectTypes: computed,
            changeFolder: action.bound,
            changeType: action.bound,
            exampleProjectTypes: computed,
            exampleFolders: computed,
            projectTypes: computed,
            selectedProjectType: computed
        });

        this.loadOptions();

        if (this.section == "examples") {
            examplesCatalog.onNewCatalog = () => {
                if (this.exampleProjectTypes.get("_newExamples")!.length > 0) {
                    runInAction(() => {
                        this.folder = "_newExamples";
                        this.type = this.projectTypes[0].id;
                    });
                }
            };
        }
    }

    loadOptions() {
        const optionsJSON = window.localStorage.getItem(
            "project-wizard-" + this.section
        );
        if (optionsJSON) {
            try {
                const options = JSON.parse(optionsJSON);
                if (options.version == SAVED_OPTIONS_VERSION) {
                    this.section = options.section;
                    this.folder = options.folder;
                    this.type = options.type;

                    this.location = migrateProjectsFolder(options.location);
                    this.createDirectory = options.createDirectory;
                    this.bb3ProjectOption = options.bb3ProjectOption;
                    this.bb3ProjectFile = options.bb3ProjectFile;
                    this.projectVersion = options.projectVersion;
                    this.gitClone = options.gitClone;
                    this.gitInit = options.gitInit;
                    this.lvglVersion = options.lvglVersion ?? "8.4.0";
                }
            } catch (err) {
                console.error(err);
            }
        }

        this.lastOptions = {
            location: this.location,
            createDirectory: this.createDirectory,
            bb3ProjectOption: this.bb3ProjectOption,
            bb3ProjectFile: this.bb3ProjectFile,
            projectVersion: this.projectVersion,
            gitClone: this.gitClone,
            gitInit: this.gitInit,
            lvglVersion: this.lvglVersion
        };
    }

    saveOptions(flags: SaveOptionsFlags) {
        if (flags == SaveOptionsFlags.All) {
            window.localStorage.setItem(
                "project-wizard-" + this.section,
                JSON.stringify({
                    version: SAVED_OPTIONS_VERSION,

                    section: this.section,
                    type: this.type,
                    folder: this.folder,

                    location: this.location,
                    createDirectory: this.createDirectory,
                    bb3ProjectOption: this.bb3ProjectOption,
                    bb3ProjectFile: this.bb3ProjectFile,
                    projectVersion: this.projectVersion,
                    gitClone: this.gitClone,
                    gitInit: this.gitInit,
                    lvglVersion: this.lvglVersion
                })
            );

            this.lastOptions = {
                location: this.location,
                createDirectory: this.createDirectory,
                bb3ProjectOption: this.bb3ProjectOption,
                bb3ProjectFile: this.bb3ProjectFile,
                projectVersion: this.projectVersion,
                gitClone: this.gitClone,
                gitInit: this.gitInit,
                lvglVersion: this.lvglVersion
            };
        } else {
            window.localStorage.setItem(
                "project-wizard",
                JSON.stringify({
                    version: SAVED_OPTIONS_VERSION,

                    section: this.section,
                    type: this.type,
                    folder: this.folder,

                    location: this.lastOptions.location,
                    createDirectory: this.lastOptions.createDirectory,
                    bb3ProjectOption: this.lastOptions.bb3ProjectOption,
                    bb3ProjectFile: this.lastOptions.bb3ProjectFile,
                    projectVersion: this.lastOptions.projectVersion,
                    gitClone: this.lastOptions.gitClone,
                    gitInit: this.lastOptions.gitInit,

                    lvglVersion: this.lastOptions.lvglVersion
                })
            );
        }
    }

    mount() {
        runInAction(() => {
            this.name = undefined;
            this.nameError = undefined;
            this.locationError = undefined;
            this.bb3ProjectFileDownloadError = undefined;
            this.bb3ProjectFileError = undefined;

            this.createProjectInProgress = false;
            this.projectCreationError = undefined;
            this.progress = "";

            this.searchText = "";
        });

        if (this.section == "examples") {
            examplesCatalog.load();
        }

        this.dispose1 = reaction(
            () => ({
                name: this.name,
                location: this.location,
                bb3ProjectFile: this.bb3ProjectFile
            }),
            () => {
                if (this.nameError) {
                    this.validateName();
                }
                if (this.locationError) {
                    this.validateLocation();
                }
            }
        );

        this.dispose2 = autorun(() => this.saveOptions(SaveOptionsFlags.View));
    }

    unmount() {
        this.dispose1();
        this.dispose2();
    }

    get exampleProjectTypes() {
        const map = new Map<string, IProjectType[]>();

        const _allExamples: IProjectType[] = [];
        map.set("_allExamples", _allExamples);

        const _newExamples: IProjectType[] = [];
        map.set("_newExamples", _newExamples);

        const packageJSON: {
            version: string;
        } = require("../../../../package.json");

        const examples = examplesCatalog.catalog
            .slice()
            .filter(
                example =>
                    !example.minStudioVersion ||
                    compareVersions(
                        packageJSON.version,
                        example.minStudioVersion
                    ) >= 0
            )
            .sort((a, b) => stringCompare(a.projectName, b.projectName));

        examples.forEach(example => {
            const eezProjectDownloadUrl =
                example.repository.replace(
                    "github.com",
                    "raw.githubusercontent.com"
                ) +
                "/master/" +
                example.eezProjectPath;

            const projectType: IProjectType = {
                id: eezProjectDownloadUrl,
                repository: example.repository,
                eezProjectPath: example.eezProjectPath,
                folder: example.folder,
                projectType:
                    PROJECT_TYPE_NAMES[example.projectType as ProjectType],
                defaultProjectName: example.projectName,
                projectName: example.projectName,
                description: example.description,
                image: example.image,
                keywords: example.keywords,
                displayWidth: example.displayWidth,
                displayHeight: example.displayHeight,
                targetPlatform: example.targetPlatform,
                targetPlatformLink: example.targetPlatformLink,
                resourceFiles: example.resourceFiles,
                author: example.author,
                authorLink: example.authorLink
            };

            if (!this.searchFilter(projectType)) {
                return;
            }

            const folderId = "_example_" + example.folder;

            let projectTypes = map.get(folderId);
            if (!projectTypes) {
                projectTypes = [];
                map.set(folderId, projectTypes);
            }
            projectTypes.push(projectType);

            _allExamples.push(projectType);

            if (
                !examplesCatalog.catalogAtStart.find(exampleAtStart => {
                    const eezProjectDownloadUrlAtStart =
                        exampleAtStart.repository.replace(
                            "github.com",
                            "raw.githubusercontent.com"
                        ) +
                        "/master/" +
                        exampleAtStart.eezProjectPath;

                    return (
                        eezProjectDownloadUrlAtStart == eezProjectDownloadUrl
                    );
                })
            ) {
                _newExamples.push(projectType);
            }
        });

        return map;
    }

    get exampleFolders(): ITreeNode {
        const rootNode: ITreeNode = {
            id: "_root",
            label: "Root",
            children: [],
            selected: false,
            expanded: true
        };

        if (this.exampleProjectTypes.get("_newExamples")!.length > 0) {
            rootNode.children.push({
                id: "_newExamples",
                label: "New Examples",
                children: [],
                selected: this.folder == "_newExamples",
                expanded: true
            });
        }

        rootNode.children.push({
            id: "_allExamples",
            label: "All Examples",
            children: [],
            selected: this.folder == "_allExamples",
            expanded: true
        });

        this.exampleProjectTypes.get("_allExamples")!.forEach(example => {
            const parts = example.folder!.split("/");

            let nodes = rootNode.children;
            let id = "_example_";

            for (const part of parts) {
                const childNodeId = id + part;

                let childNode = nodes.find(
                    childNode => childNode.id == childNodeId
                );

                if (!childNode) {
                    childNode = {
                        id: childNodeId,
                        label: part,
                        children: [],
                        selected: this.folder == childNodeId,
                        expanded: true
                    };

                    nodes.push(childNode);
                }

                nodes = childNode.children;
                id = childNodeId + "/";
            }
        });

        const exampleProjectTypes = this.exampleProjectTypes;

        function sortChildren(node: ITreeNode) {
            node.children.sort((a, b) => {
                if (a.id == "_newExamples") {
                    return -1;
                }
                if (b.id == "_newExamples") {
                    return 1;
                }

                if (a.id == "_allExamples") {
                    return -1;
                }
                if (b.id == "_allExamples") {
                    return 1;
                }

                return stringCompare(a.label as string, b.label as string);
            });

            const toRemove = [];

            for (const child of node.children) {
                const projectTypes = exampleProjectTypes.get(child.id);
                if (projectTypes) {
                    if (projectTypes.length == 0) {
                        toRemove.push(child);
                        continue;
                    }
                    child.label = (
                        <Count
                            label={child.label as string}
                            count={projectTypes.length}
                            attention={child.id == "_newExamples"}
                        />
                    );
                }

                sortChildren(child);
            }

            for (const child of toRemove) {
                node.children.splice(node.children.indexOf(child), 1);
            }
        }

        sortChildren(rootNode);

        return rootNode;
    }

    /** 型号卡片：tierId 为空时返回全部型号 */
    zexModelProjectTypes(tierId?: string): IProjectType[] {
        const models = tierId ? zexModelsOfTier(tierId) : ZEX_MODELS;
        return models.map(model => ({
            id: model.id,
            projectType: PROJECT_TYPE_NAMES[ProjectType.ZEX],
            image: ZEX_ICON_MODEL,
            projectName: model.name,
            description: zexModelResolution(model),
            displayWidth: model.width,
            displayHeight: model.height,
            // 每个型号一份模板：屏幕尺寸 / 圆屏已经烘焙在模板里
            projectFileUrl: getTemplatePathOrUrl(
                "templates/v0.23.0/" + model.id + ".eez-project"
            )
        }));
    }

    get standardProjectTypes(): IProjectType[] {
        return [
            {
                id: "LVGL",
                projectType: PROJECT_TYPE_NAMES[ProjectType.LVGL],
                image: LVGL_PROJECT_ICON(128),
                projectName: "LVGL",
                description: "Start your new LVGL project development here.",
                projectFileUrl: {
                    "8.4.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL-8.3.eez-project"
                    ),
                    "9.2.2": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL-9.0.eez-project"
                    ),
                    "9.3.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL-9.0.eez-project"
                    ),
                    "9.4.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL-9.0.eez-project"
                    ),
                    "9.5.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL-9.0.eez-project"
                    )
                }
            },
            {
                id: "LVGL with EEZ Flow",
                projectType: PROJECT_TYPE_NAMES[ProjectType.LVGL],
                image: LVGL_WITH_FLOW_PROJECT_ICON(128),
                projectName: "LVGL with EEZ Flow",
                description:
                    "Start your new LVGL with EEZ Flow project development here.",
                projectFileUrl: {
                    "8.4.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL with EEZ Flow-8.3.eez-project"
                    ),
                    "9.2.2": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL with EEZ Flow-9.0.eez-project"
                    ),
                    "9.3.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL with EEZ Flow-9.0.eez-project"
                    ),
                    "9.4.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL with EEZ Flow-9.0.eez-project"
                    ),
                    "9.5.0": getTemplatePathOrUrl(
                        "templates/v0.23.0/LVGL with EEZ Flow-9.0.eez-project"
                    )
                }
            },
            // 调试用：不绑型号，直接用 ZEX 模板，分辨率保持模板里的 800 x 480
            {
                id: ProjectType.ZEX,
                projectType: PROJECT_TYPE_NAMES[ProjectType.ZEX],
                image: ZEX_ICON_INTERFACE(128),
                projectName: "zEX-超值型",
                description:
                    "Start your new zEX-超值型 project development here.",
                projectFileUrl: getTemplatePathOrUrl(
                    "templates/v0.23.0/ZEX-1.0.eez-project"
                )
            },
            // zEX V3：渲染后端是 LVGL 8，模板先沿用 zEX 那份
            {
                id: ProjectType.ZEX_V3,
                projectType: PROJECT_TYPE_NAMES[ProjectType.ZEX_V3],
                image: ZEX_ICON_PIXEL_STREAM(128),
                projectName: _("zex.v3.projectName", "zEX V3"),
                description: _(
                    "zex.v3.description",
                    "zEX project with the LVGL 8 rendering backend"
                ),
                projectFileUrl: getTemplatePathOrUrl(
                    "templates/v0.23.0/ZEX-1.0.eez-project"
                )
            },
            // ZEX 型号：每个型号一张卡，分辨率写在卡片上
            ...this.zexModelProjectTypes()
        ]
            .filter(projectType => this.searchFilter(projectType))
            .filter(
                projectType =>
                    SHOW_LVGL_PROJECT_TYPES ||
                    projectType.projectType !=
                        PROJECT_TYPE_NAMES[ProjectType.LVGL]
            );
    }

    get bb3ProjectTypes(): IProjectType[] {
        // ZEX Studio: BB3-specific project types (Applet, MicroPython Resource) are removed.
        return [];
    }

    get templateProjectTypes(): IProjectType[] {
        // ZEX Studio: remote templates from envox.eu/gitea are removed.
        // (Was populated by fetchTemplateProjects which has been deleted.)
        return [];
    }

    get allTemplateProjectTypes(): IProjectType[] {
        return [...this.standardProjectTypes, ...this.bb3ProjectTypes];
    }

    get folders(): ITreeNode {
        if (this.section == "templates") {
            const children = [];

            if (this.allTemplateProjectTypes.length > 0) {
                children.push({
                    id: "_allTemplates",
                    label: (
                        <Count
                            label={_("zex.allModels", "All models")}
                            count={this.allTemplateProjectTypes.length}
                            attention={false}
                        ></Count>
                    ),
                    children: [],
                    selected: this.folder == "_allTemplates",
                    expanded: true,
                    data: undefined
                });
            }

            for (const tier of ZEX_TIERS) {
                const models = zexModelsOfTier(tier.id);
                if (models.length == 0) continue;
                const folderId = zexTierFolderId(tier.id);
                children.push({
                    id: folderId,
                    label: (
                        <Count
                            label={zexTierName(tier)}
                            count={models.length}
                            attention={false}
                        ></Count>
                    ),
                    children: [],
                    selected: this.folder == folderId,
                    expanded: true,
                    data: undefined
                });
            }

            if (this.bb3ProjectTypes.length > 0) {
                children.push({
                    id: "_bb3",
                    label: (
                        <Count
                            label="BB3 Script Templates"
                            count={this.bb3ProjectTypes.length}
                            attention={false}
                        ></Count>
                    ),
                    children: [],
                    selected: this.folder == "_bb3",
                    expanded: true,
                    data: undefined
                });
            }

            // children.push({
            //     id: "_advanced",
            //     label: "Advanced",
            //     children: [
            //         {
            //             id: "empty",
            //             label: "Empty",
            //             children: [],
            //             selected: this.type === "empty",
            //             expanded: false,
            //             data: undefined
            //         }
            //     ],
            //     selected: false,
            //     expanded: false,
            //     data: undefined
            // });

            return {
                id: "_root",
                label: "Root",
                children,
                selected: false,
                expanded: false,
                data: undefined
            };
        } else {
            return this.exampleFolders;
        }
    }

    get projectTypes(): IProjectType[] {
        if (this.section == "templates") {
            if (this.folder == "_allTemplates") {
                return this.allTemplateProjectTypes;
            } else if (this.folder == "_standard") {
                return this.standardProjectTypes;
            } else if (this.folder == "_bb3") {
                return this.bb3ProjectTypes;
            } else {
                const tierId = this.folder
                    ? zexTierIdFromFolder(this.folder)
                    : undefined;
                if (tierId) {
                    return this.zexModelProjectTypes(tierId);
                }
                return this.templateProjectTypes;
            }
        } else {
            return this.folder
                ? this.exampleProjectTypes.get(this.folder) || []
                : [];
        }
    }

    get selectedProjectType(): IProjectType | undefined {
        return this.projectTypes.find(
            projectType => projectType.id == this.type
        );
    }

    get selectedTemplateProject(): TemplateProject | undefined {
        // ZEX Studio: no remote templates, so this is always undefined.
        return undefined;
    }

    hasFolder(folder: string) {
        function hasFolder(treeNode: ITreeNode) {
            if (treeNode.id == folder) {
                return true;
            }
            for (const child of treeNode.children) {
                if (child.id == folder) {
                    return true;
                }

                if (hasFolder(child)) {
                    return true;
                }
            }
            return false;
        }
        return hasFolder(this.folders);
    }

    hasType(type: string) {
        for (const projectType of this.projectTypes) {
            if (projectType.id == type) {
                return true;
            }
        }
        return false;
    }

    changeFolder(folder: string) {
        if (this.folder == folder) {
            return;
        }

        this.folder = folder;

        this.type =
            this.projectTypes.length > 0 ? this.projectTypes[0].id : undefined;

        if (this.section == "examples") {
            this.name = undefined;
        }
    }

    changeType(type: string) {
        this.type = type;

        if (this.section == "examples") {
            this.name = undefined;
        }
    }

    async loadEezProject() {
        let projectFilePath;

        if (this.section == "templates") {
            const urlDef = this.selectedProjectType?.projectFileUrl;
            if (!urlDef) {
                throw "Can't load EEZ-PROJECT file: no URL specified";
            }

            if (typeof urlDef == "string") {
                projectFilePath = urlDef;
            } else {
                projectFilePath = urlDef[this.lvglVersion];
            }
        } else {
            projectFilePath = this.type!;
        }

        return await loadTemplateFile(projectFilePath, "json");
    }

    async loadResourceFile(resourceFileRelativePath: string) {
        const resourceFilePath = path.join(
            path.dirname(this.type!),
            resourceFileRelativePath
        );
        return await fs.promises.readFile(resourceFilePath);
    }

    get projectFolderPath() {
        if (!this.location || !this.name) {
            return undefined;
        }
        if (this.selectedTemplateProject || this.createDirectory) {
            let location = this.location.trim();
            if (location.endsWith("/") || location.endsWith("\\")) {
                location = location.substring(0, location.length - 1);
            }
            return `${location}${path.sep}${this.name}`;
        } else {
            return this.location;
        }
    }

    get projectFilePath() {
        if (!this.projectFolderPath) {
            return undefined;
        }
        return `${this.projectFolderPath}${path.sep}${this.name}${PROJECT_FILE_EXTENSION}`;
    }

    getResourceFilePath(resourceFileRelativePath: string) {
        return `${this.projectFolderPath}${path.sep}${resourceFileRelativePath}`;
    }

    validateName() {
        const name = this.name?.trim();
        if (!name) {
            this.nameError = "This field is required.";
            return;
        }

        if (!name.match(/[a-zA-Z_\-][a-zA-Z_\-0-9]*/)) {
            this.nameError = "Invalid project name";
        }

        this.nameError = undefined;
        return true;
    }

    validateLocation() {
        const location = this.location?.trim();
        if (!location) {
            this.locationError = "This field is required.";
            return;
        }

        if (
            this.selectedTemplateProject ||
            (this.createDirectory && this.section == "templates")
        ) {
            if (fs.existsSync(this.projectFolderPath!)) {
                this.locationError = `Folder "${this.projectFolderPath}" already exists.`;
                return;
            }
        } else {
            if (
                fs.existsSync(this.projectFilePath!) &&
                this.section == "templates"
            ) {
                this.locationError =
                    "Project with the same name already exists at this location.";
                return;
            }
        }

        this.locationError = undefined;
        return true;
    }

    createProject = async (
        modalDialog: IObservableValue<any>,
        runMode: boolean,
        openProjectWhenDone: boolean = true
    ) => {
        const dbg = (msg: string) => {
            try {
                require("fs").appendFileSync(
                    "wizard-debug.log",
                    `[${new Date().toISOString()}] ${msg}\n`
                );
            } catch {}
        };
        dbg(`createProject start: type=${this.type} name=${this.name} loc=${this.location}`);
        if (this.createProjectInProgress) {
            dbg(`already in progress, returning false`);
            return false;
        }

        try {
            modalDialog.get()?.setControlStatus("close", "disable");
            runInAction(() => {
                this.createProjectInProgress = true;
                this.projectCreationError = undefined;
            });

            try {
                this.validateName();
                this.validateLocation();

                if (this.nameError || this.locationError) {
                    dbg(`validate failed: nameError=${this.nameError} locationError=${this.locationError}`);
                    return false;
                }

                let projectFilePath: string;

                if (
                    this.selectedTemplateProject ||
                    (this.isSelectedExampleWithGitRepository && this.gitClone)
                ) {
                    const commandExists = require("command-exists").sync;
                    if (!commandExists("git")) {
                        this.projectCreationError = (
                            <div>
                                Git not installed. Install Git from{" "}
                                <a
                                    href="#"
                                    onClick={event => {
                                        event.preventDefault();
                                        openLink(
                                            "https://git-scm.com/downloads"
                                        );
                                    }}
                                >
                                    git-scm.com/downloads
                                </a>
                                .
                            </div>
                        );
                        return false;
                    }

                    const projectDirPath = this.projectFolderPath!;

                    if (this.isSelectedExampleWithGitRepository) {
                        if (fs.existsSync(projectDirPath)) {
                            if (
                                !(await confirmOverwrite(
                                    `Folder already exists:\n${projectDirPath}`
                                ))
                            ) {
                                return false;
                            }
                            await rmdir(projectDirPath, { recursive: true });
                        }
                    }

                    // do git stuff
                    const { simpleGit } = await import("simple-git");

                    runInAction(
                        () => (this.progress = "Cloning repository ...")
                    );

                    const onGitProgress = ({
                        method,
                        stage,
                        progress
                    }: SimpleGitProgressEvent) => {
                        runInAction(
                            () =>
                                (this.progress = `git.${method} ${stage} stage ${progress}% complete`)
                        );
                    };

                    try {
                        await simpleGit({ progress: onGitProgress }).clone(
                            this.gitCloneUrl!,
                            projectDirPath,
                            this.gitInit &&
                                !this.isSelectedExampleWithGitRepository
                                ? {}
                                : {
                                      "--recurse-submodules": null
                                  }
                        );
                    } catch (err) {
                        await fs.promises.rm(projectDirPath, {
                            recursive: true,
                            force: true
                        });

                        throw err;
                    }

                    if (!this.isSelectedExampleWithGitRepository) {
                        await fs.promises.rm(projectDirPath + "/.git", {
                            recursive: true,
                            force: true
                        });
                    }

                    // execute template post processing
                    if (this.selectedTemplateProject) {
                        const postProcessing = require(projectDirPath +
                            "/template/post.js");
                        await postProcessing({
                            projectDirPath: projectDirPath,
                            projectName: this.name,
                            renameFile: async (
                                fileSrcRelativePath: string,
                                fileDstRelativePath: string
                            ) => {
                                await fs.promises.rename(
                                    projectDirPath + "/" + fileSrcRelativePath,
                                    projectDirPath + "/" + fileDstRelativePath
                                );
                            },
                            replaceInFile: async (
                                fileRelativePath: string,
                                searchValue: string,
                                newValue: string
                            ) => {
                                let content = await fs.promises.readFile(
                                    projectDirPath + "/" + fileRelativePath,
                                    "utf-8"
                                );

                                function escapeRegExp(str: string) {
                                    return str.replace(
                                        /[.*+?^${}()|[\]\\]/g,
                                        "\\$&"
                                    ); // $& means the whole matched string
                                }

                                content = content.replace(
                                    new RegExp(escapeRegExp(searchValue), "g"),
                                    newValue
                                );

                                await fs.promises.writeFile(
                                    projectDirPath + "/" + fileRelativePath,
                                    content,
                                    "utf-8"
                                );
                            }
                        });
                    }

                    // git init
                    const manifestJson = this.isSelectedExampleWithGitRepository
                        ? {}
                        : await readJsObjectFromFile(
                              projectDirPath + "/template/manifest.json"
                          );

                    if (
                        this.gitInit &&
                        !this.isSelectedExampleWithGitRepository
                    ) {
                        runInAction(() => (this.progress = "Git init ..."));
                        if (manifestJson["submodules"] != undefined) {
                            const submodules: {
                                name: string;
                                repository: string;
                                path: string;
                                branch?: string;
                            }[] = manifestJson["submodules"];

                            const git = simpleGit({
                                baseDir: projectDirPath,
                                progress: onGitProgress
                            });

                            await git.init();

                            for (const submodule of submodules) {
                                const NUM_RETRIES = 3;

                                for (let i = 0; i <= NUM_RETRIES; i++) {
                                    const message = `Adding submodule ${
                                        submodule.name
                                    } ${
                                        i > 0
                                            ? `retry ${i} of ${NUM_RETRIES}`
                                            : ""
                                    } ...`;

                                    runInAction(
                                        () => (this.progress = message)
                                    );

                                    await fs.promises.rm(
                                        projectDirPath + "/" + submodule.path,
                                        {
                                            recursive: true,
                                            force: true
                                        }
                                    );

                                    try {
                                        if (submodule.branch) {
                                            await git.subModule(
                                                [
                                                    "add",
                                                    "-b",
                                                    submodule.branch,
                                                    submodule.repository,
                                                    submodule.path
                                                ],
                                                (err, data) => {
                                                    console.log(err, data);
                                                }
                                            );
                                        } else {
                                            await git.submoduleAdd(
                                                submodule.repository,
                                                submodule.path,
                                                (err, data) => {
                                                    console.log(err, data);
                                                }
                                            );
                                        }
                                    } catch (err) {
                                        if (i == NUM_RETRIES) {
                                            await fs.promises.rm(
                                                projectDirPath,
                                                {
                                                    recursive: true,
                                                    force: true
                                                }
                                            );

                                            throw err;
                                        }

                                        console.error(err);
                                        continue;
                                    }

                                    break;
                                }
                            }

                            await git.add(".").commit("Inital commit");
                        } else {
                            runInAction(
                                () =>
                                    (this.progress = `Adding submodule eez-framework ...`)
                            );

                            await fs.promises.rm(
                                projectDirPath +
                                    "/" +
                                    manifestJson["eez-framework-location"],
                                {
                                    recursive: true,
                                    force: true
                                }
                            );

                            // ZEX Studio: submodule add to eez-open/eez-framework removed.
                        }
                    }

                    if (this.isSelectedExampleWithGitRepository) {
                        projectFilePath =
                            projectDirPath +
                            "/" +
                            this.selectedProjectType!.eezProjectPath!;
                    } else {
                        // get projectFilePath from manifest.json
                        projectFilePath =
                            projectDirPath +
                            "/" +
                            manifestJson["eez-project-path"];

                        projectFilePath = projectFilePath.replace(
                            /(\/|\\\\)/g,
                            path.sep
                        );
                    }
                } else {
                    try {
                        await fs.promises.mkdir(this.projectFolderPath!, {
                            recursive: true
                        });
                    } catch (err) {
                        runInAction(() => {
                            this.locationError = err.toString();
                        });
                        return false;
                    }

                    projectFilePath = this.projectFilePath!;

                    // if (fs.existsSync(projectFilePath)) {
                    //     if (
                    //         !(await confirmOverwrite(
                    //             `File already exists:\n${projectFilePath}`
                    //         ))
                    //     ) {
                    //         return false;
                    //     }
                    // }

                    let projectTemplate;

                    try {
                        console.log("[Wizard] calling loadEezProject for type=" + this.type);
                        projectTemplate = await this.loadEezProject();
                        console.log("[Wizard] loadEezProject OK, projectType=" + projectTemplate?.settings?.general?.projectType);
                    } catch (err) {
                        console.error("[Wizard] loadEezProject FAILED for type=" + this.type, err);
                        runInAction(() => {
                            this.projectCreationError = err.toString();
                        });
                        return false;
                    }

                    // set projectVersion
                    projectTemplate.settings.general.projectVersion = "v3";

                    if (
                        this.type == "LVGL" ||
                        this.type == "LVGL with EEZ Flow"
                    ) {
                        projectTemplate.settings.general.lvglVersion =
                            this.lvglVersion;
                    }

                    // zEX 模板复用 LVGL 模板，这里把 projectType 改写为 zEX
                    // 参考 LVGL 模板处理：把模板里硬编码的 lvglVersion 强制覆盖为 ZEX 实际支持的版本。
                    // 否则模板里的 "8.3" 不在 zex/lvgl-versions.ts 的 versions 表里，
                    // 运行时 getVersionProperty() 拿到 undefined.version_8 → 模板显示异常。
                    const zexModel = this.type
                        ? zexModelById(this.type)
                        : undefined;
                    if (zexModel) {
                        projectTemplate.settings.general.projectType = ProjectType.ZEX;
                        projectTemplate.settings.general.lvglVersion = "8.4.0";
                        projectTemplate.settings.general.zexVersion = "1.0";
                        projectTemplate.settings.general.zexModel = zexModel.id;
                        projectTemplate.settings.general.displayWidth = zexModel.width;
                        projectTemplate.settings.general.displayHeight = zexModel.height;
                        projectTemplate.settings.general.circularDisplay = zexModel.round;

                        // 画布跟型号走：页面和根 Screen 都改成型号的画布尺寸
                        for (const page of projectTemplate.userPages || []) {
                            page.width = zexModel.width;
                            page.height = zexModel.height;
                            for (const component of page.components || []) {
                                if (component.type == "ZexScreenWidget") {
                                    component.width = zexModel.width;
                                    component.height = zexModel.height;
                                }
                            }
                        }
                    }

                    // zEX V3：渲染后端是 LVGL 8，分辨率跟型号走，没型号就用模板里的
                    if (this.type == ProjectType.ZEX_V3) {
                        const general = projectTemplate.settings.general;
                        general.projectType = ProjectType.ZEX_V3;
                        general.lvglVersion = "8.4.0";
                        general.zexV3Version = "1.0";
                        general.displayWidth =
                            zexModel?.width ?? general.displayWidth;
                        general.displayHeight =
                            zexModel?.height ?? general.displayHeight;
                        general.circularDisplay =
                            zexModel?.round ?? !!general.circularDisplay;
                        if (zexModel) {
                            general.zexModel = zexModel.id;
                        }

                        // 模板里的控件是 V1 的类名，V3 要换成 ZexV3*Widget
                        rewriteZexV3WidgetTypes(projectTemplate);

                        // 画布跟型号走：页面和根 Screen 都改成型号的画布尺寸
                        if (zexModel) {
                            for (const page of projectTemplate.userPages || []) {
                                page.width = zexModel.width;
                                page.height = zexModel.height;
                                for (const component of page.components || []) {
                                    if (component.type == "ZexV3ScreenWidget") {
                                        component.width = zexModel.width;
                                        component.height = zexModel.height;
                                    }
                                }
                            }
                        }
                    }

                    let projectTemplateStr = JSON.stringify(
                        projectTemplate,
                        undefined,
                        2
                    );

                    if (this.type == "firmware") {
                        const fontFileName = "Oswald-Medium.ttf";
                        const fontFileDestPath = `${this.projectFolderPath}/${fontFileName}`;

                        const fontFilePath = getTemplatePathOrUrl(
                            "templates/Oswald-Medium.ttf"
                        );

                        const buffer = await loadTemplateFile(
                            fontFilePath,
                            "buffer"
                        );

                        await fs.promises.writeFile(fontFileDestPath, buffer);
                    }

                    try {
                        await fs.promises.writeFile(
                            projectFilePath,
                            projectTemplateStr,
                            "utf8"
                        );
                    } catch (err) {
                        runInAction(() => {
                            this.nameError = err.toString();
                        });
                        return false;
                    }

                    const resourceFiles =
                        this.selectedProjectType?.resourceFiles;
                    if (resourceFiles && resourceFiles.length > 0) {
                        for (const resourceFile of resourceFiles) {
                            const resourceFileContent =
                                await this.loadResourceFile(resourceFile);

                            try {
                                const resourceFilePath =
                                    this.getResourceFilePath(resourceFile);

                                try {
                                    await fs.promises.mkdir(
                                        path.dirname(resourceFilePath),
                                        {
                                            recursive: true
                                        }
                                    );
                                } catch (err) {
                                    runInAction(() => {
                                        this.locationError = err.toString();
                                    });
                                    return false;
                                }

                                await fs.promises.mkdir(
                                    path.dirname(resourceFilePath),
                                    {
                                        recursive: true
                                    }
                                );

                                await fs.promises.writeFile(
                                    resourceFilePath,
                                    resourceFileContent,
                                    "binary"
                                );
                            } catch (err) {
                                runInAction(() => {
                                    this.nameError = err.toString();
                                });
                                return false;
                            }
                        }
                    }
                }

                this.saveOptions(SaveOptionsFlags.All);

                if (openProjectWhenDone) {
                    // Defer openProject so wizard UI closes immediately,
                    // instead of waiting for projectStore init (which can hang
                    // for zEX projects that share LVGL runtime).
                    setTimeout(() => {
                        try {
                            console.log("[Wizard] about to call openProject, projectFilePath=" + projectFilePath);
                            openProject(projectFilePath, runMode);
                            console.log("[Wizard] openProject returned");
                        } catch (err) {
                            console.error("[Wizard] openProject FAILED", err);
                        }
                    }, 0);
                }

                runInAction(() => {
                    this.name = undefined;
                });

                return true;
            } catch (err) {
                console.error(err);
                dbg(`inner catch: ${(err as Error)?.message || err}`);
                this.projectCreationError = `Failed to create a new project${
                    this.progress ? ' at: "' + this.progress + '"' : ""
                }! Detail: ${(err as Error)?.message || err}`;
            } finally {
                runInAction(() => {
                    this.progress = "";
                });
            }

            dbg(`return false at end of inner catch`);
            return false;
        } finally {
            runInAction(() => {
                this.createProjectInProgress = false;
            });
            modalDialog.get()?.setControlStatus("close", "enable");
        }
    };

    onSearchChange(event: any) {
        this.searchText = $(event.target).val() as string;

        this.changeFolder(
            this.section == "templates" ? "_allTemplates" : "_allExamples"
        );

        if (
            this.section == "templates" &&
            this.templateProjectTypes.length == 0 &&
            this.exampleProjectTypes.get("_allExamples")!.length > 0
        ) {
            this.section = "examples";
        } else if (
            this.section == "examples" &&
            this.exampleProjectTypes.get("_allExamples")!.length == 0 &&
            this.templateProjectTypes.length > 0
        ) {
            this.section = "templates";
        }
    }

    isGitProject(projectType: IProjectType) {
        return !!projectType.repository;
    }

    get isSelectedExampleWithGitRepository() {
        // ZEX Studio: remote git example repositories (cloned from eez-open)
        // are removed. Always false so the entire git/clone branch is dead.
        return false;
    }

    get gitCloneUrl() {
        if (this.selectedTemplateProject) {
            return this.selectedTemplateProject.html_url;
        }

        return this.selectedProjectType?.repository;
    }

    searchFilter(projectType: IProjectType) {
        const parts = this.searchText.trim().toLowerCase().split("+");
        if (parts.length == 0) {
            return true;
        }

        const searchTargets = [
            projectType.projectName,
            projectType.projectType,
            projectType.description,
            projectType.keywords,
            projectType.language,
            projectType.targetPlatform,
            this.isGitProject(projectType) ? "git" : ""
        ]
            .filter(target => target && target.trim().length > 0)
            .join(", ")
            .toLowerCase();

        return !parts.find(part => searchTargets.indexOf(part) == -1);
    }
}

export const wizardModelTemplates = WizardModel.makeTemplatesWizardModel();
export const wizardModelExamples = WizardModel.makeExamplesWizardModel();

const FoldersTree = observer(
    class FoldersTree extends React.Component<{ wizardModel: WizardModel }> {
        render() {
            return (
                <Tree
                    rootNode={this.props.wizardModel.folders}
                    selectNode={node => {
                        this.props.wizardModel.changeFolder(node.id);
                    }}
                    showOnlyChildren={true}
                    style={{ height: "100%", overflow: "auto" }}
                />
            );
        }
    }
);

const ProjectTypesList = observer(
    class ProjectTypesList extends React.Component<{
        wizardModel: WizardModel;
    }> {
        myRef = React.createRef<HTMLDivElement>();

        componentDidMount(): void {
            this.myRef.current
                ?.querySelector(
                    ".EezStudio_NewProjectWizard_ProjectType.selected"
                )
                ?.scrollIntoView({ block: "center" });
        }

        componentDidUpdate(): void {
            this.myRef.current
                ?.querySelector(
                    ".EezStudio_NewProjectWizard_ProjectType.selected"
                )
                ?.scrollIntoView({ block: "nearest" });
        }

        onKeyDown = (event: any) => {
            let focusedItemId = $(event.target)
                .find(".EezStudio_NewProjectWizard_ProjectType.selected")
                .attr("data-object-id");

            if (!focusedItemId) {
                return;
            }

            let $focusedItem = $(event.target).find(
                `.EezStudio_NewProjectWizard_ProjectType[data-object-id="${focusedItemId}"]`
            );

            if (
                event.keyCode == 38 ||
                event.keyCode == 40 ||
                event.keyCode == 33 ||
                event.keyCode == 34 ||
                event.keyCode == 36 ||
                event.keyCode == 35
            ) {
                let $rows = $(event.target).find(
                    ".EezStudio_NewProjectWizard_ProjectType"
                );
                let index = $rows.index($focusedItem);

                let pageSize = Math.floor(
                    $(event.target).parent().height()! /
                        $($rows[0]).outerHeight()!
                );

                if (event.keyCode == 38) {
                    // up
                    index--;
                } else if (event.keyCode == 40) {
                    // down
                    index++;
                } else if (event.keyCode == 33) {
                    // page up
                    index -= pageSize;
                } else if (event.keyCode == 34) {
                    // page down
                    index += pageSize;
                } else if (event.keyCode == 36) {
                    // home
                    index = 0;
                } else if (event.keyCode == 35) {
                    // end
                    index = $rows.length - 1;
                }

                if (index < 0) {
                    index = 0;
                } else if (index >= $rows.length) {
                    index = $rows.length - 1;
                }

                let newFocusedItemId = $($rows[index]).attr("data-object-id");
                if (newFocusedItemId) {
                    this.props.wizardModel.changeType(newFocusedItemId);
                    ($rows[index] as Element).scrollIntoView({
                        block: "nearest",
                        behavior: "auto"
                    });
                }

                event.preventDefault();
            }
        };

        render() {
            return (
                <div
                    className="EezStudio_NewProjectWizard_ProjectTypes"
                    ref={this.myRef}
                    tabIndex={0}
                    onKeyDown={this.onKeyDown}
                >
                    {this.props.wizardModel.projectTypes.map(projectType => (
                        <ProjectTypeComponent
                            key={projectType.id}
                            wizardModel={this.props.wizardModel}
                            projectType={projectType}
                        />
                    ))}
                </div>
            );
        }
    }
);

const ProjectTypeComponent = observer(
    class ProjectTypeComponent extends React.Component<{
        wizardModel: WizardModel;
        projectType: IProjectType;
    }> {
        zoomed: boolean = false;

        constructor(props: any) {
            super(props);

            makeObservable(this, { zoomed: observable });
        }

        render() {
            const { projectType } = this.props;

            const selected = this.props.wizardModel.type == projectType.id;

            let zoomedImage;
            if (this.zoomed) {
                zoomedImage = ReactDOM.createPortal(
                    <div
                        className="EezStudio_NewProjectWizard_ProjectType_Image_Zoomed_Container"
                        onClick={action(() => (this.zoomed = false))}
                    >
                        <div className="EezStudio_NewProjectWizard_ProjectType_Image_Zoomed_Backface"></div>
                        <div className="EezStudio_NewProjectWizard_ProjectType_Image_Zoomed_Image">
                            <Icon icon={projectType.image} size={128} />
                        </div>
                    </div>,
                    document.body
                );
            }

            const imageZoomEnabled =
                selected && this.props.wizardModel.section == "examples";

            return (
                <div
                    key={projectType.id}
                    className={classNames(
                        "EezStudio_NewProjectWizard_ProjectType",
                        {
                            selected
                        }
                    )}
                    data-object-id={projectType.id}
                    onClick={() => {
                        this.props.wizardModel.changeType(projectType.id);
                    }}
                >
                    <div
                        className={classNames(
                            "EezStudio_NewProjectWizard_ProjectType_Image",
                            { imageZoomEnabled }
                        )}
                    >
                        <Icon
                            icon={projectType.image}
                            size={128}
                            onClick={
                                imageZoomEnabled
                                    ? action(() => (this.zoomed = true))
                                    : undefined
                            }
                        />
                    </div>
                    {zoomedImage}
                    <div className="EezStudio_NewProjectWizard_ProjectType_Details">
                        <div className="EezStudio_NewProjectWizard_ProjectType_Details_Title">
                            <h6>{projectType.projectName}</h6>
                            {projectType.repository && (
                                <a
                                    href="#"
                                    onClick={event => {
                                        event.preventDefault();
                                        openLink(projectType.repository!);
                                    }}
                                    title="Project Git Repository"
                                >
                                    INFO
                                </a>
                            )}
                        </div>
                        {projectType.keywords && (
                            <div className="EezStudio_NewProjectWizard_ProjectType_Details_Keywords">
                                {projectType.keywords
                                    .split(" ")
                                    .map(keyword => (
                                        <span
                                            key={keyword}
                                            className="badge bg-info"
                                        >
                                            {keyword}
                                        </span>
                                    ))}
                            </div>
                        )}
                        <div className="EezStudio_NewProjectWizard_ProjectType_Details_Description">
                            {projectType.author && (
                                <div>
                                    Created :{" "}
                                    {projectType.authorLink ? (
                                        <a
                                            href="#"
                                            onClick={event => {
                                                event.preventDefault();
                                                openLink(
                                                    projectType.authorLink!
                                                );
                                            }}
                                        >
                                            {projectType.author}
                                        </a>
                                    ) : (
                                        projectType.author
                                    )}
                                </div>
                            )}
                            {projectType.description}
                        </div>

                        <ProjectTypeInfo
                            infoList={{
                                Type: projectType.projectType,
                                Language: projectType.language,
                                Resolution:
                                    projectType.displayWidth != undefined &&
                                    projectType.displayHeight != undefined
                                        ? `${projectType.displayWidth} x ${projectType.displayHeight}`
                                        : undefined,
                                ...(projectType.projectType == PROJECT_TYPE_NAMES[ProjectType.LVGL]
                                    ? {
                                          "LVGL version":
                                              this.props.wizardModel.section ==
                                                      "templates" &&
                                              (projectType.id == "LVGL" ||
                                                  projectType.id ==
                                                      "LVGL with EEZ Flow")
                                                  ? "8.x | 9.x"
                                                  : undefined
                                      }
                                    : {}),
                                ...(projectType.projectType == PROJECT_TYPE_NAMES[ProjectType.ZEX]
                                    ? {
                                          "zEX version": "1.0"
                                      }
                                    : {}),
                                ...(projectType.projectType ==
                                PROJECT_TYPE_NAMES[ProjectType.ZEX_V3]
                                    ? {
                                          "zEX V3 version": "1.0"
                                      }
                                    : {})
                            }}
                        />
                    </div>
                </div>
            );
        }
    }
);

function ProjectTypeInfo(props: {
    infoList: {
        [key: string]: string | undefined;
    };
}) {
    const infoList: string[] = Object.keys(props.infoList).filter(
        infoName => props.infoList[infoName] != undefined
    );

    return (
        <div className="EezStudio_NewProjectWizard_ProjectType_Details_InfoList">
            {infoList.map((infoName: string, i: number) => (
                <span key={infoName}>
                    <span className="lighter">{infoName}: </span>
                    <span className="bolder">{props.infoList[infoName]}</span>
                    {i < infoList.length - 1 && (
                        <span className="lighter"> | </span>
                    )}
                </span>
            ))}
        </div>
    );
}

const ProjectProperties = observer(
    class ProjectProperties extends React.Component<{
        wizardModel: WizardModel;
        modalDialog: IObservableValue<any>;
    }> {
        onCreateProject = async () => {
            const success = await this.props.wizardModel.createProject(
                this.props.modalDialog,
                false
            );
            if (success) {
                this.props.modalDialog.get()?.close();
            }
        };

        onRunProject = async () => {
            const success = await this.props.wizardModel.createProject(
                this.props.modalDialog,
                true
            );
            if (success) {
                this.props.modalDialog.get()?.close();
            }
        };

        onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
            if (event.key == "Enter") {
                this.onCreateProject();
            }
        };

        render() {
            const { wizardModel } = this.props;

            if (wizardModel.type == undefined) {
                return (
                    <div className="EezStudio_NewProjectWizard_ProjectProperties"></div>
                );
            }

            if (wizardModel.createProjectInProgress) {
                return (
                    <div className="EezStudio_NewProjectWizard_CreateProjectProgress">
                        <h6>Creating project ...</h6>
                        <Loader />
                        <div>{wizardModel.progress || <span>&nbsp;</span>}</div>
                    </div>
                );
            }

            return (
                <div className="EezStudio_NewProjectWizard_ProjectProperties">
                    <PlatformDescription wizardModel={wizardModel} />

                    <div className="EezStudio_NewProjectWizard_ProjectProperties_Section">
                        <h6>Project Settings</h6>
                        <div>
                            <div className="mb-3">
                                <label
                                    htmlFor="new-project-wizard-name-input"
                                    className="form-label"
                                >
                                    Name
                                </label>
                                <NameInput
                                    id="new-project-wizard-name-input"
                                    value={wizardModel.name || ""}
                                    onChange={action(
                                        (value: string | undefined) =>
                                            (wizardModel.name = value)
                                    )}
                                    onKeyDown={this.onKeyDown}
                                />
                                {wizardModel.nameError && (
                                    <div className="form-text text-danger">
                                        {wizardModel.nameError}
                                    </div>
                                )}
                            </div>

                            {wizardModel.section == "templates" &&
                                (wizardModel.type == "LVGL" ||
                                    wizardModel.type ==
                                        "LVGL with EEZ Flow") && (
                                    <div className="mb-3">
                                        <label
                                            className="form-label"
                                            htmlFor="new-project-wizard-lvgl-version"
                                        >
                                            LVGL version
                                        </label>
                                        <select
                                            id="new-project-wizard-lvgl-version"
                                            className="form-select"
                                            onChange={action(
                                                event =>
                                                    (wizardModel.lvglVersion =
                                                        event.target.value == "9.2.2" ||
                                                        event.target.value == "9.3.0" || 
                                                        event.target.value == "9.4.0" || 
                                                        event.target.value == "9.5.0"
                                                            ? event.target.value
                                                            : "8.4.0")
                                            )}
                                            value={wizardModel.lvglVersion}
                                        >
                                            <option value="8.4.0">8.4.0</option>
                                            <option value="9.2.2">9.2.2</option>
                                            <option value="9.3.0">9.3.0</option>
                                            <option value="9.4.0">9.4.0</option>
                                            <option value="9.5.0">9.5.0</option>
                                        </select>
                                    </div>
                                )}

                            <div className="mb-3">
                                <label
                                    htmlFor="new-project-wizard-location-input"
                                    className="col-form-label"
                                >
                                    Location
                                </label>
                                <DirectoryBrowserInput
                                    value={wizardModel.location || ""}
                                    onChange={action(
                                        (value: string | undefined) =>
                                            (wizardModel.location = value)
                                    )}
                                />
                                {wizardModel.locationError && (
                                    <div className="form-text text-danger">
                                        {wizardModel.locationError}
                                    </div>
                                )}
                            </div>

                            {!(
                                wizardModel.selectedTemplateProject ||
                                (wizardModel.isSelectedExampleWithGitRepository &&
                                    wizardModel.gitClone)
                            ) && (
                                <div className="mb-3 form-check">
                                    <input
                                        id="new-project-wizard-create-directory-checkbox"
                                        className="form-check-input"
                                        type="checkbox"
                                        checked={wizardModel.createDirectory}
                                        onChange={action(
                                            event =>
                                                (wizardModel.createDirectory =
                                                    event.target.checked)
                                        )}
                                    />
                                    <label
                                        className="form-check-label"
                                        htmlFor="new-project-wizard-create-directory-checkbox"
                                    >
                                        Create directory
                                    </label>
                                </div>
                            )}

                            <div className="mb-3">
                                <label
                                    htmlFor="new-project-wizard-project-path-static"
                                    className="form-label"
                                >
                                    {wizardModel.selectedTemplateProject ||
                                    (wizardModel.isSelectedExampleWithGitRepository &&
                                        wizardModel.gitClone)
                                        ? "Project folder path"
                                        : "Project file path"}
                                </label>
                                <div
                                    id="new-project-wizard-project-path-static"
                                    className="form-control EezStudio_NewProjectWizard_StaticField"
                                >
                                    {(wizardModel.selectedTemplateProject ||
                                    (wizardModel.isSelectedExampleWithGitRepository &&
                                        wizardModel.gitClone)
                                        ? wizardModel.projectFolderPath
                                        : wizardModel.projectFilePath) || (
                                        <span>&nbsp;</span>
                                    )}
                                </div>
                            </div>

                            {wizardModel.isSelectedExampleWithGitRepository && (
                                <div className="mb-3 form-check">
                                    <input
                                        id="new-project-wizard-git-clone-checkbox"
                                        className="form-check-input"
                                        type="checkbox"
                                        checked={wizardModel.gitClone}
                                        onChange={action(
                                            event =>
                                                (wizardModel.gitClone =
                                                    event.target.checked)
                                        )}
                                    />
                                    <label
                                        className="form-check-label"
                                        htmlFor="new-project-wizard-git-clone-checkbox"
                                    >
                                        Clone Git repository
                                    </label>
                                    <div className="form-text">
                                        Check this if you want to download the
                                        entire repository not only eez-project
                                        file and its dependencies.
                                    </div>
                                </div>
                            )}

                            {wizardModel.selectedTemplateProject && (
                                <div className="mb-3 form-check">
                                    <input
                                        id="new-project-wizard-git-init-checkbox"
                                        className="form-check-input"
                                        type="checkbox"
                                        checked={wizardModel.gitInit}
                                        onChange={action(
                                            event =>
                                                (wizardModel.gitInit =
                                                    event.target.checked)
                                        )}
                                    />
                                    <label
                                        className="form-check-label"
                                        htmlFor="new-project-wizard-git-init-checkbox"
                                    >
                                        Initialize as Git repository
                                    </label>
                                </div>
                            )}

                            {wizardModel.section == "templates" &&
                                (wizardModel.type == "applet" ||
                                    wizardModel.type == "resource") && (
                                    <>
                                        <div className="mb-3">
                                            <label className="form-label">
                                                BB3 project file option
                                            </label>

                                            <div className="form-check ms-4">
                                                <input
                                                    id="new-project-wizard-bb3-project-download"
                                                    className="form-check-input"
                                                    type="radio"
                                                    name="new-project-wizard-bb3-project"
                                                    value={"download"}
                                                    checked={
                                                        wizardModel.bb3ProjectOption ==
                                                        "download"
                                                    }
                                                    onChange={action(
                                                        event =>
                                                            (wizardModel.bb3ProjectOption =
                                                                event.target
                                                                    .checked
                                                                    ? "download"
                                                                    : "local")
                                                    )}
                                                />

                                                <label
                                                    className="form-check-label"
                                                    htmlFor="new-project-wizard-bb3-project-download"
                                                >
                                                    Download from GitHub
                                                </label>

                                                {wizardModel.bb3ProjectOption ==
                                                    "download" &&
                                                    wizardModel.bb3ProjectFileDownloadError && (
                                                        <div className="form-text text-danger">
                                                            {
                                                                wizardModel.bb3ProjectFileDownloadError
                                                            }
                                                        </div>
                                                    )}
                                            </div>

                                            <div className="form-check ms-4">
                                                <input
                                                    id="new-project-wizard-bb3-project-local"
                                                    className="form-check-input"
                                                    type="radio"
                                                    name="new-project-wizard-bb3-project"
                                                    value={1}
                                                    checked={
                                                        wizardModel.bb3ProjectOption ==
                                                        "local"
                                                    }
                                                    onChange={action(
                                                        event =>
                                                            (wizardModel.bb3ProjectOption =
                                                                event.target
                                                                    .checked
                                                                    ? "local"
                                                                    : "download")
                                                    )}
                                                />

                                                <label
                                                    className="form-check-label"
                                                    htmlFor="new-project-wizard-bb3-project-local"
                                                >
                                                    I already have a local copy
                                                </label>
                                            </div>
                                        </div>

                                        {wizardModel.bb3ProjectOption ==
                                            "local" && (
                                            <div className="mb-3">
                                                <label
                                                    htmlFor="new-project-wizard-bb3-project-file-path-input"
                                                    className="form-label"
                                                >
                                                    BB3 project file path
                                                </label>
                                                <FileBrowserInput
                                                    id="new-project-wizard-bb3-project-file-path-input"
                                                    value={
                                                        wizardModel.bb3ProjectFile
                                                    }
                                                    onChange={action(
                                                        (
                                                            value:
                                                                | string
                                                                | undefined
                                                        ) =>
                                                            (wizardModel.bb3ProjectFile =
                                                                value)
                                                    )}
                                                />
                                                {wizardModel.bb3ProjectFileError && (
                                                    <div className="form-text text-danger">
                                                        {
                                                            wizardModel.bb3ProjectFileError
                                                        }
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </>
                                )}

                            {wizardModel.section == "templates" &&
                                wizardModel.type == "resource" && (
                                    <div className="mb-3">
                                        <label className="form-label">
                                            Target BB3 firmware
                                        </label>

                                        <div className="form-check ms-4">
                                            <input
                                                id="new-project-wizard-bb3-target-version-v3"
                                                className="form-check-input"
                                                type="radio"
                                                name="new-project-wizard-bb3-target"
                                                value={"v3"}
                                                checked={
                                                    wizardModel.projectVersion ==
                                                    "v3"
                                                }
                                                onChange={action(
                                                    event =>
                                                        (wizardModel.projectVersion =
                                                            event.target.checked
                                                                ? "v3"
                                                                : "v2")
                                                )}
                                            />
                                            <label
                                                className="form-check-label"
                                                htmlFor="new-project-wizard-bb3-target-version-v3"
                                            >
                                                1.8 or newer
                                            </label>
                                        </div>

                                        <div className="form-check ms-4">
                                            <input
                                                id="new-project-wizard-bb3-target-version-v2"
                                                className="form-check-input"
                                                type="radio"
                                                name="new-project-wizard-bb3-target"
                                                value={"v2"}
                                                checked={
                                                    wizardModel.projectVersion ==
                                                    "v2"
                                                }
                                                onChange={action(
                                                    event =>
                                                        (wizardModel.projectVersion =
                                                            event.target.checked
                                                                ? "v2"
                                                                : "v3")
                                                )}
                                            />
                                            <label
                                                className="form-check-label"
                                                htmlFor="new-project-wizard-bb3-target-version-v2"
                                            >
                                                1.7.X or older
                                            </label>
                                        </div>
                                    </div>
                                )}

                            <div className="d-flex justify-content-end">
                                {wizardModel.section == "templates" ? (
                                    <button
                                        className="btn btn-lg btn-success"
                                        onClick={this.onCreateProject}
                                        disabled={
                                            wizardModel.createProjectInProgress
                                        }
                                    >
                                        Create Project
                                    </button>
                                ) : (
                                    <>
                                        <ButtonAction
                                            className="btn-primary"
                                            text="Edit Project"
                                            title="Edit Project"
                                            icon="material:edit"
                                            onClick={this.onCreateProject}
                                            enabled={
                                                !wizardModel.createProjectInProgress
                                            }
                                        />
                                        <ButtonAction
                                            className="btn-secondary"
                                            text={_("home.runProject", "Run Project")}
                                            title={_("home.runProject", "Run Project")}
                                            icon="material:play_arrow"
                                            onClick={this.onRunProject}
                                            enabled={
                                                !wizardModel.createProjectInProgress
                                            }
                                            style={{
                                                marginLeft: 10
                                            }}
                                        />
                                    </>
                                )}
                            </div>

                            {wizardModel.projectCreationError && (
                                <div className="EezStudio_NewProjectWizard_CreationStatus">
                                    <div
                                        className="alert alert-danger"
                                        style={{ flex: 1 }}
                                    >
                                        {wizardModel.projectCreationError}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            );
        }
    }
);

function PlatformDescription({ wizardModel }: { wizardModel: WizardModel }) {
    if (!wizardModel.selectedProjectType) {
        return null;
    }

    if (!wizardModel.selectedProjectType.targetPlatform) {
        return null;
    }

    const showdown = require("showdown");
    const converter = new showdown.Converter();
    const html = {
        __html: converter.makeHtml(
            wizardModel.selectedProjectType.targetPlatform || ""
        )
    };

    const targetPlatformLink =
        wizardModel.selectedProjectType.targetPlatformLink;

    return (
        <div className="EezStudio_NewProjectWizard_ProjectProperties_Section">
            <h6>
                <span>Platform Description</span>
            </h6>
            <div>
                <div className="markdown" dangerouslySetInnerHTML={html} />
                {targetPlatformLink && (
                    <div className="mt-2">
                        <a
                            href="#"
                            onClick={event => {
                                event.preventDefault();
                                openLink(targetPlatformLink);
                            }}
                        >
                            Find more on the platform web site ...
                        </a>
                    </div>
                )}
            </div>
        </div>
    );
}

export const NewProjectWizard = observer(
    class NewProjectWizard extends React.Component<{
        wizardModel: WizardModel;
        modalDialog: IObservableValue<any>;
    }> {
        constructor(props: any) {
            super(props);
        }

        componentDidMount() {
            this.props.wizardModel.mount();
        }

        componentWillUnmount() {
            this.props.wizardModel.unmount();
        }

        render() {
            const { wizardModel } = this.props;
            return (
                <div
                    className={classNames("EezStudio_NewProjectWizard", {
                        disabled: wizardModel.createProjectInProgress
                    })}
                >
                    <SearchInput
                        searchText={wizardModel.searchText}
                        onClear={action(() => {
                            wizardModel.searchText = "";
                        })}
                        onChange={wizardModel.onSearchChange}
                    />

                    <div className="EezStudio_NewProjectWizard_Body">
                        {wizardModel.folders.children.length > 0 ? (
                            <>
                                <div className="EezStudio_NewProjectWizard_Space"></div>
                                <FoldersTree wizardModel={wizardModel} />
                                <ProjectTypesList wizardModel={wizardModel} />
                                <ProjectProperties
                                    wizardModel={wizardModel}
                                    modalDialog={this.props.modalDialog}
                                />
                            </>
                        ) : (
                            <div className="EezStudio_NewProjectWizard_NoProjects">
                                No{" "}
                                {wizardModel.section == "templates"
                                    ? "templates"
                                    : "examples"}{" "}
                                found
                            </div>
                        )}
                    </div>
                </div>
            );
        }
    }
);

export function showNewProjectWizard() {
    const modalDialogObservable = observable.box<any>();

    const [modalDialog] = showDialog(
        <NewProjectWizard
            wizardModel={wizardModelTemplates}
            modalDialog={modalDialogObservable}
        />,
        {
            jsPanel: {
                id: "new-project-wizard",
                title: "New Project",
                width: 1280,
                height: 800
            }
        }
    );

    modalDialogObservable.set(modalDialog);
}

class NameInput extends React.Component<{
    id?: string;
    value: string | undefined;
    onChange: (value: string | undefined) => void;
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}> {
    render() {
        return (
            <input
                type="text"
                id={this.props.id}
                className="form-control"
                value={this.props.value || ""}
                onChange={event => this.props.onChange(event.target.value)}
                onKeyDown={this.props.onKeyDown}
            />
        );
    }
}

class DirectoryBrowserInput extends React.Component<{
    id?: string;
    value: string | undefined;
    onChange: (value: string | undefined) => void;
}> {
    onSelect = async () => {
        const result = await dialog.showOpenDialog(getCurrentWindow(), {
            properties: ["openDirectory"]
        });

        if (result.filePaths && result.filePaths[0]) {
            this.props.onChange(result.filePaths[0]);
        }
    };

    render() {
        return (
            <div className="input-group">
                <input
                    type="text"
                    id={this.props.id}
                    className="form-control"
                    value={this.props.value || ""}
                    onChange={event => this.props.onChange(event.target.value)}
                />
                <>
                    <button
                        className="btn btn-secondary"
                        type="button"
                        onClick={this.onSelect}
                    >
                        &hellip;
                    </button>
                </>
            </div>
        );
    }
}

class FileBrowserInput extends React.Component<{
    id?: string;
    value: string | undefined;
    onChange: (value: string | undefined) => void;
}> {
    onSelect = async () => {
        const result = await dialog.showOpenDialog(getCurrentWindow(), {
            properties: ["openFile"],
            filters: [
                { name: "ZEX Project", extensions: ["zex-project", "eez-project"] },
                { name: "All Files", extensions: ["*"] }
            ]
        });

        if (result.filePaths && result.filePaths[0]) {
            this.props.onChange(result.filePaths[0]);
        }
    };

    render() {
        return (
            <div className="input-group">
                <input
                    type="text"
                    id={this.props.id}
                    className="form-control"
                    value={this.props.value || ""}
                    onChange={event => this.props.onChange(event.target.value)}
                />
                <>
                    <button
                        className="btn btn-secondary"
                        type="button"
                        onClick={this.onSelect}
                    >
                        &hellip;
                    </button>
                </>
            </div>
        );
    }
}

function openLink(url: string) {
    const { shell } = require("electron");
    shell.openExternal(url);
}

export async function confirmOverwrite(description: string) {
    const yesButton = {
        label: "Yes",
        result: true
    };
    const noButton = { label: "No", result: false };

    const os = require("os");

    const buttons: any[] = [];
    if (os.platform() == "win32") {
        buttons.push(yesButton, noButton);
    } else if (os.platform() == "linux") {
        buttons.push(noButton, yesButton);
    } else {
        buttons.push(yesButton, noButton);
    }

    let opts: Electron.MessageBoxOptions = {
        type: "warning",
        title: "ZEX Studio",
        message: "Overwite?",
        detail: description,
        noLink: true,
        buttons: buttons.map(b => b.label),
        defaultId: os.platform() == "linux" ? 0 : 1,
        cancelId: buttons.indexOf(noButton)
    };

    const result = await dialog.showMessageBox(getCurrentWindow(), opts);
    const buttonIndex = result.response;
    return buttons[buttonIndex].result;
}

const Count = observer(
    ({
        label,
        count,
        attention
    }: {
        label: string;
        count: number | undefined;
        attention: boolean;
    }) => {
        return (
            <>
                <span>
                    {label}{" "}
                    {attention && (
                        <div className="EezStudio_AttentionContainer">
                            <div className="EezStudio_AttentionDiv" />
                        </div>
                    )}
                </span>
                {count != undefined && (
                    <span
                        className={classNames(
                            "badge rounded-pill bg-secondary"
                        )}
                    >
                        {count}
                    </span>
                )}
            </>
        );
    }
);
