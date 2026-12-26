import React from "react";

import {
    IEezObject,
    IMessage,
    MessageType,
    PropertyInfo,
    PropertyType
} from "project-editor/core/object";
import { getProjectStore, Message } from "project-editor/store";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { _ } from "eez-studio-shared/i18n";

import {
    hasFreqAxisSpectrumVariant,
    isBarOnlySpectrumVariant,
    isBarSpectrumVariant,
    isCurveSpectrumVariant,
    isDialSpectrumVariant,
    isFixedSpectrumVariant,
    isRadialSpectrumVariant,
    isWaterfallSpectrumVariant,
    SPECTRUM_BAND_COUNTS,
    SPECTRUM_DEMOS,
    SPECTRUM_RADIAL_BAND_COUNTS,
    SPECTRUM_VARIANTS,
    zexSpectrumVariantsOfProject
} from "project-editor/zex/spectrum-data";

////////////////////////////////////////////////////////////////////////////////
// 频谱控件的公共部分：属性表、默认值、图标、校验
//
// V1（ZEX 运行时）与 V3（LVGL 后端）两套控件类共用这一份，
// 改属性只改这里，两边不会走偏
////////////////////////////////////////////////////////////////////////////////

/** 属性表与校验用到的控件字段 */
export type SpectrumWidgetLike = {
    variant: string;
    gradient: boolean;
    mirror: boolean;
    showPeak: boolean;
    curveFill: boolean;
    topBar: boolean;
    freqMin?: number;
    freqMax?: number;
};

/* 固定样式的参数不给改 */
function hideWhenFixed(w: any) {
    return isFixedSpectrumVariant(w.variant);
}

export const spectrumProperties: PropertyInfo[] = [
    {
        name: "variant",
        displayName: _("zex.spectrum.variant", "Style"),
        type: PropertyType.Enum,
        enumItems: (w: IEezObject) => {
            // 只给这个型号支持的样式；当前值不在支持列表里也留着，别把老工程改掉
            const supported = zexSpectrumVariantsOfProject(
                getProjectStore(w)
            );
            const current = (w as any).variant;
            return SPECTRUM_VARIANTS.filter(
                v =>
                    supported.indexOf(v.id) >= 0 || v.id == current
            ).map(v => ({
                id: v.id,
                label: v.label
            }));
        },
        enumDisallowUndefined: true,
        propertyGridGroup: specificGroup
    },
    {
        name: "bands",
        // 柱形类叫「柱子数量」，曲线/仪表/瀑布是采样点
        displayName: (w: IEezObject) =>
            isBarSpectrumVariant((w as any).variant)
                ? _("zex.spectrum.bands", "Bars")
                : _("zex.spectrum.samples", "Samples"),
        type: PropertyType.Enum,
        enumItems: SPECTRUM_BAND_COUNTS.map(n => ({
            id: n.toString(),
            label: n.toString()
        })),
        enumDisallowUndefined: true,
        propertyGridGroup: specificGroup,
        // 固定款只锁外观，条数照样能调
        hideInPropertyGrid: (w: any) => isRadialSpectrumVariant(w.variant)
    },
    {
        name: "demoData",
        displayName: _("zex.spectrum.demo", "Demo data"),
        type: PropertyType.Enum,
        enumItems: SPECTRUM_DEMOS.map(d => ({
            id: d.id,
            label: d.label
        })),
        enumDisallowUndefined: true,
        propertyGridGroup: specificGroup
    },
    {
        name: "fps",
        displayName: _("zex.spectrum.fps", "Frames per second"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup
    },

    // 柱形
    {
        name: "barGap",
        displayName: _("zex.spectrum.barGap", "Gap between bars"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
    },
    {
        name: "barMinHeight",
        displayName: _("zex.spectrum.barMinHeight", "Minimum bar height"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
    },
    {
        name: "gradient",
        displayName: _("zex.spectrum.gradient", "Gradient"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
    },
    {
        name: "barColorStart",
        displayName: _("zex.spectrum.barColorStart", "Bar color (bottom)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isBarSpectrumVariant(w.variant) ||
            !w.gradient
    },
    {
        name: "barColorEnd",
        displayName: _("zex.spectrum.barColorEnd", "Bar color (top)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isBarSpectrumVariant(w.variant) ||
            !w.gradient
    },
    {
        name: "classicColorStart",
        displayName: _("zex.spectrum.classicColorStart", "Classic bar color (bottom)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) => w.variant != "preset-classic"
    },
    {
        name: "classicColorEnd",
        displayName: _("zex.spectrum.classicColorEnd", "Classic bar color (top)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) => w.variant != "preset-classic"
    },
    {
        name: "neonColorStart",
        displayName: _("zex.spectrum.neonColorStart", "Neon bar color (bottom)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) => w.variant != "preset-neon"
    },
    {
        name: "neonColorEnd",
        displayName: _("zex.spectrum.neonColorEnd", "Neon bar color (top)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) => w.variant != "preset-neon"
    },
    {
        name: "mirror",
        displayName: _("zex.spectrum.mirror", "Show negative half"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isBarOnlySpectrumVariant(w.variant)
    },
    {
        name: "negativeOpa",
        displayName: _("zex.spectrum.negativeOpa", "Negative half opacity"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isBarOnlySpectrumVariant(w.variant) ||
            !w.mirror
    },
    {
        name: "rainDots",
        displayName: _("zex.spectrum.rainDots", "Rain drops"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            !isBarOnlySpectrumVariant(w.variant)
    },
    {
        name: "rainDotColor",
        displayName: _("zex.spectrum.rainDotColor", "Rain drop color"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            !isBarOnlySpectrumVariant(w.variant) || !w.rainDots
    },
    {
        name: "topBar",
        displayName: _("zex.spectrum.topBar", "Top bar"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            !isBarOnlySpectrumVariant(w.variant)
    },
    {
        name: "topBarPosition",
        displayName: _("zex.spectrum.topBarPosition", "Top bar position (%)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            !isBarOnlySpectrumVariant(w.variant) || !w.topBar
    },
    {
        name: "topBarWidth",
        displayName: _("zex.spectrum.topBarWidth", "Top bar width"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            !isBarOnlySpectrumVariant(w.variant) || !w.topBar
    },
    {
        name: "topBarColor",
        displayName: _("zex.spectrum.topBarColor", "Top bar color"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            !isBarOnlySpectrumVariant(w.variant) || !w.topBar
    },
    {
        name: "showPeak",
        displayName: _("zex.spectrum.showPeak", "Peak hold"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isBarOnlySpectrumVariant(w.variant)
    },
    {
        name: "peakFallSpeed",
        displayName: _("zex.spectrum.peakFallSpeed", "Peak fall speed"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isBarOnlySpectrumVariant(w.variant) ||
            !w.showPeak
    },
    {
        name: "peakColor",
        displayName: _("zex.spectrum.peakColor", "Peak color"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isBarOnlySpectrumVariant(w.variant) ||
            !w.showPeak
    },

    // 频率轴
    {
        name: "showFreqAxis",
        displayName: _("zex.spectrum.showFreqAxis", "Show frequency axis"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) => !hasFreqAxisSpectrumVariant(w.variant)
    },
    {
        name: "freqMin",
        displayName: _("zex.spectrum.freqMin", "Lowest frequency (Hz)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) => !hasFreqAxisSpectrumVariant(w.variant)
    },
    {
        name: "freqMax",
        displayName: _("zex.spectrum.freqMax", "Highest frequency (Hz)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) => !hasFreqAxisSpectrumVariant(w.variant)
    },

    // 曲线
    {
        name: "curveWidth",
        displayName: _("zex.spectrum.curveWidth", "Curve width"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
    },
    {
        name: "curveColor",
        displayName: _("zex.spectrum.curveColor", "Curve color"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
    },
    {
        name: "curveFill",
        displayName: _("zex.spectrum.curveFill", "Fill under curve"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isCurveSpectrumVariant(w.variant) ||
            w.variant == "area"
    },
    {
        name: "fillColorStart",
        displayName: _("zex.spectrum.fillColorStart", "Fill color (top)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isCurveSpectrumVariant(w.variant) ||
            (w.variant != "area" && !w.curveFill)
    },
    {
        name: "fillColorEnd",
        displayName: _("zex.spectrum.fillColorEnd", "Fill color (bottom)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) ||
            !isCurveSpectrumVariant(w.variant) ||
            (w.variant != "area" && !w.curveFill)
    },
    {
        name: "curveBase",
        displayName: _("zex.spectrum.curveBase", "Curve base line (%)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
    },
    {
        name: "cutEnd",
        displayName: _("zex.spectrum.cutEnd", "Curve end position (%)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
    },
    {
        name: "smooth",
        displayName: _("zex.spectrum.smooth", "Smooth curve"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
    },
    {
        name: "showGrid",
        displayName: _("zex.spectrum.showGrid", "Show grid"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
    },

    // 仪表
    {
        name: "dialImage",
        displayName: _("zex.spectrum.dialImage", "Dial background image"),
        type: PropertyType.ObjectReference,
        referencedObjectCollectionPath: "bitmaps",
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },
    {
        name: "needleLength",
        displayName: _("zex.spectrum.needleLength", "Needle length (%)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },
    {
        name: "needleWidth",
        displayName: _("zex.spectrum.needleWidth", "Needle width"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },
    {
        name: "needleColor",
        displayName: _("zex.spectrum.needleColor", "Needle color"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },
    {
        name: "startAngle",
        displayName: _("zex.spectrum.startAngle", "Start angle (deg)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },
    {
        name: "endAngle",
        displayName: _("zex.spectrum.endAngle", "End angle (deg)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },
    {
        name: "tickCount",
        displayName: _("zex.spectrum.tickCount", "Tick count"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },
    {
        name: "showPeakLabel",
        displayName: _("zex.spectrum.showPeakLabel", "Show peak frequency"),
        type: PropertyType.Boolean,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
    },

    // 径向
    {
        name: "radialInner",
        displayName: _("zex.spectrum.radialInner", "Inner radius (%)"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isRadialSpectrumVariant(w.variant)
    },
    {
        name: "radialBands",
        displayName: _("zex.spectrum.radialBands", "Radial bars"),
        type: PropertyType.Enum,
        enumItems: SPECTRUM_RADIAL_BAND_COUNTS.map(n => ({
            id: n.toString(),
            label: n.toString()
        })),
        enumDisallowUndefined: true,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isRadialSpectrumVariant(w.variant)
    },

    // 瀑布
    {
        name: "waterfallRows",
        displayName: _("zex.spectrum.waterfallRows", "Rows"),
        type: PropertyType.Number,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isWaterfallSpectrumVariant(w.variant)
    },
    {
        name: "waterfallColorStart",
        displayName: _("zex.spectrum.waterfallColorStart", "Color (low)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isWaterfallSpectrumVariant(w.variant)
    },
    {
        name: "waterfallColorEnd",
        displayName: _("zex.spectrum.waterfallColorEnd", "Color (high)"),
        type: PropertyType.ThemedColor,
        propertyGridGroup: specificGroup,
        hideInPropertyGrid: (w: any) =>
            hideWhenFixed(w) || !isWaterfallSpectrumVariant(w.variant)
    }
];

/** 老工程里的频谱控件没有这几个颜色属性：加载时补上，面板上不再空着 */
export function spectrumFillColorDefaults(jsObject: any) {
    if (!jsObject) {
        return;
    }
    if (jsObject.classicColorStart == undefined) {
        jsObject.classicColorStart = "#00C000";
    }
    if (jsObject.classicColorEnd == undefined) {
        jsObject.classicColorEnd = "#E04000";
    }
    if (jsObject.neonColorStart == undefined) {
        jsObject.neonColorStart = "#FF00E5";
    }
    if (jsObject.neonColorEnd == undefined) {
        jsObject.neonColorEnd = "#00FFF0";
    }
    /* 雨点色没设过时跟柱子顶端同色 */
    if (jsObject.rainDotColor == undefined) {
        const variant = jsObject.variant ?? "bars";
        if (variant == "preset-classic") {
            jsObject.rainDotColor = jsObject.classicColorEnd;
        } else if (variant == "preset-neon") {
            jsObject.rainDotColor = jsObject.neonColorEnd;
        } else {
            jsObject.rainDotColor = jsObject.barColorEnd ?? "#FF3D71";
        }
    }
}

export const spectrumDefaultValue = {

    left: 0,
    top: 0,
    width: 240,
    height: 120,
    clickableFlag: true,
    variant: "preset-classic",
    bands: 32,
    demoData: "music",
    fps: 30,
    barGap: 1,
    barMinHeight: 2,
    gradient: true,
    barColorStart: "#00E5FF",
    barColorEnd: "#FF3D71",
    classicColorStart: "#00C000",
    classicColorEnd: "#E04000",
    neonColorStart: "#FF00E5",
    neonColorEnd: "#00FFF0",
    mirror: false,
    negativeOpa: 255,
    rainDots: 0,
    rainDotColor: "#FF3D71",
    topBar: false,
    topBarPosition: 0,
    topBarWidth: 2,
    topBarColor: "#FFFFFF",
    showPeak: false,
    peakFallSpeed: 1,
    peakColor: "#FFFFFF",
    showFreqAxis: true,
    freqMin: 20,
    freqMax: 20000,
    curveWidth: 2,
    curveColor: "#00E5FF",
    curveFill: false,
    fillColorStart: "#00E5FF",
    fillColorEnd: "#003344",
    curveBase: 100,
    cutEnd: 100,
    smooth: true,
    showGrid: false,
    dialImage: "",
    needleLength: 80,
    needleWidth: 3,
    needleColor: "#FF3D71",
    startAngle: 210,
    endAngle: -30,
    tickCount: 9,
    showPeakLabel: true,
    radialInner: 30,
    radialBands: 48,
    waterfallRows: 40,
    waterfallColorStart: "#003344",
    waterfallColorEnd: "#00E5FF"
};

export const SpectrumIcon = (
    <svg
        viewBox="0 0 24 24"
        strokeWidth="2"
        stroke="currentColor"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <line x1="3" y1="20" x2="21" y2="20" />
        <line x1="5" y1="20" x2="5" y2="12" />
        <line x1="9" y1="20" x2="9" y2="7" />
        <line x1="13" y1="20" x2="13" y2="10" />
        <line x1="17" y1="20" x2="17" y2="5" />
        <line x1="21" y1="20" x2="21" y2="14" />
    </svg>
);

export function spectrumCheck(widget: any, messages: IMessage[]) {

    const freqMin = Number(widget.freqMin);
    const freqMax = Number(widget.freqMax);
    if (
        isFinite(freqMin) &&
        isFinite(freqMax) &&
        freqMin > 0 &&
        freqMax <= freqMin
    ) {
        messages.push(
            new Message(
                MessageType.WARNING,
                _(
                    "zex.spectrum.freqRange",
                    "Highest frequency must be greater than the lowest one"
                ),
                widget
            )
        );
    }

    // 型号不支持这个样式：设备上画不出来，提示一声
    const supported = zexSpectrumVariantsOfProject(
        getProjectStore(widget)
    );
    if (supported.indexOf(widget.variant) < 0) {
        messages.push(
            new Message(
                MessageType.WARNING,
                _(
                    "zex.spectrum.variantNotSupported",
                    "This screen model does not support this spectrum style"
                ),
                widget
            )
        );
    }
}
