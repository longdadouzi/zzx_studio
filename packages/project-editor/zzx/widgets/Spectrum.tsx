import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";
import { _ } from "eez-studio-shared/i18n";
import { zzxSpectrumVariantsOfProject } from "project-editor/zzx/spectrum-data";
import {
    spectrumCheck,
    spectrumDefaultValue,
    spectrumFillColorDefaults,
    spectrumProperties,
    SpectrumIcon
} from "project-editor/zzx/spectrum-props";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////
// 频谱控件：LVGL 没有对应控件，画布上由自绘层按 ZZX 控件语义画
//
// 柱子数量和频率范围定下来之后，柱宽按控件宽度自动分，
// 柱高按控件高度的比例走，最小 2px 一根
////////////////////////////////////////////////////////////////////////////////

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
    classicColorStart: string;
    classicColorEnd: string;
    neonColorStart: string;
    neonColorEnd: string;
    mirror: boolean;
    negativeOpa: number;
    rainDots: number;
    rainDotColor: string;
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

        properties: spectrumProperties,

        defaultValue: spectrumDefaultValue,

        icon: SpectrumIcon,

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        },

        check: spectrumCheck,

        beforeLoadHook: (object: ZzxSpectrumWidget, jsObject: any) => {
            spectrumFillColorDefaults(jsObject);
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
            classicColorStart: observable,
            classicColorEnd: observable,
            neonColorStart: observable,
            neonColorEnd: observable,
            mirror: observable,
            negativeOpa: observable,
            rainDots: observable,
            rainDotColor: observable,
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
