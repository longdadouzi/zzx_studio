# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build Commands

```bash
npm install          # Install dependencies (use Git Bash on Windows, not cmd.exe)
npm run build       # Full production build (TypeScript, LESS, WASM, LVGL tools, electron-builder config)
npm start           # Launch Electron app in development mode
npm run watch       # Development watch mode (gulp + tsc in parallel)
npm run dist        # Create distribution packages (Windows/Linux)
npm run dist-mac-x64   # macOS x64 build
npm run dist-mac-arm64 # macOS ARM64 build
```

**Note:** Node.js 16.x or newer is required. On Linux also install `libudev-dev libnss3`.

### Windows Build Notes

On Windows with Node.js 22+ and Visual Studio 2022, you may encounter `node-gyp` version detection issues. The `@electron/node-gyp` bundled with Electron only supports VS versions up to Node.js 21, and VS2022 reports versionMajor=18 which is not recognized.

**If build fails with VS detection errors:**
1. Edit `node_modules/@electron/node-gyp/lib/find-visualstudio.js`
2. Change `ret.versionMajor === 17` to `ret.versionMajor === 17 || ret.versionMajor === 18`
3. Remove Node.js version checks that block `this.nodeSemver.major >= 22`

**After `npm install --ignore-scripts` on Windows:**
1. Run `node node_modules/electron/install.js` to download Electron binaries
2. Use `npx electron-rebuild` to rebuild native modules (better-sqlite3, serialport, koffi, lz4) for Electron's Node.js version

## Architecture Overview

### Monorepo Structure

This is a **monorepo** using npm workspaces under `packages/`:

| Package | Purpose |
|---------|---------|
| `main/` | Electron main process |
| `home/` | Home window renderer (React entry point) |
| `project-editor/` | Visual editor for Flowcharts, LVGL GUIs, Pages, Styles |
| `instrument/` | SCPI instrument controller and connection interfaces |
| `eez-studio-ui/` | Shared React UI components |
| `eez-studio-shared/` | Shared utilities, database layer, SCPI parser, MobX store |
| `eez-studio-types/` | TypeScript type definitions |
| `notebook/` | Notebook extension |
| `shortcuts/` | Hotkey/shortcut management |
| `db-services/` | Database services |
| `basic-measurements/` | FFT and measurement algorithms |
| `pdf-services/` | PDF generation |

### Entry Points

- **Main process**: `packages/main/main.ts`
- **Home window**: `packages/home/main.tsx` + `packages/home/index.html`
- **Project editor**: `packages/project-editor/project-editor-bootstrap.tsx` (dynamically imported via `initProjectEditor()`)

### Technology Stack

- **Electron 39** for cross-platform desktop shell
- **React 18** + **MobX 6** for UI and state management
- **TypeScript 5** throughout (strict mode)
- **better-sqlite3** for local database
- **Gulp** + **TypeScript compiler** for build pipeline
- **Plotly.js** for charting
- **serialport**, **Koffi** (native VISA bindings) for instrument communication

### State Management

**ProjectStore** (`project-editor/store/index.ts`):
- Central MobX store with: `project`, `undoManager`, `navigationStore`, `layoutModels`, `editorModeEditorsStore`, `runtimeModeEditorsStore`, `uiStateStore`, `fontsCacheStore`, `runtimeSettings`
- Revision tracking via `savedRevision`/`lastRevision` for modified-state detection
- Key methods: `setProject()`, `addObject()`, `updateObject()`, `deleteObject()`, `saveToFile()`, `openFile()`

**Property System** (`project-editor/core/object.ts`):
```typescript
PropertyInfo { name, type: PropertyType, displayName, enumItems, referencedObjectCollectionPath }
ClassInfo { properties[], parentClassInfo, beforeLoadHook, afterLoadHook }
makeDerivedClassInfo()  // 继承合并属性数组
```
- 30+ property types: Object, Array, Boolean, Number, String, LVGLWidget, etc.
- `getProperty(obj, 'pages[0].widgets[1].text')` 支持嵌套路径访问

**UndoManager** (`store/undo-manager.ts`):
- Project-level: command pattern with `executeCommand()`/`undo()`/`redo()`
- DB-level: transaction-based in `eez-studio-shared/store.ts`

**Command Pattern** (`store/commands.ts`):
```typescript
addObject(parent, child, index)   // splice into parent array
updateObject(obj, { prop: newValue })  // Object.assign with oldValues/newValues
deleteObject(obj)                 // splice or set parent property undefined
```

**Serialization** (`store/serialization.ts`):
- `objectToJson()` removes internal props (_eez_parent, _eez_propertyInfo, _eez_id) before `JSON.stringify`
- `loadProject()` → `rewireBegin()` → `loadObjectInternal()` → `rewireEnd()`
- `rewireEnd()` reconnects ConnectionLine objects using wireID→objID maps

### EEZ Flow (Flowchart Programming)

The flowchart runtime lives in `packages/project-editor/flow/`:
- `runtime/runtime.ts` — JavaScript-based flow execution
  - **State machine**: `STARTING → RUNNING → PAUSED → STOPPED` (plus DEBUG variants)
  - `QueueTask` holds pending component executions
  - `FlowState` tracks per-component `inputsData Map`, `isRunning`, `asyncState`
- `runtime/wasm-runtime.tsx` — WASM-based flow runtime for embedded targets (Web Worker)
- `runtime/remote-runtime.ts` — TCP-based debugger on port 3333
- `flow-runtime.ts` — Main flow orchestrator
- `flow/component.tsx` — Component base class with `makeDerivedClassInfo()` inheritance pattern
  - `Component` → `Widget` (adds styling/timeline) → `ActionComponent` (auto-sizing)
- `flow/editor/` — Visual editor with mouse handlers: Pan, RubberBandSelection, Drag, Resize (8 handles), NewConnectionLine
- `flow/timeline.tsx` — Keyframe animation with easing functions (eez_easeInQuad=1 to eez_easeOutBounce=30)
- Flows compile to either JS execution or C code generation

**Action Components** (`flow/components/actions/`): instrument (SCPI), mqtt, http, python, modbus, serial
**Connection lines**: Bezier curves via `interpolation3()`, two algorithms (custom A=0.8/B=0.98, Node-RED)

### LVGL Integration

LVGL embedded GUI support in `packages/project-editor/lvgl/`:

**Build system** (`build.ts`):
- Two-pass build: Pass 1 (`isFirstPass=true`) discovers widgets with user identifiers via `markObjectAccessibleFromSourceCode()`; Pass 2 generates C code
- `LVGLBuild` class orchestrates: `firstPassStart()` → `firstPassFinish()` → `buildScreensDef()`

**Code generation** (`to-lvgl-code.ts`):
- `BuildLVGLCode` — emits C code via `build.line()` for embedded targets
- `SimulatorLVGLCode` — calls WASM `wasm._` functions directly for browser simulation
- Key methods: `createObject()`, `callObjectFunction()`, `addToTick()`, `addEventHandler()`

**Style system** (`style.tsx`, `style-helper.ts`):
- `LVGLStyle.definition` — nested map: `Part → State → Property → Value`
- `fullDefinition()` merges parent style inheritance
- `getSelectorCode()` = `Part code OR State codes`

**Page runtime** (`page-runtime.ts`):
- `LVGLPageEditorRuntime` — editor canvas preview
- `LVGLPageViewerRuntime` — runtime viewer with multiple page states
- Bitmap/font caching: `bitmapsCache Map<Bitmap, {imageElement, bitmapPtr}>`

**LVGL versions** (`lvgl-versions.ts`): v8.4.0, v9.2.2, v9.3.0, v9.4.0, v9.5.0
- Different `LV_COORD` encoding, bitmap formats, property names between v8/v9

**Supported widgets**: Arc, Bar, Button, Buttonmatrix, Calendar, Chart, Checkbox, Dropdown, Image, Keyboard, Label, LED, Line, List, Menu, Meter, QRCode, Roller, Slider, Spinbox, Spinner, Switch, Table, Textarea, Tileview, Window

### SCPI Communication

**SCPI Parser** (`eez-studio-shared/scpi-parser.ts`):
- Tokenizer: state-machine with 10 token types (symbol, mnemonic, numeric, string, binary, hexnum, channels, etc.)
- Parser: backtracking recursive-descent with `backtrackStart()`/`backtrackConfirm()`/`backtrackCancel()`
- Statement types: `{out}=VOLT 5` (command-with-assignment), `{out}=MEAS:VOLT?` (query-with-assignment), `MEAS?` (query), `OUTP ON` (command)

**Connection state machine** (`connection-main.ts`):
```
IDLE → CONNECTING → TESTING → CONNECTED → DISCONNECTING → IDLE
```
- After `connect()`, sends `*IDN?` to verify identity
- `housekeeping` interval monitors connection health and timeouts

**Connection interfaces** (`connection/interfaces/`):
| Interface | Implementation |
|-----------|----------------|
| Serial | `serialport` npm, chunked writes (64 bytes Windows, 48 bytes macOS) |
| Ethernet | `net.Socket` TCP |
| VISA | Koffi FFI loading visa32.dll/visa64.dll |
| USBTMC | `usb` npm, direct USBTMC protocol with bulk IN/OUT endpoints |
| Web Simulator | IPC relay to iframe-based simulator |

**Instrument extensions** (`instrument/import.ts`):
- IDF/SDL XML format (legacy) or `package.json` with `eez-studio.instrumentCommands`
- Commands defined with: `query`, `command`, `response` type (NR1/NR2/NR3/string/data-block)

### Database

SQLite via `better-sqlite3`. Database path:
- Windows: `%appdata%\eezstudio\storage.db`
- Linux: `~/.config/eezstudio/storage.db`
- macOS: `~/Library/Application Support/eezstudio/storage.db`

The `InstrumentDatabase` class in `eez-studio-shared/db.ts` manages tables via versioned migrations defined in `allStores`.

### Project System

**Project types** (`project-editor/core/object.ts`): firmware, firmware-module, resource, applet, dashboard, lvgl, iext, eez-gui-lite

**Project features** (`project-editor/features/`): action, bitmap, font, page, scpi, shortcuts, style, variable, user-widget

### Extension System

Extensions live in `eez-studio-shared/extensions/`:
- **pext** — Project editor extensions
- **iext** — Instrument definitions (IDF/IDD files with SCPI commands)
- **Measurement** — Custom FFT and measurement algorithms

Extension paths: Built-in `<app>/extensions` or user `~/.eez-studio/extensions`

### Build Pipeline

**Three build modes** (`project-editor/build/build.ts`):
- `check` — validation only
- `buildAssets` — generates asset data structures
- `buildFiles` — full build with template substitution (`//${eez-studio SECTION_NAME}` placeholders)

**Asset compilation** (`assets.ts`):
- Output format: `[4-byte magic ~EEZ~][version][asset type ID][LZ4 compressed buffer]`
- Contains: settings, pages, styles, fonts, bitmaps, colors, flow data, languages
- Compression: level 1 for dashboards, level 12 for firmware

**Flow compilation** (`flows.ts`):
- Generates C enums: `ComponentTypes`, `OperationTypes`, `ObjectTypes`, `ArrayTypes`
- `FlowStruct` C++ wrapper with getter/setter methods for flow values

**SCPI compilation** (`scpi.ts`):
- Command name normalization: `[n]`→`#`, `*`→`core_`, `:`→`_`, `?`→`_Q`
- Output: `#define SCPI_COMMANDS` with `SCPI_COMMAND(name, func)` pairs

**Data buffer** (`data-buffer.ts`):
- 32MB pre-allocated `ArrayBuffer` with typed write methods
- `LZ4` WASM encoder (levels 1-12)

**Project format** (`.eez-project`):
- v1: direct struct packing (legacy)
- v2: region-based packing + LZ4 compression (current)

## Code Style

- 4-space indentation (`.editorconfig`)
- TSLint configured in `tslint.json`
- MobX decorators (`@observable`, `@computed`, `@action`) via `mobx-decorators` patterns

### Key Files

| Area | File | Purpose |
|------|------|---------|
| Main | `packages/main/main.ts` | App lifecycle, single instance lock |
| Window | `packages/main/window.ts` | BrowserWindow creation |
| Settings | `packages/main/settings.ts` | Persistent settings (SQLite) |
| Project Store | `packages/project-editor/store/index.ts` | Central MobX state container |
| Property System | `packages/project-editor/core/object.ts` | PropertyInfo/ClassInfo with 30+ types |
| Flow Component | `packages/project-editor/flow/component.tsx` | Component base class with makeDerivedClassInfo |
| Flow Runtime | `packages/project-editor/flow/runtime/runtime.ts` | State machine: STARTING→RUNNING→PAUSED→STOPPED |
| Flow Editor | `packages/project-editor/flow/editor/editor.tsx` | Visual editor with mouse handlers |
| LVGL Build | `packages/project-editor/lvgl/build.ts` | Two-pass LVGL C code generation |
| LVGL Code Gen | `packages/project-editor/lvgl/to-lvgl-code.ts` | BuildLVGLCode / SimulatorLVGLCode |
| LVGL Widgets | `packages/project-editor/lvgl/widgets/index.ts` | 40+ widget class registrations |
| SCPI Parser | `packages/eez-studio-shared/scpi-parser.ts` | Tokenizer + backtracking parser |
| Instrument | `packages/instrument/instrument-object.ts` | MobX-observable instrument model |
| Connection | `packages/instrument/connection/connection-main.ts` | 5-state connection machine |
| VISA DLL | `packages/instrument/connection/interfaces/visa-dll.ts` | Koffi FFI bindings to visa32.dll |
| Serialization | `packages/project-editor/store/serialization.ts` | JSON save/load with rewire system |
| Commands | `packages/project-editor/store/commands.ts` | Command pattern: addObject, updateObject, deleteObject |
| UI Components | `packages/eez-studio-ui/` | Dialog, Tree, Table, Toolbar, Splitter, Properties |

### Internationalization (i18n)

Translations are in `packages/eez-studio-shared/locale/`:
- `en.json` - English translations
- `zh-CN.json` - Simplified Chinese translations

**i18n module** (`packages/eez-studio-shared/i18n.ts`):
- Auto-initializes on module import, loading translations from `build/eez-studio-shared/locale/`
- `_()` function for renderer (async), `_s()` for main process (sync)
- Falls back to English if locale file not found

**Adding translations:**
1. Add key-value pairs to both `en.json` and `zh-CN.json`
2. Use `_("key.hierarchy", "Fallback text")` in source code
3. Keys use dot notation: `lvgl.groups.general`, `lvgl.widget.arc`, etc.

**Key translation namespaces:**
- `lvgl.groups.*` - Property panel group names (General, Events, Style, Specific, Position and Size)
- `lvgl.widget.*` - Widget type names (arc, button, label, etc.)
- `style.*` - Style property names
- `lvgl.action.*` - LVGL action names
- `menu.*` - Application menu items
