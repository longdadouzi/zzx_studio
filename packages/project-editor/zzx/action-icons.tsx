import React from "react";

////////////////////////////////////////////////////////////////////////////////
// ZZX 自有动作组件图标：统一 24×24 描边风格（stroke 2 / 圆角端点）
////////////////////////////////////////////////////////////////////////////////

const base = {
    viewBox: "0 0 24 24",
    strokeWidth: "2",
    stroke: "currentColor",
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const
};

/** 起点：起跑线 + 播放三角 */
export const ZZX_ICON_START = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M5 5v14" />
        <path d="M12 6l8 6-8 6z" />
    </svg>
);

/** 延时：时钟 */
export const ZZX_ICON_DELAY = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7v5l3 2" />
    </svg>
);

/** 分支：一条线分成三路 */
export const ZZX_ICON_SWITCH = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <circle cx="4" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="20" cy="5" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="20" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="20" cy="19" r="1.3" fill="currentColor" stroke="none" />
        <path d="M5.5 12h3" />
        <path d="M8.5 12c0-4 2.5-7 6.5-7h3.7" />
        <path d="M8.5 12h10.2" />
        <path d="M8.5 12c0 4 2.5 7 6.5 7h3.7" />
    </svg>
);

/** 计数：圆里一个向上的箭头 */
export const ZZX_ICON_COUNTER = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <circle cx="12" cy="12" r="8" />
        <path d="M12 16V8" />
        <path d="M9 11l3-3 3 3" />
    </svg>
);

/** 循环：回转箭头 */
export const ZZX_ICON_LOOP = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M19.5 12a7.5 7.5 0 11-2.2-5.3" />
        <path d="M20 3.5V8h-4.5" />
    </svg>
);

/** 比较：两条对向箭头 */
export const ZZX_ICON_COMPARE = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M4 9h16" />
        <path d="M7 6L4 9l3 3" />
        <path d="M20 15H4" />
        <path d="M17 12l3 3-3 3" />
    </svg>
);

/** 赋值：方框里的等号 */
export const ZZX_ICON_SET_VARIABLE = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <rect x="3" y="7" width="18" height="10" rx="2" />
        <path d="M7 12h4" />
        <path d="M13 12h4" />
    </svg>
);

/** 执行动作：闪电 */
export const ZZX_ICON_ACTION = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M13 2L4 14h6l-1 8 9-12h-6z" />
    </svg>
);

/** 设值：滑块 */
export const ZZX_ICON_SET_VALUE = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M3 12h18" />
        <circle cx="9" cy="12" r="2.6" />
    </svg>
);

/** 编码器：旋钮加旋转箭头 */
export const ZZX_ICON_ENCODER = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <circle cx="12" cy="12" r="6.5" />
        <path d="M12 12V8" />
        <path d="M5.5 8.5A8 8 0 0118.5 8.5" />
        <path d="M16.5 6.3l2 2.2-2 2.2" />
    </svg>
);

/** 按键列表：键盘 */
export const ZZX_ICON_KEY_LIST = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <path d="M6 10h3" />
        <path d="M10.5 10h3" />
        <path d="M15 10h3" />
        <path d="M6 14h12" />
    </svg>
);

/** 事件触发器：中心一点加扩散波纹 */
export const ZZX_ICON_EVENT_TRIGGER = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <circle cx="12" cy="12" r="2.4" />
        <path d="M7.9 7.9a5.8 5.8 0 000 8.2" />
        <path d="M16.1 7.9a5.8 5.8 0 010 8.2" />
        <path d="M4.8 4.8a10.2 10.2 0 000 14.4" />
        <path d="M19.2 4.8a10.2 10.2 0 010 14.4" />
    </svg>
);

/** 型号卡：显示器 */
export const ZZX_ICON_MODEL = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <rect x="2" y="4" width="20" height="13" rx="2" />
        <path d="M8 21h8" />
        <path d="M12 17v4" />
    </svg>
);

/** 发送数据：向右的箭头出框 */
export const ZZX_ICON_SEND_DATA = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M4 5v14" />
        <path d="M8 12h12" />
        <path d="M16 8l4 4-4 4" />
    </svg>
);

/** 接收数据处理：向左的箭头入框 */
export const ZZX_ICON_RECV_DATA = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M20 5v14" />
        <path d="M16 12H4" />
        <path d="M8 8l-4 4 4 4" />
    </svg>
);

/** 计量表：表盘加指针 */
export const ZZX_ICON_METER = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M4 17a8 8 0 0116 0" />
        <path d="M12 17l4-5" />
        <path d="M4 17h2" />
        <path d="M18 17h2" />
    </svg>
);

/** PID 控制器：调节旋钮加波形 */
export const ZZX_ICON_PID = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <circle cx="12" cy="12" r="7" />
        <path d="M12 12l3.5-4" />
        <path d="M12 5v2" />
        <path d="M12 17v2" />
        <path d="M5 12h2" />
        <path d="M17 12h2" />
    </svg>
);

/** 滑动：手指划过屏幕 */
export const ZZX_ICON_SWIPE = (
    <svg {...base}>
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M3 15c3-4 6-6 9-6" />
        <path d="M12 9l3 0" />
        <path d="M6 19h12" />
        <path d="M16 16l3 3-3 3" />
    </svg>
);
