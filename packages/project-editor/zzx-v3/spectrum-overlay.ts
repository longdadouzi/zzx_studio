import type { Page } from "project-editor/features/page/page";
import { ProjectType } from "project-editor/project/project";
import { paintSpectrum } from "project-editor/zzx/canvas-render/painters/spectrum";
import { resolveStyle } from "project-editor/zzx/canvas-render/style";
import { createTheme } from "project-editor/zzx/canvas-render/theme";
import type { ZzxRect } from "project-editor/zzx/canvas-render/types";
import { zzxRenderTypeName } from "project-editor/zzx/zzx-family";

////////////////////////////////////////////////////////////////////////////////
// V3 画布的频谱：LVGL 里只留了透明占位对象，画布上自己画一层
//
// 绝对坐标按父子累加，跟 LVGL 的 lv_obj_set_pos 一致
////////////////////////////////////////////////////////////////////////////////

const SPECTRUM_TYPE = "ZzxSpectrumWidget";

/* 每个运行时留一份最近一次 LVGL 刷新的整屏画面 */
const lvglFrames = new WeakMap<object, ImageData>();

/** 记住最近一次 LVGL 刷新的整屏画面 */
export function cacheLvglFrame(runtime: object, frame: ImageData) {
    lvglFrames.set(runtime, frame);
}

function isSpectrumWidget(widget: any) {
    return zzxRenderTypeName(widget.type) == SPECTRUM_TYPE;
}

function resolveSize(value: number, unit: string | undefined, parentSize: number) {
    if (unit == "%") {
        return (parentSize * value) / 100;
    }
    return value;
}

function widgetRect(widget: any, parent: ZzxRect): ZzxRect {
    const x =
        parent.x +
        (widget.leftUnit == "%" ? (parent.w * widget.left) / 100 : widget.left);
    const y =
        parent.y +
        (widget.topUnit == "%" ? (parent.h * widget.top) / 100 : widget.top);

    return {
        x,
        y,
        w: resolveSize(widget.width, widget.widthUnit, parent.w),
        h: resolveSize(widget.height, widget.heightUnit, parent.h)
    };
}

function drawSpectrum(
    ctx: CanvasRenderingContext2D,
    page: Page,
    runtime: any
) {
    const root = page.lvglScreenWidget;
    if (!root) {
        return;
    }

    const theme = createTheme(!!runtime.project.settings.general.darkTheme);

    const pageRect: ZzxRect = {
        x: page.rect.left,
        y: page.rect.top,
        w: page.rect.width,
        h: page.rect.height
    };

    const visit = (widget: any, parentRect: ZzxRect, ownRect?: ZzxRect) => {
        if (widget.hiddenFlag === true) {
            return;
        }

        const rect = ownRect ?? widgetRect(widget, parentRect);

        if (isSpectrumWidget(widget)) {
            const style = resolveStyle(widget, runtime, theme);
            ctx.save();
            paintSpectrum(ctx, widget, rect, style, theme, runtime);
            ctx.restore();
        }

        const children = widget.children;
        if (children) {
            for (const child of children) {
                visit(child, rect);
            }
        }
    };

    // 根是屏幕控件，它的尺寸就是页面尺寸
    visit(root, pageRect, pageRect);
}

/** V3 频谱：LVGL 里只留了透明占位对象，画布上补画一层会动的频谱 */
export function renderZzxV3SpectrumOverlay(
    ctx: CanvasRenderingContext2D,
    page: Page,
    runtime: any
) {
    if (runtime.project.settings.general.projectType !== ProjectType.ZZX_V3) {
        return;
    }

    const frame = lvglFrames.get(runtime);
    if (!frame) {
        return;
    }

    // 先把 LVGL 的画面还原回去，擦掉上一帧画上去的频谱
    ctx.putImageData(frame, 0, 0, 0, 0, frame.width, frame.height);

    drawSpectrum(ctx, page, runtime);
}
