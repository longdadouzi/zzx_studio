////////////////////////////////////////////////////////////////////////////////
// RAM / Flash 占用表 —— 数值全部来自 PC 运行时实测（每种类型 1 个 vs 3 个取斜率）
// RAM = 设备端堆已用字节（含分配器开销）；Flash = .zzb 里的字节
////////////////////////////////////////////////////////////////////////////////

/** 空工程（1 页、无资源）的 .zzb 体积 */
export const ZZB_BASE_FLASH_BYTES = 316;

/** 每多一页的 .zzb 增量（页索引项 + 页头 + 页面根 Screen 记录） */
export const PAGE_FLASH_BYTES = 78;

/** 一页的常驻堆开销（页面结构 + 根 Screen 控件），不含运行时初始化 */
export const PAGE_RAM_BYTES = 504;

export const WIDGET_RAM_BYTES: { [type: string]: number } = {
    "ZexAnalogClockWidget": 224,
    "ZexArcWidget": 192,
    "ZexBarWidget": 144,
    "ZexBoxWidget": 160,
    "ZexButtonWidget": 136,
    "ZexCalendarWidget": 24,
    "ZexCheckboxWidget": 144,
    "ZexCircleWidget": 128,
    "ZexContainerWidget": 136,
    "ZexDropdownWidget": 200,
    "ZexImageButtonWidget": 168,
    "ZexImageWidget": 144,
    "ZexLabelWidget": 144,
    "ZexLedWidget": 120,
    "ZexLineWidget": 144,
    "ZexListWidget": 184,
    "ZexMeterWidget": 176,
    "ZexNumberKbdWidget": 192,
    "ZexPolygonWidget": 216,
    "ZexQRCodeWidget": 276,
    "ZexRingWidget": 192,
    "ZexRollerWidget": 200,
    "ZexScrollViewWidget": 184,
    "ZexSliderWidget": 144,
    "ZexSpinboxWidget": 176,
    "ZexStatusBarWidget": 320,
    "ZexSwitchWidget": 136,
    "ZexTabWidget": 24,
    "ZexTabviewWidget": 344,
    "ZexTextBoxWidget": 360,
    "ZexTextEditWidget": 336,
    "ZexTextListWidget": 192,
};

export const WIDGET_FLASH_BYTES: { [type: string]: number } = {
    "ZexAnalogClockWidget": 94,
    "ZexArcWidget": 127,
    "ZexBarWidget": 81,
    "ZexBoxWidget": 52,
    "ZexButtonWidget": 46,
    "ZexCalendarWidget": 46,
    "ZexCheckboxWidget": 46,
    "ZexCircleWidget": 46,
    "ZexContainerWidget": 46,
    "ZexDropdownWidget": 53,
    "ZexImageButtonWidget": 46,
    "ZexImageWidget": 92,
    "ZexLabelWidget": 58,
    "ZexLedWidget": 46,
    "ZexLineWidget": 46,
    "ZexListWidget": 46,
    "ZexMeterWidget": 46,
    "ZexNumberKbdWidget": 58,
    "ZexPolygonWidget": 46,
    "ZexQRCodeWidget": 70,
    "ZexRingWidget": 66,
    "ZexRollerWidget": 59,
    "ZexScrollViewWidget": 55,
    "ZexSliderWidget": 81,
    "ZexSpinboxWidget": 76,
    "ZexStatusBarWidget": 46,
    "ZexSwitchWidget": 46,
    "ZexTabWidget": 46,
    "ZexTabviewWidget": 66,
    "ZexTextBoxWidget": 52,
    "ZexTextEditWidget": 61,
    "ZexTextListWidget": 53,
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
    "SwipeActionComponent": 104,
    "SwitchActionComponent": 152,
    "ZexActionComponent": 120,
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
    "SwipeActionComponent": 12,
    "SwitchActionComponent": 23,
    "ZexActionComponent": 23,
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

// 实测失败的类型（渲染卡死），按兜底值算：ZexDialogWidget / ZexKeyboardWidget
