// ZZX 工程画布用的 wasm：自建的 zzxV3，导出符号是 LVGL 8.4.0 的超集，
// 多出来的就是 ZZX 自己的控件（Roller 等），预览里能按设备端的语义画出来。

const ZZX_WASM_FLOW_RUNTIME = "project-editor/flow/runtime/wasm/zzxV3.js";

const wasmFlowRuntimeConstructors: {
    [key: string]: any;
} = {};

export function getZzxWasmFlowRuntimeConstructor() {
    let wasmFlowRuntimeConstructor =
        wasmFlowRuntimeConstructors[ZZX_WASM_FLOW_RUNTIME];
    if (!wasmFlowRuntimeConstructor) {
        wasmFlowRuntimeConstructor = require(ZZX_WASM_FLOW_RUNTIME);
        wasmFlowRuntimeConstructors[ZZX_WASM_FLOW_RUNTIME] =
            wasmFlowRuntimeConstructor;
    }

    return wasmFlowRuntimeConstructor;
}
