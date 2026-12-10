import { drawText, fillRect, measureText, fontSize, strokeRect } from "../draw";
import { resolveFont } from "../style";
import { ZzxPainter } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 步进器 —— 按 SGL 的 sgl_stepper_construct_cb 画：左 [-] / 中间数值 / 右 [+]
// 数值不带前导零、没有光标；底色和边框不透明（V1 不吃 bg_opa）
////////////////////////////////////////////////////////////////////////////////

// SGL 的 sign_dis_color 没有 setter，永远是创建时那个值
const SIGN_DISABLED_COLOR = "rgb(90,98,114)";

/** 定点值 → 显示文本，和 SGL 的 sgl_stepper_format 同一套 */
function formatValue(value: number, decimals: number): string {
    const divisor = Math.pow(10, decimals);
    const neg = value < 0;
    const abs = Math.abs(Math.round(value));
    const ip = Math.floor(abs / divisor);
    const fp = abs % divisor;

    let text = (neg ? "-" : "") + ip.toString();
    if (decimals > 0) {
        text += "." + fp.toString().padStart(decimals, "0");
    }
    return text;
}

function numberOf(value: any, fallback: number): number {
    return typeof value == "number" && !isNaN(value) ? value : fallback;
}

export const paintStepper: ZzxPainter = (ctx, widget, rect, style, theme) => {
    const w = widget as any;

    const decimals = Math.max(0, Math.min(4, numberOf(w.separatorPosition, 0)));
    const value = numberOf(w.value, 0);
    const min = numberOf(w.min, 0);
    const max = numberOf(w.max, 100);
    const wrap = w.rollover === true;

    const h = rect.h;
    // 按钮区是正方形：min(高, 宽 / 3)
    const bw = Math.max(1, Math.min(h, Math.floor(rect.w / 3)));

    const decDisabled = !wrap && value <= min;
    const incDisabled = !wrap && value >= max;

    // 底：整块
    fillRect(ctx, rect, style.radius, style.bgColor, 255);

    // 左右按钮区
    fillRect(
        ctx,
        { x: rect.x, y: rect.y, w: bw, h: h },
        style.radius,
        theme.grey,
        255
    );
    fillRect(
        ctx,
        { x: rect.x + rect.w - bw, y: rect.y, w: bw, h: h },
        style.radius,
        theme.grey,
        255
    );

    // 正负号：横竖两条粗线
    const half = Math.max(Math.floor(h / 6), 4);
    const thick = Math.max(Math.floor(h / 10), 2);
    const cy = rect.y + Math.floor(h / 2);

    const drawSign = (cx: number, isPlus: boolean, color: string) => {
        ctx.save();
        ctx.fillStyle = color;
        ctx.fillRect(cx - half, cy - Math.floor(thick / 2), half * 2 + 1, thick);
        if (isPlus) {
            ctx.fillRect(cx - Math.floor(thick / 2), cy - half, thick, half * 2 + 1);
        }
        ctx.restore();
    };

    drawSign(
        rect.x + Math.floor(bw / 2),
        false,
        decDisabled ? SIGN_DISABLED_COLOR : theme.text
    );
    drawSign(
        rect.x + rect.w - Math.floor(bw / 2),
        true,
        incDisabled ? SIGN_DISABLED_COLOR : theme.text
    );

    // 数值文字：居中在中间区域
    const text = formatValue(value, decimals);
    const font = resolveFont(widget, theme);
    const textWidth = measureText(ctx, text, font);
    const textHeight = fontSize(font);
    const tx = rect.x + bw + (rect.w - 2 * bw - textWidth) / 2;
    const ty = rect.y + (h - textHeight) / 2;
    drawText(ctx, text, tx, ty, style.textColor, 255, font);

    // 边框
    strokeRect(ctx, rect, style.radius, style.borderColor, 255, style.borderWidth);
};
