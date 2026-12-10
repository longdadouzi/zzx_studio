////////////////////////////////////////////////////////////////////////////////
// RAM / Flash 占用表 —— 数值全部来自 PC 运行时实测（每种类型 1 个 vs 3 个取斜率）
// RAM = SGL 堆已用字节（含分配器开销）；Flash = .zzb 里的字节
////////////////////////////////////////////////////////////////////////////////

/** 空工程（1 页、无资源）的 .zzb 体积 */
export const ZZB_BASE_FLASH_BYTES = 316;

/** 每多一页的 .zzb 增量（页索引项 + 页头 + 页面根 Screen 记录） */
export const PAGE_FLASH_BYTES = 78;

/** 一页的常驻堆开销（页面结构 + 根 Screen 控件），不含运行时初始化 */
export const PAGE_RAM_BYTES = 504;

export const WIDGET_RAM_BYTES: { [type: string]: number } = {
    "ZzxAnalogClockWidget": 224,
    "ZzxArcWidget": 192,
    "ZzxBarWidget": 144,
    "ZzxBatteryWidget": 144,
    "ZzxBoxWidget": 160,
    "ZzxButtonWidget": 136,
    "ZzxCalendarWidget": 24,
    "ZzxCheckboxWidget": 144,
    "ZzxCircleWidget": 128,
    "ZzxContainerWidget": 136,
    "ZzxDropdownWidget": 200,
    "ZzxImageButtonWidget": 168,
    "ZzxImageWidget": 144,
    "ZzxLabelWidget": 144,
    "ZzxLedWidget": 120,
    "ZzxLineWidget": 144,
    "ZzxListButtonWidget": 136,
    "ZzxListWidget": 184,
    "ZzxMeterWidget": 176,
    "ZzxNumberKbdWidget": 192,
    "ZzxPolygonWidget": 216,
    "ZzxProgressWidget": 168,
    "ZzxQRCodeWidget": 276,
    "ZzxRingWidget": 192,
    "ZzxRollerWidget": 200,
    "ZzxScrollViewWidget": 184,
    "ZzxSliderWidget": 144,
    "ZzxSpinboxWidget": 176,
    "ZzxStatusBarWidget": 320,
    "ZzxSwitchWidget": 136,
    "ZzxTabWidget": 24,
    "ZzxTabviewWidget": 344,
    "ZzxTextBoxWidget": 360,
    "ZzxTextEditWidget": 336,
    "ZzxTextListWidget": 192,
};

export const WIDGET_FLASH_BYTES: { [type: string]: number } = {
    "ZzxAnalogClockWidget": 94,
    "ZzxArcWidget": 127,
    "ZzxBarWidget": 81,
    "ZzxBatteryWidget": 64,
    "ZzxBoxWidget": 52,
    "ZzxButtonWidget": 46,
    "ZzxCalendarWidget": 46,
    "ZzxCheckboxWidget": 46,
    "ZzxCircleWidget": 46,
    "ZzxContainerWidget": 46,
    "ZzxDropdownWidget": 53,
    "ZzxImageButtonWidget": 46,
    "ZzxImageWidget": 92,
    "ZzxLabelWidget": 58,
    "ZzxLedWidget": 46,
    "ZzxLineWidget": 46,
    "ZzxListButtonWidget": 46,
    "ZzxListWidget": 46,
    "ZzxMeterWidget": 46,
    "ZzxNumberKbdWidget": 58,
    "ZzxPolygonWidget": 46,
    "ZzxProgressWidget": 68,
    "ZzxQRCodeWidget": 70,
    "ZzxRingWidget": 66,
    "ZzxRollerWidget": 59,
    "ZzxScrollViewWidget": 55,
    "ZzxSliderWidget": 81,
    "ZzxSpinboxWidget": 76,
    "ZzxStatusBarWidget": 46,
    "ZzxSwitchWidget": 46,
    "ZzxTabWidget": 46,
    "ZzxTabviewWidget": 66,
    "ZzxTextBoxWidget": 52,
    "ZzxTextEditWidget": 61,
    "ZzxTextListWidget": 53,
};

export const ACTION_RAM_BYTES: { [type: string]: number } = {
    "CompareActionComponent": 128,
    "CounterActionComponent": 136,
    "DelayActionComponent": 120,
    "EncoderActionComponent": 104,
    "EventTriggerActionComponent": 120,
    "KeyListActionComponent": 152,
    "LoopActionComponent": 160,
    "RecvDataActionComponent": 192,
    "SendDataActionComponent": 192,
    "SetVariableActionComponent": 152,
    "StartActionComponent": 104,
    "SwitchActionComponent": 152,
    "ZzxActionComponent": 120,
};

export const ACTION_FLASH_BYTES: { [type: string]: number } = {
    "CompareActionComponent": 29,
    "CounterActionComponent": 23,
    "DelayActionComponent": 21,
    "EncoderActionComponent": 12,
    "EventTriggerActionComponent": 23,
    "KeyListActionComponent": 27,
    "LoopActionComponent": 43,
    "RecvDataActionComponent": 23,
    "SendDataActionComponent": 23,
    "SetVariableActionComponent": 23,
    "StartActionComponent": 12,
    "SwitchActionComponent": 23,
    "ZzxActionComponent": 23,
};

/** 每条连线的增量 */
export const ACTION_EDGE_RAM_BYTES = 114.00;
export const ACTION_EDGE_FLASH_BYTES = 4.00;

/** 每个局部变量的增量 */
export const LOCAL_VAR_RAM_BYTES = 44.00;
export const LOCAL_VAR_FLASH_BYTES = 12.00;

/** 每个全局变量的增量（初始化阶段就占堆） */
export const GLOBAL_VAR_RAM_BYTES = 44.00;
export const GLOBAL_VAR_FLASH_BYTES = 12.00;

/** 文本每字符的增量（Label 实测 200 字符） */
export const TEXT_RAM_PER_CHAR = 1.00;
export const TEXT_FLASH_PER_CHAR = 1.00;

/** options 每字符的增量（Roller 实测 20 条） */
export const OPTIONS_RAM_PER_CHAR = 1.22;
export const OPTIONS_FLASH_PER_CHAR = 1.08;

/** 条目列表每字符的增量（TextList 实测 20 条） */
export const ITEMS_RAM_PER_CHAR = 14.72;
export const ITEMS_FLASH_PER_CHAR = 0.92;

/** 点集每个点的增量（Line 实测 60 点） */
export const POINTS_RAM_PER_POINT = 4.27;
export const POINTS_FLASH_PER_POINT = 4.12;

/** 表里没有的类型按最大值兜底（宁可高估） */
export const DEFAULT_WIDGET_RAM_BYTES = 360;
export const DEFAULT_WIDGET_FLASH_BYTES = 127;
export const DEFAULT_ACTION_RAM_BYTES = 192;
export const DEFAULT_ACTION_FLASH_BYTES = 43;

// 实测失败的类型（渲染卡死），按兜底值算：ZzxDialogWidget / ZzxKeyboardWidget / ZzxWindowWidget
