////////////////////////////////////////////////////////////////////////////////
// LVGL 画面的缓存：自绘层叠画前先把画布擦回 LVGL 的样子
//
// LVGL 不是每帧都刷新，没刷新时画布上留着上一帧的自绘内容，
// 往上叠就会越叠越糊（背景全透明时频谱最明显）
////////////////////////////////////////////////////////////////////////////////

/* 每个运行时留一份最近一次 LVGL 刷新的整屏画面 */
const lvglFrames = new WeakMap<object, ImageData>();

/** 记住最近一次 LVGL 刷新的整屏画面 */
export function cacheLvglFrame(runtime: object, frame: ImageData) {
    lvglFrames.set(runtime, frame);
}

/** 把画布还原成最近一次 LVGL 刷新的样子，擦掉上一帧的自绘内容 */
export function restoreLvglFrame(
    ctx: CanvasRenderingContext2D,
    runtime: object
) {
    const frame = lvglFrames.get(runtime);
    if (!frame) {
        return;
    }
    ctx.putImageData(frame, 0, 0, 0, 0, frame.width, frame.height);
}
