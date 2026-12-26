// ZEX 工程画布用的 wasm：自建的 zexV3，导出符号是 LVGL 8.4.0 的超集，
// 多出来的就是 ZEX 自己的控件（Roller 等），预览里能按设备端的语义画出来。

const ZEX_WASM_FLOW_RUNTIME = "project-editor/flow/runtime/wasm/zexV3.js";

const wasmFlowRuntimeConstructors: {
    [key: string]: any;
} = {};

export function getZzxWasmFlowRuntimeConstructor() {
    let wasmFlowRuntimeConstructor =
        wasmFlowRuntimeConstructors[ZEX_WASM_FLOW_RUNTIME];
    if (!wasmFlowRuntimeConstructor) {
        wasmFlowRuntimeConstructor = require(ZEX_WASM_FLOW_RUNTIME);
        wasmFlowRuntimeConstructors[ZEX_WASM_FLOW_RUNTIME] =
            wasmFlowRuntimeConstructor;
    }

    return wasmFlowRuntimeConstructor;
}
