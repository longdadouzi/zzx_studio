import {
    readLocalStyle,
    resolveColor,
    resolveFont,
    resolveTitleFont
} from "../style";
import {
    drawText,
    fillRect,
    fontSize,
    measureText,
    measureTextBox,
    strokeRect
} from "../draw";
import { ZzxPainter, ZzxRect } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 消息框 —— 按 SGL 的 msgbox 画：标题 / 分隔线 / 多行内容 / 左右按键
////////////////////////////////////////////////////////////////////////////////

const MSG_LINE_MARGIN = 1;

/** 文字在框里居中：和 sgl_get_text_pos(..., SGL_ALIGN_CENTER) 同一个算法 */
function centerTextPos(area: ZzxRect, textW: number, textH: number) {
    return {
        x: area.x + Math.trunc((area.w - textW) / 2),
        y: area.y + Math.trunc((area.h - textH) / 2)
    };
}

/** 多行文字：按宽度折行，行距 = 行高 + lineMargin */
function drawMultiline(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    color: string,
    alpha: number,
    font: string,
    lineMargin: number
) {
    const lineHeight = fontSize(font) + lineMargin;

    let lineY = y;
    for (const rawLine of text.split("\n")) {
        let line = rawLine;
        while (line.length > 0) {
            let cut = line.length;
            while (
                cut > 0 &&
                measureText(ctx, line.substring(0, cut), font) > maxWidth
            ) {
                cut--;
            }
            if (cut === 0) {
                cut = 1;
            }
            drawText(ctx, line.substring(0, cut), x, lineY, color, alpha, font);
            line = line.substring(cut);
            lineY += lineHeight;
        }
        lineY += lineMargin;
    }
}

export const paintMessageBox: ZzxPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    const font = resolveFont(widget, theme);
    const titleFont = resolveTitleFont(widget, theme);
    const fontHeight = fontSize(font) + 8;
    const border = style.borderMasked ? 0 : Math.max(0, style.borderWidth);
    const halfBorder = Math.trunc(border / 2);
    const titleHeight = w.titleHeight ? w.titleHeight : fontHeight;
    const showButtons = w.showButtons !== false;

    const borderOpaLocal = readLocalStyle(widget, "border_opa");
    const borderOpa =
        typeof borderOpaLocal == "number"
            ? Math.max(0, Math.min(255, borderOpaLocal))
            : 255;

    fillRect(ctx, rect, style.radius, style.bgColor, style.bgOpa);
    if (border > 0) {
        strokeRect(
            ctx,
            rect,
            style.radius,
            style.borderColor,
            borderOpa,
            border
        );
    }

    // 标题：居中；标题色 / 标题字体可在样式「文本」组里设
    const titleArea: ZzxRect = {
        x: rect.x + border + 2,
        y: rect.y + 1,
        w: rect.w - border * 2,
        h: titleHeight + border
    };
    const titleColorLocal = readLocalStyle(widget, "title_color");
    const titleColor =
        typeof titleColorLocal == "string" && titleColorLocal.length > 0
            ? resolveColor(runtime, titleColorLocal)
            : theme.accent;


    const title = w.titleText ?? "";
    if (title.length > 0) {
        const box = measureTextBox(ctx, title, font);
        const pos = centerTextPos(titleArea, box.w, box.h);
        drawText(
            ctx,
            title,
            pos.x,
            pos.y + box.ascent,
            titleColor,
            style.bgOpa,
            titleFont,
            "LEFT",
            "alphabetic"
        );
    }

    // 标题下的分隔线
    if (border > 0) {
        fillRect(
            ctx,
            {
                x: rect.x + border,
                y: rect.y + titleHeight + 4,
                w: rect.w - border * 2,
                h: border
            },
            0,
            style.borderColor,
            style.bgOpa
        );
    }

    // 内容：多行；画按键时底部留一行，不画就贴到底
    const textArea: ZzxRect = {
        x: rect.x + border + 2,
        y: rect.y + titleHeight + border,
        w: rect.w - border * 2 - 4,
        h: showButtons
            ? rect.h - titleHeight - border - (fontHeight + border)
            : rect.h - titleHeight - border * 2
    };
    const msg = w.msgText ?? "";
    if (msg.length > 0 && textArea.w > 0 && textArea.h > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(textArea.x, textArea.y, textArea.w, textArea.h);
        ctx.clip();
        drawMultiline(
            ctx,
            msg,
            textArea.x,
            textArea.y + 2,
            textArea.w,
            style.textColor,
            style.bgOpa,
            font,
            MSG_LINE_MARGIN
        );
        ctx.restore();
    }

    if (!showButtons) {
        return;
    }

    // 左右按键：各占一半，画在底部一行里
    const mid = Math.trunc((rect.w - 1) / 2);
    const btnArea: ZzxRect = {
        x: rect.x,
        y: rect.y + rect.h - 1 - fontHeight,
        w: rect.w,
        h: fontHeight + 1
    };
    const leftArea: ZzxRect = {
        x: rect.x + border,
        y: rect.y + rect.h - 1 - 2 * fontHeight,
        w: mid - halfBorder - border,
        h: 2 * fontHeight - border
    };
    const rightArea: ZzxRect = {
        x: rect.x + mid + halfBorder + 1,
        y: leftArea.y,
        w: rect.w - 1 - border - mid - halfBorder,
        h: leftArea.h
    };

    const lbtnColor = w.leftBtnColor
        ? resolveColor(runtime, w.leftBtnColor)
        : theme.grey;
    const rbtnColor = w.rightBtnColor
        ? resolveColor(runtime, w.rightBtnColor)
        : theme.accent;
    const lbtnTextColor = w.leftBtnTextColor
        ? resolveColor(runtime, w.leftBtnTextColor)
        : theme.text;
    const rbtnTextColor = w.rightBtnTextColor
        ? resolveColor(runtime, w.rightBtnTextColor)
        : "#FFFFFF";

    ctx.save();
    ctx.beginPath();
    ctx.rect(btnArea.x, btnArea.y, btnArea.w, btnArea.h);
    ctx.clip();

    fillRect(ctx, leftArea, style.radius, lbtnColor, style.bgOpa);
    fillRect(ctx, rightArea, style.radius, rbtnColor, style.bgOpa);

    const textOffset = Math.trunc(fontHeight / 2);

    const lbtnText = w.leftBtnText ?? "";
    if (lbtnText.length > 0) {
        const box = measureTextBox(ctx, lbtnText, font);
        const pos = centerTextPos(leftArea, box.w, box.h);
        drawText(
            ctx,
            lbtnText,
            pos.x,
            pos.y + textOffset + box.ascent,
            lbtnTextColor,
            style.bgOpa,
            font,
            "LEFT",
            "alphabetic"
        );
    }

    const rbtnText = w.rightBtnText ?? "";
    if (rbtnText.length > 0) {
        const box = measureTextBox(ctx, rbtnText, font);
        const pos = centerTextPos(rightArea, box.w, box.h);
        drawText(
            ctx,
            rbtnText,
            pos.x,
            pos.y + textOffset + box.ascent,
            rbtnTextColor,
            style.bgOpa,
            font,
            "LEFT",
            "alphabetic"
        );
    }

    ctx.restore();
};
