import { IEezObject, ProjectType } from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import type { Project } from "project-editor/project/project";
import {
    ValueType,
    isEnumType
} from "project-editor/features/variable/value-type";

////////////////////////////////////////////////////////////////////////////////

export enum RuntimeType {
    NONE,
    WASM,
    REMOTE
}

////////////////////////////////////////////////////////////////////////////////

class ProjectTypeTraits {
    constructor(public project: Project) {}

    get id() {
        return -1;
    }

    get isFirmware() {
        return false;
    }

    get isFirmwareModule() {
        return false;
    }

    get isModule() {
        return false;
    }

    get isResource() {
        return false;
    }

    get isApplet() {
        return false;
    }

    get isDashboard() {
        return false;
    }

    get isLVGL() {
        return false;
    }

    get isIEXT() {
        return false;
    }


    get isEezFlowLite() {
        return false;
    }

    get isEezGuiLite() {
        return false;
    }

    get isZZX() {
        return false;
    }

    get isZZXV3() {
        return false;
    }

    // zZX V1：渲染后端是 ZZX 运行时，位图与字体走 ZZX 那套选项
    get isZZXV1() {
        return this.isZZX && !this.isZZXV3;
    }

    get hasFlowSupport() {
        return false;
    }

    get runtimeType() {
        return RuntimeType.NONE;
    }

    get hasDisplaySizeProperty() {
        return false;
    }

    isVariableTypeSupportedAsNative(type: ValueType) {
        return false;
    }
}

////////////////////////////////////////////////////////////////////////////////

class FirmwareProjectTypeTraits extends ProjectTypeTraits {
    override get id() {
        return 1;
    }

    override get isFirmware() {
        return true;
    }

    override get hasFlowSupport() {
        return this.project.settings.general.flowSupport;
    }
    override get runtimeType(): RuntimeType {
        return this.hasFlowSupport ? RuntimeType.WASM : RuntimeType.NONE;
    }

    override get hasDisplaySizeProperty() {
        return true;
    }

    isVariableTypeSupportedAsNative(type: ValueType) {
        return true;
    }
}

class FirmwareModuleProjectTypeTraits extends FirmwareProjectTypeTraits {
    override get id() {
        return 2;
    }

    override get isFirmwareModule() {
        return true;
    }

    override get runtimeType() {
        return RuntimeType.NONE;
    }
}

class ResourceProjectTypeTraits extends FirmwareProjectTypeTraits {
    override get id() {
        return 3;
    }

    override get isResource() {
        return true;
    }

    override get runtimeType() {
        return RuntimeType.NONE;
    }

    override get hasDisplaySizeProperty() {
        return false;
    }

    isVariableTypeSupportedAsNative(type: ValueType) {
        return false;
    }
}

class AppletProjectTypeTraits extends FirmwareProjectTypeTraits {
    override get id() {
        return 4;
    }

    override get isApplet() {
        return true;
    }

    override get hasFlowSupport() {
        return true;
    }

    override get runtimeType() {
        return RuntimeType.REMOTE;
    }

    override get hasDisplaySizeProperty() {
        return false;
    }

    isVariableTypeSupportedAsNative(type: ValueType) {
        return false;
    }
}

////////////////////////////////////////////////////////////////////////////////

class DashboardProjectTypeTraits extends ProjectTypeTraits {
    override get id() {
        return 5;
    }

    override get isDashboard() {
        return true;
    }

    override get hasFlowSupport() {
        return true;
    }

    override get runtimeType() {
        return RuntimeType.WASM;
    }

    override get hasDisplaySizeProperty() {
        return false;
    }

    override isVariableTypeSupportedAsNative(type: ValueType) {
        return false;
    }
}

////////////////////////////////////////////////////////////////////////////////

class LVGLProjectTypeTraits extends ProjectTypeTraits {
    override get id() {
        return 6;
    }

    override get isLVGL() {
        return true;
    }

    override get hasFlowSupport() {
        return this.project.settings.general.flowSupport;
    }

    override get runtimeType() {
        return RuntimeType.WASM;
    }

    override get hasDisplaySizeProperty() {
        return true;
    }

    override isVariableTypeSupportedAsNative(type: ValueType) {
        return (
            isEnumType(type) ||
            type == "integer" ||
            type == "float" ||
            type == "double" ||
            type == "boolean" ||
            type == "string"
        );
    }
}

////////////////////////////////////////////////////////////////////////////////

class IEXTProjectTypeTraits extends ProjectTypeTraits {
    override get id() {
        return 7;
    }

    override get isIEXT() {
        return true;
    }
}

////////////////////////////////////////////////////////////////////////////////

class EezGuiLiteProjectTypeTraits extends FirmwareProjectTypeTraits {
    override get id() {
        return 8;
    }

    override get isEezFlowLite() {
        return true;
    }

    override get isEezGuiLite() {
        return true;
    }
}

////////////////////////////////////////////////////////////////////////////////

// zZX-超值型: 复用 LVGL 全部工程化能力（组件面板 / 属性 / 运行时 / 模板）
// 通过继承 LVGLProjectTypeTraits，所有 isLVGLProject(...) 自动为 zZX 返回 true
class ZZXProjectTypeTraits extends LVGLProjectTypeTraits {
    override get id() {
        return 9;
    }
    override get isLVGL() {
        return false;
    }
    override get isZZX() {
        return true;
    }
}

// V3 uses the LVGL widget set and the LVGL page runtime
class ZZXV3ProjectTypeTraits extends ZZXProjectTypeTraits {
    override get id() {
        return 10;
    }
    override get isLVGL() {
        return true;
    }
    override get isZZXV3() {
        return true;
    }
}

////////////////////////////////////////////////////////////////////////////////

export function isDashboardProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isDashboard;
}

export function isNotDashboardProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return !project.projectTypeTraits.isDashboard;
}

export function isFirmwareWithFlowSupportProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return (
        project.projectTypeTraits.isFirmware &&
        project.projectTypeTraits.hasFlowSupport
    );
}

export function isFirmwareProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return (
        project.projectTypeTraits.isFirmware ||
        project.projectTypeTraits.isFirmwareModule ||
        project.projectTypeTraits.isResource ||
        project.projectTypeTraits.isApplet
    );
}

export function isNotFirmwareProject(object: IEezObject) {
    return !isFirmwareProject(object);
}

export function isAppletProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isApplet;
}

export function hasFlowSupport(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.hasFlowSupport;
}

export function hasNotFlowSupport(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return !project.projectTypeTraits.hasFlowSupport;
}

export function isDashboardOrApplet(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return (
        project.projectTypeTraits.isDashboard ||
        project.projectTypeTraits.isApplet
    );
}

export function isProjectWithFlowSupport(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.hasFlowSupport;
}

export function isNotProjectWithFlowSupport(object: IEezObject) {
    return !isProjectWithFlowSupport(object);
}

export function isV1Project(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.settings.general.projectVersion === "v1";
}

export function isNotV1Project(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.settings.general.projectVersion !== "v1";
}

export function isV3OrNewerProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return (
        project.settings.general.projectVersion !== "v1" &&
        project.settings.general.projectVersion !== "v2"
    );
}

export function isLVGLProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isLVGL || project.projectTypeTraits.isZZX;
}

export function isNotLVGLProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return !project.projectTypeTraits.isLVGL && !project.projectTypeTraits.isZZX;
}

// zZX project type (ZZX runtime based). It reuses the LVGL infrastructure but
// with its own image and font characteristics.
export function isZZXProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isZZX;
}

// zZX V3 工程：渲染后端是 LVGL
export function isZZXV3Project(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isZZXV3;
}

// zZX V1 工程：渲染后端是 ZZX 运行时
export function isZZXV1Project(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return (
        project.projectTypeTraits.isZZX && !project.projectTypeTraits.isZZXV3
    );
}

export function isIEXTProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isIEXT;
}

export function isNotScpiProject(object: IEezObject) {
    const projectStore = ProjectEditor.getProjectStore(object);
    return !projectStore.isScpiInstrument;
}

export function isEezFlowLiteProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isEezFlowLite;
}

export function isEezGuiLiteProject(object: IEezObject) {
    const project = ProjectEditor.getProject(object);
    return project.projectTypeTraits.isEezGuiLite;
}

////////////////////////////////////////////////////////////////////////////////

export function createProjectTypeTraits(project: Project) {
    const projectType = project.settings.general.projectType;
    if (projectType === ProjectType.FIRMWARE)
        return new FirmwareProjectTypeTraits(project);
    if (projectType === ProjectType.FIRMWARE_MODULE)
        return new FirmwareModuleProjectTypeTraits(project);
    if (projectType === ProjectType.RESOURCE)
        return new ResourceProjectTypeTraits(project);
    if (projectType === ProjectType.APPLET)
        return new AppletProjectTypeTraits(project);
    if (projectType === ProjectType.DASHBOARD)
        return new DashboardProjectTypeTraits(project);
    if (projectType === ProjectType.LVGL)
        return new LVGLProjectTypeTraits(project);
    if (projectType === ProjectType.IEXT)
        return new IEXTProjectTypeTraits(project);
    if (projectType === ProjectType.EEZ_GUI_LITE)
        return new EezGuiLiteProjectTypeTraits(project);
    if (projectType === ProjectType.ZZX) {
        return new ZZXProjectTypeTraits(project);
    }
    if (projectType === ProjectType.ZZX_V3) {
        return new ZZXV3ProjectTypeTraits(project);
    }

    return new ProjectTypeTraits(project);
}
