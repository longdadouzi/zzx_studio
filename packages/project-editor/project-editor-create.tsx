import type { ProjectEditorTab, Tabs } from "home/tabs-store";

import { getProjectFeatures } from "project-editor/store/features";
import { CurrentSearch, isReferenced } from "project-editor/core/search";
import { DataContext } from "project-editor/features/variable/variable";

import type { IProjectEditor } from "project-editor/project-editor-interface";
import { RemoteRuntime } from "project-editor/flow/runtime/remote-runtime";
import { WasmRuntime } from "project-editor/flow/runtime/wasm-runtime";

import { DebugInfoRuntime } from "project-editor/flow/runtime/debug-info-runtime";
import {
    build as buildProject,
    backgroundCheck,
    buildExtensions
} from "project-editor/build/build";
import {
    getProject,
    getFlow,
    Project,
    checkObjectReference,
    checkAssetId,
    ImportDirective,
    BuildFile,
    getPage
} from "project-editor/project/project";

import {
    ActionComponent,
    Component,
    getComponent,
    getWidget,
    getWidgetParent,
    CustomInput,
    CustomOutput,
    createActionComponentClass,
    makeExpressionProperty,
    checkProperty
} from "project-editor/flow/component";

import { Page } from "project-editor/features/page/page";
import { Widget } from "project-editor/flow/component";
import { Glyph } from "project-editor/features/font/font";
import { Flow, FlowFragment } from "project-editor/flow/flow";
import { ConnectionLine } from "project-editor/flow/connection-line";
import { ComponentGroup } from "project-editor/flow/component-group";
import { Action } from "project-editor/features/action/action";
import { ScpiCommand, ScpiSubsystem } from "project-editor/features/scpi/scpi";
import { getObjectVariableTypeFromType } from "project-editor/features/variable/value-type";

// ACTIONS
import {
    OutputActionComponent,
    CallActionActionComponent,
    CommentActionComponent
} from "project-editor/flow/components/actions";
import "project-editor/flow/components/actions/execute-command";
import "project-editor/flow/components/actions/stream";
import "project-editor/flow/components/actions/file";
import "project-editor/flow/components/actions/instrument";
import "project-editor/flow/components/actions/regexp";
import "project-editor/flow/components/actions/serial";
import "project-editor/flow/components/actions/http";
import "project-editor/flow/components/actions/json";
import "project-editor/flow/components/actions/python";
import "project-editor/flow/components/actions/mqtt-actions";
import "project-editor/flow/components/actions/csv";
import "project-editor/flow/components/actions/modbus";
import "project-editor/flow/components/actions/tabulator";
import "project-editor/flow/components/actions/tcp";
import "project-editor/lvgl/actions";

// WIDGETS
import {
    ContainerWidget,
    UserWidgetWidget,
    ListWidget,
    SelectWidget
} from "project-editor/flow/components/widgets";
import "project-editor/flow/components/widgets/dashboard";

import {
    LVGLWidget,
    LVGLScreenWidget,
    LVGLContainerWidget,
    LVGLPanelWidget,
    LVGLUserWidgetWidget,
    LVGLTabWidget,
    LVGLRollerWidget,
    LVGLButtonMatrixWidget,
    LVGLLedWidget,
    LVGLTabviewWidget,
    LVGLDropdownWidget
} from "project-editor/lvgl/widgets";

// ACTIONS: udp
import "project-editor/flow/components/actions/udp";

import { Bitmap, getBitmapData } from "project-editor/features/bitmap/bitmap";
import { Font } from "project-editor/features/font/font";
import {
    migrateProjectVersion,
    migrateProjectType
} from "project-editor/project/migrate-project";
import {
    getNavigationObject,
    navigateTo,
    selectObject
} from "project-editor/project/ui/NavigationComponentFactory";
import {
    createEditorState,
    getEditorComponent,
    getAncestorWithEditorComponent
} from "project-editor/project/ui/EditorComponentFactory";
import { browseGlyph } from "project-editor/features/font/FontEditor";
import { Variable } from "project-editor/features/variable/variable";
import { ArrayProperty } from "project-editor/ui-components/PropertyGrid/ArrayElementProperty";
import { EmbeddedPropertyGrid } from "project-editor/ui-components/PropertyGrid/EmbeddedPropertyGrid";
import { LVGLStyle } from "project-editor/lvgl/style";
import { ZexStyle } from "project-editor/zex/style";
import { Property } from "./ui-components/PropertyGrid/Property";
import { getProjectStore } from "project-editor/store";

import {
    Structure,
    StructureField,
    Enum,
    EnumMember
} from "project-editor/features/variable/variable";

import { Style } from "project-editor/features/style/style";

import { evalProperty } from "project-editor/flow/helper";
import { migrateLvglVersion } from "./lvgl/migrate";
import { FlowTabState } from "project-editor/flow/flow-tab-state";
import { Color, ThemeColorsClipboardData } from "project-editor/features/style/theme";
import { UserProperty } from "./flow/user-property";
import { LVGLActionComponent } from "project-editor/lvgl/actions";
import { ZexActionComponent } from "project-editor/zex/actions";
import "project-editor/zex/setvalue-action";
import "project-editor/zex/trigger-action";
import "project-editor/zex/encoder-action";
import "project-editor/zex/swipe-action";
import "project-editor/zex/keylist-action";
import "project-editor/zex/send-data-action";
import "project-editor/zex/recv-data-action";
import "project-editor/zex/meter-action";
import "project-editor/zex/pid-action";
import "project-editor/zex-v3/actions";
import "project-editor/zex-v3/encoder-action";
import "project-editor/zex-v3/swipe-action";
import "project-editor/zex-v3/keylist-action";
import "project-editor/zex-v3/send-data-action";
import "project-editor/zex-v3/recv-data-action";
import "project-editor/zex-v3/meter-action";
import "project-editor/zex-v3/pid-action";
import "project-editor/zex/widgets";
import "project-editor/zex-v3/widgets";
import { FlowEditor } from "project-editor/flow/editor/editor";
import { newComponentMenuItem } from "project-editor/flow/editor/ComponentsPalette";

import { LVGLPageEditorRuntime } from "project-editor/lvgl/page-runtime";
import { ZexPageEditorRuntime } from "project-editor/zex/page-runtime";
import {
    ZexWidget,
    ZexScreenWidget,
    ZexContainerWidget,
    ZexPanelWidget,
    ZexUserWidgetWidget,
    ZexTabWidget,
    ZexRollerWidget,
    ZexButtonMatrixWidget,
    ZexLedWidget,
    ZexTabviewWidget,
    ZexDropdownWidget
} from "project-editor/zex/widgets/internal";
import {
    ZexV3Widget,
    ZexV3ScreenWidget,
    ZexV3ContainerWidget,
    ZexV3PanelWidget,
    ZexV3UserWidgetWidget,
    ZexV3TabWidget,
    ZexV3RollerWidget,
    ZexV3ButtonMatrixWidget,
    ZexV3LedWidget,
    ZexV3TabviewWidget,
    ZexV3DropdownWidget
} from "project-editor/zex-v3/widgets/internal";

export async function createProjectEditor(
    homeTabs: Tabs | undefined,
    ProjectEditorTabClass: typeof ProjectEditorTab
) {
    // (window as any).__eezProjectMigration = {
    //     displaySourceWidth: 480,
    //     displaySourceHeight: 272,
    //     displayTargetWidth: 800,
    //     displayTargetHeight: 480,
    //     fonts: {
    //         // Oswald_9: "Oswald_12",
    //         // Oswald_12: "Oswald_17",
    //         // Oswald_17: "Oswald_24"
    //     }
    // };

    const projectEditor: IProjectEditor = {
        homeTabs,
        ProjectEditorTabClass,
        DataContextClass: DataContext,
        extensions: getProjectFeatures(),
        documentSearch: {
            CurrentSearch,
            isReferenced,
            checkObjectReference
        },
        RemoteRuntimeClass: RemoteRuntime,
        WasmRuntimeClass: WasmRuntime,

        DebugInfoRuntimeClass: DebugInfoRuntime,
        build: {
            buildProject,
            backgroundCheck,
            buildExtensions
        },
        ProjectClass: Project,
        FlowClass: Flow,
        FlowFragmentClass: FlowFragment,
        PageClass: Page,
        ActionClass: Action,
        ComponentClass: Component,
        ActionComponentClass: ActionComponent,
        CommentActionComponentClass: CommentActionComponent,
        WidgetClass: Widget,
        ConnectionLineClass: ConnectionLine,
        ComponentGroupClass: ComponentGroup,
        UserWidgetWidgetClass: UserWidgetWidget,
        SelectWidgetClass: SelectWidget,
        ContainerWidgetClass: ContainerWidget,
        ListWidgetClass: ListWidget,

        OutputActionComponentClass: OutputActionComponent,
        CallActionActionComponentClass: CallActionActionComponent,
        VariableClass: Variable,
        UserPropertyClass: UserProperty,
        GlyphClass: Glyph,
        ScpiCommandClass: ScpiCommand,
        ScpiSubsystemClass: ScpiSubsystem,
        StyleClass: Style,
        BitmapClass: Bitmap,
        FontClass: Font,
        ColorClass: Color,
        ThemeColorsClipboardDataClass: ThemeColorsClipboardData,
        LVGLWidgetClass: LVGLWidget,
        LVGLScreenWidgetClass: LVGLScreenWidget,
        LVGLContainerWidgetClass: LVGLContainerWidget,
        LVGLPanelWidgetClass: LVGLPanelWidget,
        LVGLUserWidgetWidgetClass: LVGLUserWidgetWidget,
        LVGLTabviewWidgetClass: LVGLTabviewWidget,
        LVGLTabWidgetClass: LVGLTabWidget,
        LVGLDropdownWidgetClass: LVGLDropdownWidget,
        LVGLRollerWidgetClass: LVGLRollerWidget,
        LVGLButtonMatrixWidgetClass: LVGLButtonMatrixWidget,
        LVGLLedWidgetClass: LVGLLedWidget,
        LVGLStyleClass: LVGLStyle,
        LVGLActionComponentClass: LVGLActionComponent,
        LVGLPageEditorRuntimeClass: LVGLPageEditorRuntime,
        ZexWidgetClass: ZexWidget,
        ZexScreenWidgetClass: ZexScreenWidget,
        ZexContainerWidgetClass: ZexContainerWidget,
        ZexPanelWidgetClass: ZexPanelWidget,
        ZexUserWidgetWidgetClass: ZexUserWidgetWidget,
        ZexTabviewWidgetClass: ZexTabviewWidget,
        ZexTabWidgetClass: ZexTabWidget,
        ZexDropdownWidgetClass: ZexDropdownWidget,
        ZexRollerWidgetClass: ZexRollerWidget,
        ZexButtonMatrixWidgetClass: ZexButtonMatrixWidget,
        ZexLedWidgetClass: ZexLedWidget,
        ZexV3WidgetClass: ZexV3Widget,
        ZexV3ScreenWidgetClass: ZexV3ScreenWidget,
        ZexV3ContainerWidgetClass: ZexV3ContainerWidget,
        ZexV3PanelWidgetClass: ZexV3PanelWidget,
        ZexV3UserWidgetWidgetClass: ZexV3UserWidgetWidget,
        ZexV3TabviewWidgetClass: ZexV3TabviewWidget,
        ZexV3TabWidgetClass: ZexV3TabWidget,
        ZexV3DropdownWidgetClass: ZexV3DropdownWidget,
        ZexV3RollerWidgetClass: ZexV3RollerWidget,
        ZexV3ButtonMatrixWidgetClass: ZexV3ButtonMatrixWidget,
        ZexV3LedWidgetClass: ZexV3LedWidget,
        ZexStyleClass: ZexStyle,
        ZexActionComponentClass: ZexActionComponent,
        ZexPageEditorRuntimeClass: ZexPageEditorRuntime,
        getProject,
        getProjectStore,
        getFlow,
        getPage,
        getObjectVariableTypeFromType,
        getComponent,
        getWidget,
        getWidgetParent,
        getBitmapData,
        migrateProjectVersion,
        migrateProjectType,
        migrateLvglVersion,
        getNavigationObject,
        navigateTo,
        selectObject,
        getEditorComponent,
        getAncestorWithEditorComponent,
        createEditorState,
        browseGlyph,
        checkAssetId,
        Property,
        ArrayProperty,
        EmbeddedPropertyGrid,
        StructureClass: Structure,
        StructureFieldClass: StructureField,
        EnumClass: Enum,
        EnumMemberClass: EnumMember,
        CustomInputClass: CustomInput,
        CustomOutputClass: CustomOutput,
        ImportDirectiveClass: ImportDirective,
        createActionComponentClass,
        makeExpressionProperty,
        evalProperty,
        checkProperty,
        FlowTabStateClass: FlowTabState,
        BuildFileClass: BuildFile,
        FlowEditorClass: FlowEditor,
        newComponentMenuItem
    };

    return projectEditor;
}
