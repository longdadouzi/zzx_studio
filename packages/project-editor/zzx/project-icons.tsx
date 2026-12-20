import React from "react";

////////////////////////////////////////////////////////////////////////////////
// ZZX 工程图标组：48×48 视框，深蓝屏面 + 青色点缀，纯矢量可缩放
// 用途：工程文件类型图标（列表 48px / 标签页 16px / 向导卡 128px）
////////////////////////////////////////////////////////////////////////////////

/** A：界面屏 + 底部引脚 */
export const ZZX_ICON_INTERFACE = (size: number) => (
    <svg viewBox="0 0 48 48" width={size} height={size}>
        <rect
            x="4"
            y="5"
            width="40"
            height="28"
            rx="4"
            fill="#06294A"
            stroke="#00E5FF"
            strokeWidth="2.5"
        />
        <rect x="10" y="11" width="15" height="4" rx="2" fill="#00E5FF" />
        <rect x="10" y="19" width="9" height="8" rx="2" fill="#ffffff" />
        <rect x="23" y="20" width="15" height="6" rx="3" fill="#12496E" />
        <rect x="23" y="20" width="9" height="6" rx="3" fill="#00E5FF" />
        <rect x="13" y="37" width="4" height="7" rx="1.5" fill="#00E5FF" />
        <rect x="19" y="37" width="4" height="7" rx="1.5" fill="#00E5FF" />
        <rect x="25" y="37" width="4" height="7" rx="1.5" fill="#00E5FF" />
        <rect x="31" y="37" width="4" height="7" rx="1.5" fill="#00E5FF" />
    </svg>
);

/** B：屏 + D-sub 串口插头 */
export const ZZX_ICON_SERIAL_PLUG = (size: number) => (
    <svg viewBox="0 0 48 48" width={size} height={size}>
        <rect
            x="2"
            y="9"
            width="25"
            height="27"
            rx="4"
            fill="#06294A"
            stroke="#00E5FF"
            strokeWidth="2.5"
        />
        <rect x="7" y="15" width="9" height="3.5" rx="1.75" fill="#00E5FF" />
        <rect x="7" y="22" width="14" height="3.5" rx="1.75" fill="#12496E" />
        <rect x="7" y="28" width="11" height="3.5" rx="1.75" fill="#12496E" />
        <rect x="27" y="18" width="5" height="9" fill="#00E5FF" />
        <path d="M32 15 h7 l5 6 v6 l-5 6 h-7 z" fill="#00E5FF" />
        <circle cx="36" cy="20" r="1.7" fill="#06294A" />
        <circle cx="36" cy="28" r="1.7" fill="#06294A" />
    </svg>
);

/** C：触摸屏 + 触点涟漪 */
export const ZZX_ICON_TOUCH = (size: number) => (
    <svg viewBox="0 0 48 48" width={size} height={size}>
        <rect
            x="4"
            y="7"
            width="40"
            height="29"
            rx="5"
            fill="#06294A"
            stroke="#00E5FF"
            strokeWidth="2.5"
        />
        <circle
            cx="24"
            cy="21.5"
            r="11"
            fill="none"
            stroke="#00E5FF"
            strokeWidth="1.8"
            opacity="0.35"
        />
        <circle
            cx="24"
            cy="21.5"
            r="7"
            fill="none"
            stroke="#00E5FF"
            strokeWidth="2.2"
            opacity="0.75"
        />
        <circle cx="24" cy="21.5" r="3.4" fill="#00E5FF" />
    </svg>
);

/** D：点阵屏 + 数据流入 */
export const ZZX_ICON_PIXEL_STREAM = (size: number) => (
    <svg viewBox="0 0 48 48" width={size} height={size}>
        <rect
            x="13"
            y="6"
            width="31"
            height="30"
            rx="4"
            fill="#06294A"
            stroke="#00E5FF"
            strokeWidth="2.5"
        />
        <rect x="17" y="11" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="24" y="11" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="31" y="11" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="17" y="18" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="24" y="18" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="31" y="18" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="17" y="25" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="24" y="25" width="5" height="5" rx="1" fill="#12496E" />
        <rect x="31" y="25" width="5" height="5" rx="1" fill="#00E5FF" />
        <rect x="2" y="13" width="6" height="6" rx="1.5" fill="#00E5FF" />
        <rect x="2" y="21" width="6" height="6" rx="1.5" fill="#00E5FF" opacity="0.6" />
        <rect x="2" y="29" width="6" height="6" rx="1.5" fill="#00E5FF" opacity="0.3" />
    </svg>
);

/** E：柱状仪表屏 + 箭头 */
export const ZZX_ICON_BAR_GAUGE = (size: number) => (
    <svg viewBox="0 0 48 48" width={size} height={size}>
        <rect
            x="11"
            y="5"
            width="33"
            height="32"
            rx="4"
            fill="#06294A"
            stroke="#00E5FF"
            strokeWidth="2.5"
        />
        <rect x="16" y="19" width="5" height="13" rx="1.5" fill="#00E5FF" />
        <rect
            x="24"
            y="12"
            width="5"
            height="20"
            rx="1.5"
            fill="#00E5FF"
            opacity="0.65"
        />
        <rect
            x="32"
            y="16"
            width="5"
            height="16"
            rx="1.5"
            fill="#00E5FF"
            opacity="0.4"
        />
        <path d="M1 21 l7 5 -7 5 z" fill="#00E5FF" />
    </svg>
);
