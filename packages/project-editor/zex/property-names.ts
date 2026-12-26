// ZEX 控件属性的中文标签，按属性名匹配；V1 与 V3 共用
export const ZEX_PROPERTY_NAMES: { [name: string]: string } = {
    name: "名称",
    group: "分组",
    groupIndex: "分组序号",
    useStyle: "使用样式",
    localStyles: "本地样式",
    widgetFlags: "标志",
    states: "状态",
    eventHandlers: "事件处理",
    geometryProperties: "位置和尺寸",
    children: "子控件",
    codeIdentifier: "代码标识符",

    value: "值",
    min: "最小值",
    max: "最大值",
    rangeMin: "范围最小值",
    rangeMax: "范围最大值",
    step: "步长",
    startValue: "起始值",
    endValue: "结束值",
    valueStart: "起始值",
    valueLeft: "左值",
    previewValue: "预览值",
    previewValueStart: "预览起始值",
    previewValueLeft: "预览左值",

    rotation: "旋转",
    startAngle: "起始角度",
    endAngle: "结束角度",
    bgStartAngle: "背景起始角度",
    bgEndAngle: "背景结束角度",
    previewStartAngle: "预览起始角度",
    previewEndAngle: "预览结束角度",
    previewBgStartAngle: "预览背景起始角度",
    previewBgEndAngle: "预览背景结束角度",
    previewRotation: "预览旋转",
    scaleRotation: "刻度旋转",
    scaleAngleRange: "刻度角度范围",
    showNoteAboutUseAngle: "说明",

    text: "文本",
    placeholder: "占位文本",
    longMode: "长文本模式",
    oneLineMode: "单行模式",
    passwordMode: "密码模式",
    maxTextLength: "最大文本长度",
    acceptedCharacters: "允许的字符",
    spans: "文本片段",
    indent: "缩进",
    overflow: "溢出",
    align: "对齐",
    newLine: "换行",
    recolor: "重新着色",
    tabName: "标签页名称",
    textarea: "文本框",

    image: "图像",
    images: "图像",
    img_recolor: "图片重新着色",
    img_recolor_opa: "图片重新着色不透明度",
    sizeMode: "尺寸模式",
    fitMode: "适配模式",
    innerAlign: "内部对齐",
    pivotX: "旋转中心X",
    pivotY: "旋转中心Y",
    duration: "时长",
    repeatInfinite: "无限重复",

    color: "颜色",
    colorStart: "起始颜色",
    colorEnd: "结束颜色",
    lightColor: "浅色",
    darkColor: "深色",
    brightness: "亮度",
    knobRecolor: "旋钮重新着色",

    options: "选项",
    selected: "选中项",
    direction: "方向",
    mode: "模式",
    displayMode: "显示模式",
    textDir: "文字方向",
    textPos: "文字位置",
    selectedBgMode: "选中背景",
    arc: "弧形角度",
    arcRadius: "弧形半径",
    bandRadius: "选中带圆角",
    visibleRows: "可见行数",
    itemImages: "每项图片",
    itemImagesSelected: "每项选中图片",
    fixedMode: "固定模式",
    rollover: "循环滚动",
    oneCheck: "单选",
    buttons: "按钮",
    header: "表头",
    chineseMode: "中文模式",
    separatorPosition: "分隔符位置",
    digitCount: "位数",
    enableAnimation: "启用动画",

    scales: "刻度",
    indicators: "指示器",
    scaleMin: "刻度最小值",
    scaleMax: "刻度最大值",
    scaleMode: "刻度模式",
    sections: "区间",
    showLabels: "显示标签",
    majorTickColor: "主刻度颜色",
    majorTickLength: "主刻度长度",
    minorTickColor: "次刻度颜色",
    minorTickLength: "次刻度长度",
    minorTickCount: "次刻度数量",
    minorTickLineWidth: "次刻度线宽",
    radiusModifier: "半径修正",
    widthModifier: "宽度修正",
    local: "本地",
    type: "类型",

    points: "坐标点",
    customUI: "自定义界面",
    containerVersion: "容器版本",
    uploadMode: "上送方式"
};

// 属性对象与基类共用，改的时候克隆一份，不影响 lvgl/ 那份副本
export function applyZexPropertyTranslations(WidgetClass: any) {
    const classInfo = WidgetClass && WidgetClass.classInfo;
    if (!classInfo || !Array.isArray(classInfo.properties)) {
        return;
    }

    classInfo.properties = classInfo.properties.map((propertyInfo: any) => {
        if (propertyInfo.displayName) {
            return propertyInfo;
        }

        const displayName = ZEX_PROPERTY_NAMES[propertyInfo.name];
        return displayName
            ? Object.assign({}, propertyInfo, { displayName })
            : propertyInfo;
    });
}
