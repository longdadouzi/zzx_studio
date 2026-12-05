import type { ZzxWidget } from "project-editor/zzx/widgets";
import type { ZzxPageRuntime } from "project-editor/zzx/page-runtime";

////////////////////////////////////////////////////////////////////////////////
// 画布自绘渲染的类型定义（参照 SGL 的绘制语义）
////////////////////////////////////////////////////////////////////////////////

/** 画布绝对坐标的矩形 */
export interface ZzxRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** 解析好的样式（用户在 Style 面板里设的值 + 主题默认值） */
export interface ZzxStyle {
    bgColor: string;
    bgOpa: number;
    borderColor: string;
    borderWidth: number;
    radius: number;
    textColor: string;
    textAlign: "LEFT" | "CENTER" | "RIGHT";
    /** SGL 的 obj->focus 为 1 时边框被 mask 掉 */
    borderMasked: boolean;
}

/** 主题色板，对应 SGL 的 SGL_DEFAULT_* 系列 */
export interface ZzxTheme {
    dark: boolean;
    bg: string;
    card: string;
    grey: string;
    text: string;
    border: string;
    accent: string;
    line: string;
    scrollFg: string;
    scrollBg: string;
    /** 默认字体，运行时用的是 consolas14 */
    font: string;
}

/** 控件的绘制函数 */
export type ZzxPainter = (
    ctx: CanvasRenderingContext2D,
    widget: ZzxWidget,
    rect: ZzxRect,
    style: ZzxStyle,
    theme: ZzxTheme,
    runtime: ZzxPageRuntime
) => void;
