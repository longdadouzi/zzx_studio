import { findBitmap } from "project-editor/project/assets";
import { ZexPainter } from "../types";
import { ZEX_FIT_TILE, ZEX_FIT_FILL, fitModeOf } from "../fit-mode";
import { readLocalStyle, resolveColor } from "../style";
import { fillRect, strokeRect } from "../draw";

////////////////////////////////////////////////////////////////////////////////
// 图片 / 动画图片：按适配模式画
//   自适应 —— 控件框 = 图片原始尺寸，1:1 画
//   平铺   —— 图片按原尺寸重复铺满控件框
//   拉伸   —— 图片拉伸铺满控件框（控件比图片小的那一边改成裁剪）
//   裁剪   —— 图片按原尺寸摆，露在外面的裁掉
////////////////////////////////////////////////////////////////////////////////

interface NaturalSize {
    w: number;
    h: number;
}

function naturalSizeOf(image: HTMLImageElement): NaturalSize | undefined {
    const w = image.naturalWidth || image.width;
    const h = image.naturalHeight || image.height;
    if (!w || !h) {
        return undefined;
    }
    return { w, h };
}

function isGifBitmap(bitmap: any): boolean {
    if (!bitmap) {
        return false;
    }
    const src: string = bitmap.image ?? bitmap.imageSrc ?? "";
    return /^data:image\/gif/i.test(src) || /\.gif(\?|#|$)/i.test(src);
}

function clampOpa(value: any, fallback: number): number {
    return typeof value == "number"
        ? Math.max(0, Math.min(255, value))
        : fallback;
}

/** 底色和边框：占位对象被置透明了，样式得自己画 */
function paintBox(
    ctx: CanvasRenderingContext2D,
    widget: any,
    rect: { x: number; y: number; w: number; h: number },
    style: any,
    runtime: any
) {
    const bgOpa = clampOpa(readLocalStyle(widget, "bg_opa"), 0);
    const borderOpa = clampOpa(readLocalStyle(widget, "border_opa"), 255);
    const borderWidth = style.borderMasked ? 0 : Math.max(0, style.borderWidth);
    const bgColor = readLocalStyle(widget, "bg_color");

    if (bgOpa > 0 && typeof bgColor == "string" && bgColor.length > 0) {
        fillRect(ctx, rect, style.radius, resolveColor(runtime, bgColor), bgOpa);
    }
    if (borderWidth > 0) {
        strokeRect(
            ctx,
            rect,
            style.radius,
            style.borderColor,
            borderOpa,
            borderWidth
        );
    }
}

/** 按适配模式把图画到控件框里 */
function drawFitted(
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    natural: NaturalSize,
    box: { x: number; y: number; w: number; h: number },
    mode: string
) {
    if (mode == ZEX_FIT_TILE) {
        ctx.save();
        ctx.translate(box.x, box.y);
        try {
            const pattern = ctx.createPattern(image, "repeat");
            if (pattern) {
                ctx.fillStyle = pattern;
                ctx.fillRect(0, 0, box.w, box.h);
            }
        } catch {
            // 图还没加载完，下一帧再画
        }
        ctx.restore();
        return;
    }

    if (mode == ZEX_FIT_FILL) {
        // 只放大不缩小：控件比图片小的那一边保持 1:1，多出来的裁掉
        const scaleX = Math.max(box.w / natural.w, 1);
        const scaleY = Math.max(box.h / natural.h, 1);
        ctx.drawImage(
            image,
            box.x,
            box.y,
            natural.w * scaleX,
            natural.h * scaleY
        );
        return;
    }

    ctx.drawImage(image, box.x, box.y, natural.w, natural.h);
}

export const paintImage: ZexPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const name = widget && widget.image;
    if (typeof name != "string" || name.length == 0) {
        return;
    }

    let bitmap = findBitmap(runtime.project, name);

    // 文件夹位图：按 index 取其中一张
    if (bitmap && (bitmap as any).images && (bitmap as any).images.length > 0) {
        const folder = (bitmap as any).images;
        const index = Math.min(
            Math.max(Number(widget.index) || 0, 0),
            folder.length - 1
        );
        bitmap = folder[index];
    }

    const image = bitmap ? (bitmap as any).imageElement : undefined;
    if (!(image instanceof HTMLImageElement)) {
        return;
    }

    const natural = naturalSizeOf(image);
    if (!natural) {
        return;
    }

    paintBox(ctx, widget, rect, style, runtime);
    drawFitted(ctx, image, natural, rect, fitModeOf(widget));
};

// 帧序列的当前帧：按 interval 自己轮，跟设备端的定时器一个节奏
const frameStates = new Map<string, { index: number; last: number }>();

function currentFrameIndex(widget: any, count: number): number {
    const interval = Math.max(1, Number(widget.interval) || 100);
    const now = Date.now();
    const key = widget.objID || "";

    let state = frameStates.get(key);
    if (!state) {
        frameStates.set(key, { index: 0, last: now });
        return 0;
    }

    if (now - state.last >= interval) {
        const steps = Math.floor((now - state.last) / interval);
        state.index = (state.index + steps) % count;
        state.last += steps * interval;
    }

    return state.index;
}

export const paintAnimImage: ZexPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const images = Array.isArray(widget.images) ? widget.images : [];
    if (images.length == 0) {
        return;
    }

    // 第一张是 GIF：浏览器自己推进帧，只画第一张
    let name = images[0].image;
    if (images.length > 1) {
        const first = findBitmap(runtime.project, images[0].image);
        if (!isGifBitmap(first)) {
            name = images[currentFrameIndex(widget, images.length)].image;
        }
    }

    if (typeof name != "string" || name.length == 0) {
        return;
    }

    let bitmap = findBitmap(runtime.project, name);
    if (bitmap && (bitmap as any).images && (bitmap as any).images.length > 0) {
        const folder = (bitmap as any).images;
        bitmap = folder[0];
    }

    const image = bitmap ? (bitmap as any).imageElement : undefined;
    if (!(image instanceof HTMLImageElement)) {
        return;
    }

    const natural = naturalSizeOf(image);
    if (!natural) {
        return;
    }

    paintBox(ctx, widget, rect, style, runtime);
    drawFitted(ctx, image, natural, rect, fitModeOf(widget));
};
