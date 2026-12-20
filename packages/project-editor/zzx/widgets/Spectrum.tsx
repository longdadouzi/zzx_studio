import React from "react";
import { makeObservable, observable } from "mobx";

import {
    IEezObject,
    IMessage,
    IPropertyGridGroupDefinition,
    makeDerivedClassInfo,
    MessageType,
    PropertyType
} from "project-editor/core/object";
import { Message } from "project-editor/store";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";
import { _ } from "eez-studio-shared/i18n";
import {
    hasFreqAxisSpectrumVariant,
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
    zzxSpectrumVariantsOfProject
} from "project-editor/zzx/spectrum-data";
import { getProjectStore } from "project-editor/store";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////
// 频谱控件：LVGL 没有对应控件，画布上由自绘层按 SGL 语义画
//
// 柱子数量和频率范围定下来之后，柱宽按控件宽度自动分，
// 柱高按控件高度的比例走，最小 2px 一根
////////////////////////////////////////////////////////////////////////////////

const barGroup: IPropertyGridGroupDefinition = {
    id: "zzx-spectrum-bar",
    title: _("zzx.spectrum.group.bar", "Bars"),
    position: 2.1
};

const axisGroup: IPropertyGridGroupDefinition = {
    id: "zzx-spectrum-axis",
    title: _("zzx.spectrum.group.axis", "Frequency axis"),
    position: 2.2
};

const curveGroup: IPropertyGridGroupDefinition = {
    id: "zzx-spectrum-curve",
    title: _("zzx.spectrum.group.curve", "Curve"),
    position: 2.3
};

const dialGroup: IPropertyGridGroupDefinition = {
    id: "zzx-spectrum-dial",
    title: _("zzx.spectrum.group.dial", "Dial"),
    position: 2.4
};

const radialGroup: IPropertyGridGroupDefinition = {
    id: "zzx-spectrum-radial",
    title: _("zzx.spectrum.group.radial", "Radial"),
    position: 2.5
};

const waterfallGroup: IPropertyGridGroupDefinition = {
    id: "zzx-spectrum-waterfall",
    title: _("zzx.spectrum.group.waterfall", "Waterfall"),
    position: 2.6
};

/* 固定样式的参数不给改 */
function hideWhenFixed(w: ZzxSpectrumWidget) {
    return isFixedSpectrumVariant(w.variant);
}

export class ZzxSpectrumWidget extends ZzxWidget {
    variant: string;
    bands: number;
    demoData: string;
    fps: number;

    barGap: number;
    barMinHeight: number;
    gradient: boolean;
    barColorStart: string;
    barColorEnd: string;
    mirror: boolean;
    negativeOpa: number;
    rainDots: number;
    topBar: boolean;
    topBarPosition: number;
    topBarWidth: number;
    topBarColor: string;
    showPeak: boolean;
    peakFallSpeed: number;
    peakColor: string;

    showFreqAxis: boolean;
    freqMin: number;
    freqMax: number;

    curveWidth: number;
    curveColor: string;
    curveFill: boolean;
    fillColorStart: string;
    fillColorEnd: string;
    curveBase: number;
    cutEnd: number;
    smooth: boolean;
    showGrid: boolean;

    dialImage: string;
    needleLength: number;
    needleWidth: number;
    needleColor: string;
    startAngle: number;
    endAngle: number;
    tickCount: number;
    showPeakLabel: boolean;

    radialInner: number;
    radialBands: number;

    waterfallRows: number;
    waterfallColorStart: string;
    waterfallColorEnd: string;

    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) =>
            projectType === ProjectType.ZZX &&
            zzxSpectrumVariantsOfProject(projectStore).length > 0,

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("zzx.spectrum", "Spectrum"),

        properties: [
            {
                name: "variant",
                displayName: _("zzx.spectrum.variant", "Style"),
                type: PropertyType.Enum,
                enumItems: (w: IEezObject) => {
                    // 只给这个型号支持的样式；当前值不在支持列表里也留着，别把老工程改掉
                    const supported = zzxSpectrumVariantsOfProject(
                        getProjectStore(w)
                    );
                    const current = (w as ZzxSpectrumWidget).variant;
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
                displayName: _("zzx.spectrum.bands", "Bars"),
                type: PropertyType.Enum,
                enumItems: SPECTRUM_BAND_COUNTS.map(n => ({
                    id: n.toString(),
                    label: n.toString()
                })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || isRadialSpectrumVariant(w.variant)
            },
            {
                name: "demoData",
                displayName: _("zzx.spectrum.demo", "Demo data"),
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
                displayName: _("zzx.spectrum.fps", "Frames per second"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup,
                hideInPropertyGrid: hideWhenFixed
            },

            // 柱形
            {
                name: "barGap",
                displayName: _("zzx.spectrum.barGap", "Gap between bars"),
                type: PropertyType.Number,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
            },
            {
                name: "barMinHeight",
                displayName: _("zzx.spectrum.barMinHeight", "Minimum bar height"),
                type: PropertyType.Number,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
            },
            {
                name: "gradient",
                displayName: _("zzx.spectrum.gradient", "Gradient"),
                type: PropertyType.Boolean,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
            },
            {
                name: "barColorStart",
                displayName: _("zzx.spectrum.barColorStart", "Bar color (bottom)"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isBarSpectrumVariant(w.variant) ||
                    !w.gradient
            },
            {
                name: "barColorEnd",
                displayName: _("zzx.spectrum.barColorEnd", "Bar color (top)"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isBarSpectrumVariant(w.variant) ||
                    !w.gradient
            },
            {
                name: "mirror",
                displayName: _("zzx.spectrum.mirror", "Show negative half"),
                type: PropertyType.Boolean,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
            },
            {
                name: "negativeOpa",
                displayName: _("zzx.spectrum.negativeOpa", "Negative half opacity"),
                type: PropertyType.Number,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isBarSpectrumVariant(w.variant) ||
                    !w.mirror
            },
            {
                name: "rainDots",
                displayName: _("zzx.spectrum.rainDots", "Rain drops"),
                type: PropertyType.Number,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    !isBarSpectrumVariant(w.variant)
            },
            {
                name: "topBar",
                displayName: _("zzx.spectrum.topBar", "Top bar"),
                type: PropertyType.Boolean,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    !isBarSpectrumVariant(w.variant)
            },
            {
                name: "topBarPosition",
                displayName: _("zzx.spectrum.topBarPosition", "Top bar position (%)"),
                type: PropertyType.Number,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    !isBarSpectrumVariant(w.variant) || !w.topBar
            },
            {
                name: "topBarWidth",
                displayName: _("zzx.spectrum.topBarWidth", "Top bar width"),
                type: PropertyType.Number,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    !isBarSpectrumVariant(w.variant) || !w.topBar
            },
            {
                name: "topBarColor",
                displayName: _("zzx.spectrum.topBarColor", "Top bar color"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    !isBarSpectrumVariant(w.variant) || !w.topBar
            },
            {
                name: "showPeak",
                displayName: _("zzx.spectrum.showPeak", "Peak hold"),
                type: PropertyType.Boolean,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isBarSpectrumVariant(w.variant)
            },
            {
                name: "peakFallSpeed",
                displayName: _("zzx.spectrum.peakFallSpeed", "Peak fall speed"),
                type: PropertyType.Number,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isBarSpectrumVariant(w.variant) ||
                    !w.showPeak
            },
            {
                name: "peakColor",
                displayName: _("zzx.spectrum.peakColor", "Peak color"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: barGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isBarSpectrumVariant(w.variant) ||
                    !w.showPeak
            },

            // 频率轴
            {
                name: "showFreqAxis",
                displayName: _("zzx.spectrum.showFreqAxis", "Show frequency axis"),
                type: PropertyType.Boolean,
                propertyGridGroup: axisGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !hasFreqAxisSpectrumVariant(w.variant)
            },
            {
                name: "freqMin",
                displayName: _("zzx.spectrum.freqMin", "Lowest frequency (Hz)"),
                type: PropertyType.Number,
                propertyGridGroup: axisGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !hasFreqAxisSpectrumVariant(w.variant)
            },
            {
                name: "freqMax",
                displayName: _("zzx.spectrum.freqMax", "Highest frequency (Hz)"),
                type: PropertyType.Number,
                propertyGridGroup: axisGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !hasFreqAxisSpectrumVariant(w.variant)
            },

            // 曲线
            {
                name: "curveWidth",
                displayName: _("zzx.spectrum.curveWidth", "Curve width"),
                type: PropertyType.Number,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
            },
            {
                name: "curveColor",
                displayName: _("zzx.spectrum.curveColor", "Curve color"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
            },
            {
                name: "curveFill",
                displayName: _("zzx.spectrum.curveFill", "Fill under curve"),
                type: PropertyType.Boolean,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isCurveSpectrumVariant(w.variant) ||
                    w.variant == "area"
            },
            {
                name: "fillColorStart",
                displayName: _("zzx.spectrum.fillColorStart", "Fill color (top)"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isCurveSpectrumVariant(w.variant) ||
                    (w.variant != "area" && !w.curveFill)
            },
            {
                name: "fillColorEnd",
                displayName: _("zzx.spectrum.fillColorEnd", "Fill color (bottom)"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) ||
                    !isCurveSpectrumVariant(w.variant) ||
                    (w.variant != "area" && !w.curveFill)
            },
            {
                name: "curveBase",
                displayName: _("zzx.spectrum.curveBase", "Curve base line (%)"),
                type: PropertyType.Number,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
            },
            {
                name: "cutEnd",
                displayName: _("zzx.spectrum.cutEnd", "Curve end position (%)"),
                type: PropertyType.Number,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
            },
            {
                name: "smooth",
                displayName: _("zzx.spectrum.smooth", "Smooth curve"),
                type: PropertyType.Boolean,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
            },
            {
                name: "showGrid",
                displayName: _("zzx.spectrum.showGrid", "Show grid"),
                type: PropertyType.Boolean,
                propertyGridGroup: curveGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isCurveSpectrumVariant(w.variant)
            },

            // 仪表
            {
                name: "dialImage",
                displayName: _("zzx.spectrum.dialImage", "Dial background image"),
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "bitmaps",
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },
            {
                name: "needleLength",
                displayName: _("zzx.spectrum.needleLength", "Needle length (%)"),
                type: PropertyType.Number,
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },
            {
                name: "needleWidth",
                displayName: _("zzx.spectrum.needleWidth", "Needle width"),
                type: PropertyType.Number,
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },
            {
                name: "needleColor",
                displayName: _("zzx.spectrum.needleColor", "Needle color"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },
            {
                name: "startAngle",
                displayName: _("zzx.spectrum.startAngle", "Start angle (deg)"),
                type: PropertyType.Number,
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },
            {
                name: "endAngle",
                displayName: _("zzx.spectrum.endAngle", "End angle (deg)"),
                type: PropertyType.Number,
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },
            {
                name: "tickCount",
                displayName: _("zzx.spectrum.tickCount", "Tick count"),
                type: PropertyType.Number,
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },
            {
                name: "showPeakLabel",
                displayName: _("zzx.spectrum.showPeakLabel", "Show peak frequency"),
                type: PropertyType.Boolean,
                propertyGridGroup: dialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isDialSpectrumVariant(w.variant)
            },

            // 径向
            {
                name: "radialInner",
                displayName: _("zzx.spectrum.radialInner", "Inner radius (%)"),
                type: PropertyType.Number,
                propertyGridGroup: radialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isRadialSpectrumVariant(w.variant)
            },
            {
                name: "radialBands",
                displayName: _("zzx.spectrum.radialBands", "Radial bars"),
                type: PropertyType.Enum,
                enumItems: SPECTRUM_RADIAL_BAND_COUNTS.map(n => ({
                    id: n.toString(),
                    label: n.toString()
                })),
                enumDisallowUndefined: true,
                propertyGridGroup: radialGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isRadialSpectrumVariant(w.variant)
            },

            // 瀑布
            {
                name: "waterfallRows",
                displayName: _("zzx.spectrum.waterfallRows", "Rows"),
                type: PropertyType.Number,
                propertyGridGroup: waterfallGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isWaterfallSpectrumVariant(w.variant)
            },
            {
                name: "waterfallColorStart",
                displayName: _("zzx.spectrum.waterfallColorStart", "Color (low)"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: waterfallGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isWaterfallSpectrumVariant(w.variant)
            },
            {
                name: "waterfallColorEnd",
                displayName: _("zzx.spectrum.waterfallColorEnd", "Color (high)"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: waterfallGroup,
                hideInPropertyGrid: (w: ZzxSpectrumWidget) =>
                    hideWhenFixed(w) || !isWaterfallSpectrumVariant(w.variant)
            }
        ],

        defaultValue: {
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
            mirror: false,
            negativeOpa: 255,
            rainDots: 0,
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
        },

        icon: (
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
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        },

        check: (widget: ZzxSpectrumWidget, messages: IMessage[]) => {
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
                            "zzx.spectrum.freqRange",
                            "Highest frequency must be greater than the lowest one"
                        ),
                        widget
                    )
                );
            }

            // 型号不支持这个样式：设备上画不出来，提示一声
            const supported = zzxSpectrumVariantsOfProject(
                getProjectStore(widget)
            );
            if (supported.indexOf(widget.variant) < 0) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _(
                            "zzx.spectrum.variantNotSupported",
                            "This screen model does not support this spectrum style"
                        ),
                        widget
                    )
                );
            }
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            variant: observable,
            bands: observable,
            demoData: observable,
            fps: observable,
            barGap: observable,
            barMinHeight: observable,
            gradient: observable,
            barColorStart: observable,
            barColorEnd: observable,
            mirror: observable,
            negativeOpa: observable,
            rainDots: observable,
            topBar: observable,
            topBarPosition: observable,
            topBarWidth: observable,
            topBarColor: observable,
            showPeak: observable,
            peakFallSpeed: observable,
            peakColor: observable,
            showFreqAxis: observable,
            freqMin: observable,
            freqMax: observable,
            curveWidth: observable,
            curveColor: observable,
            curveFill: observable,
            fillColorStart: observable,
            fillColorEnd: observable,
            curveBase: observable,
            cutEnd: observable,
            smooth: observable,
            showGrid: observable,
            dialImage: observable,
            needleLength: observable,
            needleWidth: observable,
            needleColor: observable,
            startAngle: observable,
            endAngle: observable,
            tickCount: observable,
            showPeakLabel: observable,
            radialInner: observable,
            radialBands: observable,
            waterfallRows: observable,
            waterfallColorStart: observable,
            waterfallColorEnd: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        // 频谱没有图形引擎的实现，只留一个透明占位
        code.createObject("lv_obj_create");
    }
}
