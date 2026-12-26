import { findBitmap } from "project-editor/project/assets";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { zexRenderTypeName } from "project-editor/zex/zex-family";
import { ZexRect } from "./types";

////////////////////////////////////////////////////////////////////////////////
// 图片适配模式 —— 跟设备端（ZEX 读端 + SGL）同一套语义
//   AUTO 自适应：控件框 = 图片原始尺寸，1:1 画
//   TILE 平铺：图片按原尺寸重复铺满控件框
//   FILL 拉伸：图片拉伸铺满控件框（控件比图片小的那一边改成裁剪）
//   CROP 裁剪：图片按原尺寸摆，露在外面的裁掉
////////////////////////////////////////////////////////////////////////////////

export const ZEX_FIT_AUTO = "AUTO";
export const ZEX_FIT_TILE = "TILE";
export const ZEX_FIT_FILL = "FILL";
export const ZEX_FIT_CROP = "CROP";

export function fitModeOf(widget: any): string {
    const mode = widget && widget.fitMode;
    if (
        mode == ZEX_FIT_TILE ||
        mode == ZEX_FIT_FILL ||
        mode == ZEX_FIT_CROP
    ) {
        return mode;
    }
    return ZEX_FIT_AUTO;
}

/** 控件用到的位图：普通图取 image，动画图片取第一帧 */
export function fitBitmapOf(widget: any): any {
    if (!widget) {
        return undefined;
    }

    let name: string | undefined;
    if (zexRenderTypeName(widget.type) == "ZexAnimationImageWidget") {
        const images = Array.isArray(widget.images) ? widget.images : [];
        name = images.length > 0 ? images[0].image : undefined;
    } else {
        name = widget.image;
    }

    if (typeof name != "string" || name.length == 0) {
        return undefined;
    }

    try {
        return findBitmap(ProjectEditor.getProject(widget), name);
    } catch {
        return undefined;
    }
}

/** 位图的原始像素尺寸 */
export function fitNaturalSize(bitmap: any): { w: number; h: number } | undefined {
    const element = bitmap && bitmap.imageElement;
    if (!element) {
        return undefined;
    }
    const w = element.naturalWidth || element.width;
    const h = element.naturalHeight || element.height;
    if (!w || !h) {
        return undefined;
    }
    return { w, h };
}

/**
 * 控件框尺寸里由图片决定的那部分
 * 自适应模式 = 控件框跟图片一样大；宽高单位是 content 的同样按图片尺寸算
 */
export function fitOverrideSize(widget: any): { w?: number; h?: number } {
    const natural = fitNaturalSize(fitBitmapOf(widget));
    if (!natural) {
        return {};
    }

    const auto = fitModeOf(widget) == ZEX_FIT_AUTO;
    const result: { w?: number; h?: number } = {};

    if (auto || widget.widthUnit == "content") {
        result.w = natural.w;
    }
    if (auto || widget.heightUnit == "content") {
        result.h = natural.h;
    }

    return result;
}

/** 控件框（绝对坐标） */
export function fitRectOf(widget: any, rect: ZexRect): ZexRect {
    const override = fitOverrideSize(widget);
    return {
        x: rect.x,
        y: rect.y,
        w: override.w != undefined ? override.w : rect.w,
        h: override.h != undefined ? override.h : rect.h
    };
}
