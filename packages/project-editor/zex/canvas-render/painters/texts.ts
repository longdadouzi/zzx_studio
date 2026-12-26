import { readLocalStyle, resolveColor, resolveFont } from "../style";
import {
    drawText,
    fillRect,
    fillRectGradient,
    measureText,
    measureTextBox,
    strokeRect
} from "../draw";
import { ZexPainter, ZexRect } from "../types";
import { getWidgetOwnPropertyDefault } from "project-editor/zex/widget-style-defaults";

////////////////////////////////////////////////////////////////////////////////
// 状态栏 / 单行输入框 / 多行输入框 / 文本列表
////////////////////////////////////////////////////////////////////////////////

const STATUSBAR_MARGIN = 5;
const STATUSBAR_SLOT_SPACE = 4;

export const paintStatusBar: ZexPainter = (
    ctx,
    widget,
    rect,
    style,
    theme
) => {
    const w = widget as any;

    fillRect(ctx, rect, style.radius, style.bgColor, style.bgOpa);

    const font = resolveFont(widget, theme);
    const fontHeight = parseInt(font.match(/(\d+)px/)?.[1] || "14");
    const posY = rect.y + (rect.h - fontHeight) / 2;

    const left = [w.leftText1, w.leftText2, w.leftText3].filter(
        (text: string) => !!text
    );
    let posX = rect.x + STATUSBAR_MARGIN;
    for (const text of left) {
        drawText(ctx, text, posX, posY, style.textColor, 255, font);
        posX += measureText(ctx, text, font) + STATUSBAR_SLOT_SPACE;
    }

    const right = [w.rightText1, w.rightText2, w.rightText3].filter(
        (text: string) => !!text
    );
    posX = rect.x + rect.w - STATUSBAR_MARGIN;
    for (const text of right) {
        posX -= measureText(ctx, text, font);
        drawText(ctx, text, posX, posY, style.textColor, 255, font);
        posX -= STATUSBAR_SLOT_SPACE;
    }
};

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
    const fontHeight = parseInt(font.match(/(\d+)px/)?.[1] || "14");
    const lineHeight = fontHeight + lineMargin;

    let lineY = y;
    for (const rawLine of text.split("\n")) {
        let line = rawLine;
        while (line.length > 0) {
            let cut = line.length;
            while (cut > 0 && measureText(ctx, line.substring(0, cut), font) > maxWidth) {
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

export const paintTextBox: ZexPainter = (ctx, widget, rect, style, theme) => {
    const w = widget as any;

    fillRect(ctx, rect, style.radius, style.bgColor, style.bgOpa);

    if (!style.borderMasked && style.borderWidth > 0) {
        strokeRect(
            ctx,
            rect,
            style.radius,
            style.borderColor,
            255,
            style.borderWidth
        );
    }

    const text = w.text;
    if (!text) {
        return;
    }

    const font = resolveFont(widget, theme);
    drawMultiline(
        ctx,
        text,
        rect.x + style.radius,
        rect.y + style.radius,
        rect.w - style.radius * 2,
        style.textColor,
        style.bgOpa,
        font,
        w.lineMargin ?? 1
    );
};

export const paintTextEdit: ZexPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    fillRect(ctx, rect, style.radius, style.bgColor, style.bgOpa);

    if (!style.borderMasked && style.borderWidth > 0) {
        strokeRect(
            ctx,
            rect,
            style.radius,
            style.borderColor,
            255,
            style.borderWidth
        );
    }

    const font = resolveFont(widget, theme);
    const fontHeight = parseInt(font.match(/(\d+)px/)?.[1] || "14");
    const singleLine = (w.mode ?? 0) === 0;

    const areaX = rect.x + style.radius + 2;
    const areaY = rect.y + style.radius + 2;

    const text = w.text ?? "";
    if (text.length > 0) {
        if (singleLine) {
            drawText(
                ctx,
                text,
                areaX,
                rect.y + (rect.h - fontHeight) / 2 + style.radius,
                style.textColor,
                style.bgOpa,
                font
            );
        } else {
            drawMultiline(
                ctx,
                text,
                areaX,
                areaY,
                rect.w - style.radius * 2 - 4,
                style.textColor,
                style.bgOpa,
                font,
                2
            );
        }
    }

    // 光标
    const cursorPos = w.cursorPos ?? 0;
    if (cursorPos > 0 && cursorPos <= text.length) {
        const cursorColor = resolveColor(
            runtime,
            w.cursorColor ??
                getWidgetOwnPropertyDefault(
                    "ZexTextEditWidget",
                    "cursorColor",
                    theme.dark
                )
        );
        const prefix = text.substring(0, cursorPos);

        let cursorX = areaX;
        let cursorY = singleLine
            ? rect.y + (rect.h - fontHeight) / 2
            : areaY;

        if (!singleLine) {
            const lines = prefix.split("\n");
            const lineIndex = lines.length - 1;
            cursorY = areaY + lineIndex * (fontHeight + 2);
            cursorX = areaX + measureText(ctx, lines[lineIndex], font);
        } else {
            cursorX = areaX + measureText(ctx, prefix, font);
        }

        fillRect(
            ctx,
            { x: cursorX, y: cursorY, w: 1, h: fontHeight },
            0,
            cursorColor,
            255
        );
    }
};

export const paintTextList: ZexPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    fillRect(ctx, rect, style.radius, style.bgColor, style.bgOpa);

    if (style.borderWidth > 0) {
        strokeRect(
            ctx,
            rect,
            style.radius,
            style.borderColor,
            255,
            style.borderWidth
        );
    }

    const items = (w.items ?? "").split("\n").filter((item: string) => item.length > 0);
    if (items.length === 0) {
        return;
    }

    const font = resolveFont(widget, theme);
    const fontHeight = parseInt(font.match(/(\d+)px/)?.[1] || "14");
    const itemHeight = fontHeight + 6;
    const itemPad = Math.max(style.radius, style.borderWidth + 3);
    const textX = rect.x + itemPad;
    const textRight = rect.x + rect.w - itemPad;

    const selectedColor = resolveColor(
        runtime,
        w.selectedColor ??
            getWidgetOwnPropertyDefault(
                "ZexTextListWidget",
                "selectedColor",
                theme.dark
            )
    );
    const selected = w.selectedIndex ?? -1;

    for (let i = 0; i < items.length; i++) {
        const rowY = rect.y + 3 + i * itemHeight;
        if (rowY > rect.y + rect.h) {
            break;
        }

        if (i === selected) {
            fillRect(
                ctx,
                {
                    x: rect.x + style.borderWidth,
                    y: rowY - 3 + 1,
                    w: rect.w - style.borderWidth * 2,
                    h: itemHeight
                },
                0,
                selectedColor,
                style.bgOpa
            );
        }

        drawText(ctx, items[i], textX, rowY, style.textColor, style.bgOpa, font);

        // 行底分隔线
        fillRect(
            ctx,
            {
                x: textX,
                y: rowY + itemHeight - 3,
                w: textRight - textX,
                h: 1
            },
            0,
            style.textColor,
            style.bgOpa
        );
    }

    // 首行上方的分隔线
    fillRect(
        ctx,
        { x: textX, y: rect.y, w: textRight - textX, h: 1 },
        0,
        style.textColor,
        style.bgOpa
    );
};

/** 文字在框里的位置：按对齐算位置（框宽高 − 文字宽高） */
function alignTextPos(
    rect: ZexRect,
    textW: number,
    textH: number,
    align: string
) {
    const x = align.includes("LEFT")
        ? rect.x
        : align.includes("RIGHT")
          ? rect.x + rect.w - textW
          : rect.x + Math.trunc((rect.w - textW) / 2);

    const y = align.startsWith("TOP")
        ? rect.y
        : align.startsWith("BOTTOM")
          ? rect.y + rect.h - textH
          : rect.y + Math.trunc((rect.h - textH) / 2);

    return { x, y };
}

/** Label：底色 / 边框 / 渐变按 ZEX 控件语义画，文字按九向放进框里 */
export const paintLabel: ZexPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    // 底色 / 渐变、边框、文字各听各的透明度
    const clampOpa = (value: any, fallback: number) =>
        typeof value == "number" ? Math.max(0, Math.min(255, value)) : fallback;

    const textOpa = clampOpa(readLocalStyle(widget, "text_opa"), 255);
    const bgOpa = clampOpa(readLocalStyle(widget, "bg_opa"), 0);
    const borderOpa = clampOpa(readLocalStyle(widget, "border_opa"), 255);

    const borderWidth = style.borderMasked ? 0 : Math.max(0, style.borderWidth);

    // 底色画在边框内侧
    const fillArea: ZexRect = {
        x: rect.x + borderWidth,
        y: rect.y + borderWidth,
        w: rect.w - borderWidth * 2,
        h: rect.h - borderWidth * 2
    };
    const fillRadius = style.radius - borderWidth;

    const bgColor = readLocalStyle(widget, "bg_color");
    const gradDir = readLocalStyle(widget, "bg_grad_dir");
    const gradOn = typeof gradDir == "string" && gradDir != "NONE";

    if (gradOn && bgOpa > 0) {
        const start = readLocalStyle(widget, "bg_grad_start_color");
        const end = readLocalStyle(widget, "bg_grad_color");
        fillRectGradient(
            ctx,
            fillArea,
            fillRadius,
            resolveColor(runtime, start ?? bgColor ?? "#000000"),
            resolveColor(runtime, end ?? "#ffffff"),
            gradDir,
            readLocalStyle(widget, "bg_main_stop") ?? 0,
            readLocalStyle(widget, "bg_grad_stop") ?? 255,
            bgOpa
        );
    } else if (bgOpa > 0 && typeof bgColor == "string" && bgColor.length > 0) {
        fillRect(
            ctx,
            fillArea,
            fillRadius,
            resolveColor(runtime, bgColor),
            bgOpa
        );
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

    const text = w.textType == "expression" ? w.previewValue ?? "" : w.text ?? "";
    if (!text) {
        return;
    }

    const font = resolveFont(widget, theme);
    const box = measureTextBox(ctx, text, font);
    const pos = alignTextPos(fillArea, box.w, box.h, style.textAlign);

    // 按基线画：行盒顶落在 pos.y，底正好是 pos.y + box.h
    drawText(ctx, text, pos.x, pos.y + box.ascent, style.textColor, textOpa, font, "LEFT", "alphabetic");
};
