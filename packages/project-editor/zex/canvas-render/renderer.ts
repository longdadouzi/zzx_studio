import type { Page } from "project-editor/features/page/page";
import type { ZexPageRuntime } from "project-editor/zex/page-runtime";
import { walkWidgets } from "./geometry";
import { isOverlayPaintedWidget, isSelfDrawnWidget } from "./widget-types";
import { PAINTERS } from "./painters";
import { drawScreenMask } from "./screen-mask";
import { resolveStyle } from "./style";
import { createTheme } from "./theme";
import { zexRenderTypeName } from "project-editor/zex/zex-family";
import { ensureBuiltInFontFace } from "project-editor/zex/builtin-fonts";

////////////////////////////////////////////////////////////////////////////////
// 画布自绘：图形引擎没有的控件按 ZEX 控件语义画在画布上
////////////////////////////////////////////////////////////////////////////////

export function renderZexCanvas(
    ctx: CanvasRenderingContext2D,
    page: Page,
    runtime: ZexPageRuntime
) {
    const root = page.lvglScreenWidget;
    if (!root) {
        return;
    }

    ensureBuiltInFontFace();

    const theme = createTheme(!!runtime.project.settings.general.darkTheme);

    const pageRect = {
        x: page.rect.left,
        y: page.rect.top,
        w: page.rect.width,
        h: page.rect.height
    };

    walkWidgets(root, pageRect, (widget, rect, clip) => {
        if (!isSelfDrawnWidget(widget) && !isOverlayPaintedWidget(widget)) {
            return;
        }

        const painter = PAINTERS[zexRenderTypeName(widget.type)];
        if (!painter) {
            return;
        }

        const style = resolveStyle(widget, runtime, theme);

        ctx.save();
        ctx.beginPath();
        ctx.rect(clip.x, clip.y, clip.w, clip.h);
        ctx.clip();
        painter(ctx, widget, rect, style, theme, runtime);
        ctx.restore();
    });

    const general = runtime.project.settings.general;
    drawScreenMask(ctx, pageRect, general.zexModel, general.circularDisplay);
}
