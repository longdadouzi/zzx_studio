import { findBitmap } from "project-editor/project/assets";
import { ZzxPainter } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 动画图像：位图是 GIF 时画 GIF 的当前帧（浏览器自己推进帧，画布重绘时取最新一帧）
// 帧序列（多张静态位图）仍由图形引擎出图，不走这里
////////////////////////////////////////////////////////////////////////////////

export const paintAnimImage: ZzxPainter = (ctx, widget, rect, style, theme, runtime) => {
    const w = widget as any;
    const images = Array.isArray(w.images) ? w.images : [];
    const name = images.length > 0 ? images[0].image : undefined;

    if (typeof name != "string" || name.length == 0) {
        return;
    }

    const bitmap = findBitmap(runtime.project, name);
    const image = bitmap ? (bitmap as any).imageElement : undefined;
    if (!(image instanceof HTMLImageElement)) {
        return;
    }

    ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
};
