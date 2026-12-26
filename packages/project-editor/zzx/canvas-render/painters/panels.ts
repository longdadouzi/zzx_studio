import { resolveColor, resolveFont } from "../style";
import { drawText, fillRect, measureText, strokeRect } from "../draw";
import { ZzxPainter } from "../types";
import { getWidgetOwnPropertyDefault } from "project-editor/zzx/widget-style-defaults";

////////////////////////////////////////////////////////////////////////////////
// 数字键盘
////////////////////////////////////////////////////////////////////////////////

const KBD_MARGIN = 5;
const KBD_ROWS = 5;
const KBD_COLS = 4;

/** 和设备端数字键盘一致；\b 退格、13 回车 */
const KBD_KEYS = [
    ["+", "-", "*", "/"],
    ["7", "8", "9", "="],
    ["4", "5", "6", "\b"],
    ["1", "2", "3", "13"],
    [".", "0", "%", "13"]
];

export const paintNumberKbd: ZzxPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    const boxW = Math.floor((rect.w - (KBD_COLS + 1) * KBD_MARGIN) / KBD_COLS);
    const boxH = Math.floor((rect.h - (KBD_ROWS + 1) * KBD_MARGIN) / KBD_ROWS);

    if (boxW <= 0 || boxH <= 0) {
        return;
    }

    const bodyW = boxW * KBD_COLS + (KBD_COLS + 1) * KBD_MARGIN;
    const bodyH = boxH * KBD_ROWS + (KBD_ROWS + 1) * KBD_MARGIN;

    const btnColor = resolveColor(
        runtime,
        w.btnColor ??
            getWidgetOwnPropertyDefault(
                "ZzxNumberKbdWidget",
                "btnColor",
                theme.dark
            )
    );
    const btnBorderColor = resolveColor(
        runtime,
        w.btnBorderColor ??
            getWidgetOwnPropertyDefault(
                "ZzxNumberKbdWidget",
                "btnBorderColor",
                theme.dark
            )
    );
    const btnBorderWidth = w.btnBorderWidth ?? 1;
    const btnRadius = w.btnRadius ?? 4;

    fillRect(
        ctx,
        { x: rect.x, y: rect.y, w: bodyW, h: bodyH },
        style.radius,
        style.bgColor,
        style.bgOpa
    );

    if (style.borderWidth > 0) {
        strokeRect(
            ctx,
            { x: rect.x, y: rect.y, w: bodyW, h: bodyH },
            style.radius,
            style.borderColor,
            255,
            style.borderWidth
        );
    }

    const font = resolveFont(widget, theme);
    const fontHeight = parseInt(font.match(/(\d+)px/)?.[1] || "14");

    for (let row = 0; row < KBD_ROWS; row++) {
        const btnY = rect.y + KBD_MARGIN + row * (boxH + KBD_MARGIN);

        for (let col = 0; col < KBD_COLS; col++) {
            const btnX = rect.x + KBD_MARGIN + col * (boxW + KBD_MARGIN);
            const key = KBD_KEYS[row][col];

            // 最后一行的第 4 格是空的
            if (row === 4 && col === 3) {
                continue;
            }

            // 回车跨两行
            let btnH = boxH;
            if (row === 3 && col === 3) {
                btnH = boxH * 2 + KBD_MARGIN;
            }

            fillRect(
                ctx,
                { x: btnX, y: btnY, w: boxW, h: btnH },
                btnRadius,
                btnColor,
                255
            );

            if (btnBorderWidth > 0) {
                strokeRect(
                    ctx,
                    { x: btnX, y: btnY, w: boxW, h: btnH },
                    btnRadius,
                    btnBorderColor,
                    255,
                    btnBorderWidth
                );
            }

            const label = key == "\b" ? "⌫" : key == "13" ? "↵" : key;
            const textWidth = measureText(ctx, label, font);
            const textX = btnX + (boxW - textWidth) / 2;
            const textY = btnY + (btnH - fontHeight) / 2;
            drawText(ctx, label, textX, textY, style.textColor, 255, font);
        }
    }
};
