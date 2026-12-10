import type { ProjectEditorTab, Tabs } from "home/tabs-store";
import type { ProjectEditorFeature } from "project-editor/store/features";
import type { IDocumentSearch } from "project-editor/core/search";
import type { DataContext } from "project-editor/features/variable/variable";
import type { RemoteRuntime } from "project-editor/flow/runtime/remote-runtime";
import type { WasmRuntime } from "project-editor/flow/runtime/wasm-runtime";
import type { EezGuiLiteWasmRuntime } from "project-editor/eez-gui-lite/wasm-runtime";
import type { DebugInfoRuntime } from "project-editor/flow/runtime/debug-info-runtime";
import type {
    build,
    backgroundCheck,
    buildExtensions
} from "project-editor/build/build";
import type {
    checkAssetId,
    getFlow,
    getPage,
    getProject,
    Project,
    ImportDirective,
    BuildFile
} from "project-editor/project/project";
import type { Page } from "project-editor/features/page/page";
import type {
    ActionComponent,
    Component,
    Widget,
    getComponent,
    getWidget,
    getWidgetParent,
    CustomInput,
    CustomOutput,
    createActionComponentClass,
    makeExpressionProperty,
    checkProperty
} from "project-editor/flow/component";
import type {
    Glyph
} from "project-editor/features/font/font";
import type { Flow, FlowFragment } from "project-editor/flow/flow";
import type { ConnectionLine } from "project-editor/flow/connection-line";
import type { ComponentGroup } from "project-editor/flow/component-group";
import type { Action } from "project-editor/features/action/action";
import type {
    ScpiCommand,
    ScpiSubsystem
} from "project-editor/features/scpi/scpi";
import type { getObjectVariableTypeFromType } from "project-editor/features/variable/value-type";
import type {
    Bitmap,
    getBitmapData
} from "project-editor/features/bitmap/bitmap";
import type { Font } from "project-editor/features/font/font";
import type {
    migrateProjectVersion,
    migrateProjectType
} from "project-editor/project/migrate-project";
import type {
    getNavigationObject,
    navigateTo,
    selectObject
} from "project-editor/project/ui/NavigationComponentFactory";
import type {
    createEditorState,
    getEditorComponent,
    getAncestorWithEditorComponent
} from "project-editor/project/ui/EditorComponentFactory";
import type { browseGlyph } from "project-editor/features/font/FontEditor";
import type { Variable } from "project-editor/features/variable/variable";
import type {
    OutputActionComponent,
    CallActionActionComponent,
    CommentActionComponent
} from "project-editor/flow/components/actions";
import type {
    ContainerWidget,
    UserWidgetWidget,
    ListWidget,
    SelectWidget
} from "project-editor/flow/components/widgets";
import type {
    TextWidget,
    MultilineTextWidget,
    ButtonWidget,
    BarGraphWidget
} from "project-editor/flow/components/widgets/eez-gui";
import type { ArrayProperty } from "project-editor/ui-components/PropertyGrid/ArrayElementProperty";
import type { EmbeddedPropertyGrid } from "project-editor/ui-components/PropertyGrid/EmbeddedPropertyGrid";
import type {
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
import type {
    ZzxWidget,
    ZzxScreenWidget,
    ZzxContainerWidget,
    ZzxPanelWidget,
    ZzxUserWidgetWidget,
    ZzxTabWidget,
    ZzxRollerWidget,
    ZzxButtonMatrixWidget,
    ZzxLedWidget,
    ZzxTabviewWidget,
    ZzxDropdownWidget
} from "project-editor/zzx/widgets/internal";
import type {
    ZzxV3Widget,
    ZzxV3ScreenWidget,
    ZzxV3ContainerWidget,
    ZzxV3PanelWidget,
    ZzxV3UserWidgetWidget,
    ZzxV3TabWidget,
    ZzxV3RollerWidget,
    ZzxV3ButtonMatrixWidget,
    ZzxV3LedWidget,
    ZzxV3TabviewWidget,
    ZzxV3DropdownWidget
} from "project-editor/zzx-v3/widgets/internal";
import type { LVGLStyle } from "project-editor/lvgl/style";
import type { ZzxStyle } from "project-editor/zzx/style";
import type { Property } from "project-editor/ui-components/PropertyGrid/Property";
import type { getProjectStore } from "project-editor/store";

import type {
    Structure,
    StructureField,
    Enum,
    EnumMember
} from "project-editor/features/variable/variable";

import type { Style } from "project-editor/features/style/style";
import type { evalProperty } from "project-editor/flow/helper";
import type { migrateLvglVersion } from "project-editor/lvgl/migrate";
import type { FlowTabState } from "project-editor/flow/flow-tab-state";
import type { Color, ThemeColorsClipboardData } from "project-editor/features/style/theme";
import type { UserProperty } from "project-editor/flow/user-property";
import type { LVGLActionComponent } from "project-editor/lvgl/actions";
import type { ZzxActionComponent } from "project-editor/zzx/actions";
import type { FlowEditor } from "project-editor/flow/editor/editor";
import type { newComponentMenuItem } from "project-editor/flow/editor/ComponentsPalette";

import type { LVGLPageEditorRuntime } from "project-editor/lvgl/page-runtime";
import type { ZzxPageEditorRuntime } from "project-editor/zzx/page-runtime";

export interface IProjectEditor {
    homeTabs?: Tabs;
    ProjectEditorTabClass: typeof ProjectEditorTab;
    DataContextClass: typeof DataContext;
    extensions: ProjectEditorFeature[];
    documentSearch: IDocumentSearch;
    RemoteRuntimeClass: typeof RemoteRuntime;
    WasmRuntimeClass: typeof WasmRuntime;
    EezGuiLiteWasmRuntimeClass: typeof EezGuiLiteWasmRuntime
    DebugInfoRuntimeClass: typeof DebugInfoRuntime;
    build: {
        buildProject: typeof build;
        backgroundCheck: typeof backgroundCheck;
        buildExtensions: typeof buildExtensions;
    };
    ProjectClass: typeof Project;
    FlowClass: typeof Flow;
    FlowFragmentClass: typeof FlowFragment;
    PageClass: typeof Page;
    ActionClass: typeof Action;
    ComponentClass: typeof Component;
    ActionComponentClass: typeof ActionComponent;
    CommentActionComponentClass: typeof CommentActionComponent;
    WidgetClass: typeof Widget;
    ConnectionLineClass: typeof ConnectionLine;
    ComponentGroupClass: typeof ComponentGroup;
    UserWidgetWidgetClass: typeof UserWidgetWidget;
    SelectWidgetClass: typeof SelectWidget;
    ContainerWidgetClass: typeof ContainerWidget;
    ListWidgetClass: typeof ListWidget;
    TextWidgetClass: typeof TextWidget;
    MultilineTextWidgetClass: typeof MultilineTextWidget;
    ButtonWidgetClass: typeof ButtonWidget;
    BarGraphWidgetClass: typeof BarGraphWidget;
    OutputActionComponentClass: typeof OutputActionComponent;
    CallActionActionComponentClass: typeof CallActionActionComponent;
    VariableClass: typeof Variable;
    UserPropertyClass: typeof UserProperty;
    GlyphClass: typeof Glyph;
    ScpiCommandClass: typeof ScpiCommand;
    ScpiSubsystemClass: typeof ScpiSubsystem;
    StyleClass: typeof Style;
    BitmapClass: typeof Bitmap;
    FontClass: typeof Font;
    ColorClass: typeof Color;
    ThemeColorsClipboardDataClass: typeof ThemeColorsClipboardData;
    LVGLWidgetClass: typeof LVGLWidget;
    LVGLScreenWidgetClass: typeof LVGLScreenWidget;
    LVGLContainerWidgetClass: typeof LVGLContainerWidget;
    LVGLPanelWidgetClass: typeof LVGLPanelWidget;
    LVGLUserWidgetWidgetClass: typeof LVGLUserWidgetWidget;
    LVGLTabviewWidgetClass: typeof LVGLTabviewWidget;
    LVGLTabWidgetClass: typeof LVGLTabWidget;
    LVGLDropdownWidgetClass: typeof LVGLDropdownWidget;
    LVGLRollerWidgetClass: typeof LVGLRollerWidget;
    LVGLButtonMatrixWidgetClass: typeof LVGLButtonMatrixWidget;
    LVGLLedWidgetClass: typeof LVGLLedWidget;
    LVGLStyleClass: typeof LVGLStyle;
    LVGLActionComponentClass: typeof LVGLActionComponent;
    ZzxWidgetClass: typeof ZzxWidget;
    ZzxScreenWidgetClass: typeof ZzxScreenWidget;
    ZzxContainerWidgetClass: typeof ZzxContainerWidget;
    ZzxPanelWidgetClass: typeof ZzxPanelWidget;
    ZzxUserWidgetWidgetClass: typeof ZzxUserWidgetWidget;
    ZzxTabviewWidgetClass: typeof ZzxTabviewWidget;
    ZzxTabWidgetClass: typeof ZzxTabWidget;
    ZzxDropdownWidgetClass: typeof ZzxDropdownWidget;
    ZzxRollerWidgetClass: typeof ZzxRollerWidget;
    ZzxButtonMatrixWidgetClass: typeof ZzxButtonMatrixWidget;
    ZzxLedWidgetClass: typeof ZzxLedWidget;
    ZzxV3WidgetClass: typeof ZzxV3Widget;
    ZzxV3ScreenWidgetClass: typeof ZzxV3ScreenWidget;
    ZzxV3ContainerWidgetClass: typeof ZzxV3ContainerWidget;
    ZzxV3PanelWidgetClass: typeof ZzxV3PanelWidget;
    ZzxV3UserWidgetWidgetClass: typeof ZzxV3UserWidgetWidget;
    ZzxV3TabviewWidgetClass: typeof ZzxV3TabviewWidget;
    ZzxV3TabWidgetClass: typeof ZzxV3TabWidget;
    ZzxV3DropdownWidgetClass: typeof ZzxV3DropdownWidget;
    ZzxV3RollerWidgetClass: typeof ZzxV3RollerWidget;
    ZzxV3ButtonMatrixWidgetClass: typeof ZzxV3ButtonMatrixWidget;
    ZzxV3LedWidgetClass: typeof ZzxV3LedWidget;
    ZzxStyleClass: typeof ZzxStyle;
    ZzxActionComponentClass: typeof ZzxActionComponent;
    LVGLPageEditorRuntimeClass: typeof LVGLPageEditorRuntime;
    ZzxPageEditorRuntimeClass: typeof ZzxPageEditorRuntime;
    getProject: typeof getProject;
    getProjectStore: typeof getProjectStore;
    getFlow: typeof getFlow;
    getPage: typeof getPage;
    getObjectVariableTypeFromType: typeof getObjectVariableTypeFromType;
    getComponent: typeof getComponent;
    getWidget: typeof getWidget;
    getWidgetParent: typeof getWidgetParent;
    getBitmapData: typeof getBitmapData;
    migrateProjectVersion: typeof migrateProjectVersion;
    migrateProjectType: typeof migrateProjectType;
    migrateLvglVersion: typeof migrateLvglVersion;
    getNavigationObject: typeof getNavigationObject;
    navigateTo: typeof navigateTo;
    selectObject: typeof selectObject;
    getEditorComponent: typeof getEditorComponent;
    getAncestorWithEditorComponent: typeof getAncestorWithEditorComponent;
    createEditorState: typeof createEditorState;
    browseGlyph: typeof browseGlyph;
    checkAssetId: typeof checkAssetId;
    Property: typeof Property;
    ArrayProperty: typeof ArrayProperty;
    EmbeddedPropertyGrid: typeof EmbeddedPropertyGrid;
    StructureClass: typeof Structure;
    StructureFieldClass: typeof StructureField;
    EnumClass: typeof Enum;
    EnumMemberClass: typeof EnumMember;
    CustomInputClass: typeof CustomInput;
    CustomOutputClass: typeof CustomOutput;
    ImportDirectiveClass: typeof ImportDirective;
    createActionComponentClass: typeof createActionComponentClass;
    makeExpressionProperty: typeof makeExpressionProperty;
    evalProperty: typeof evalProperty;
    checkProperty: typeof checkProperty;
    FlowTabStateClass: typeof FlowTabState;
    BuildFileClass: typeof BuildFile;
    FlowEditorClass: typeof FlowEditor;
    newComponentMenuItem: typeof newComponentMenuItem;
}

export const ProjectEditor: IProjectEditor = {} as any;
