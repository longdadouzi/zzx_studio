import { _ } from "eez-studio-shared/i18n";

import { ProjectType } from "project-editor/core/object";
import { zzxModelById, zzxTierById } from "project-editor/zzx/model-catalog";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////
// 频谱控件的样式、参数和内置演示数据
////////////////////////////////////////////////////////////////////////////////

/* 频谱样式 */
export const SPECTRUM_VARIANTS = [
    {
        id: "bars",
        label: _("zzx.spectrum.variant.bars", "Bar chart")
    },
    {
        id: "line",
        label: _("zzx.spectrum.variant.line", "Curve")
    },
    {
        id: "area",
        label: _("zzx.spectrum.variant.area", "Filled curve")
    },
    {
        id: "radial",
        label: _("zzx.spectrum.variant.radial", "Radial bars")
    },
    {
        id: "needle",
        label: _("zzx.spectrum.variant.needle", "Needle gauge")
    },
    {
        id: "waterfall",
        label: _("zzx.spectrum.variant.waterfall", "Waterfall")
    },
    {
        id: "preset-classic",
        label: _("zzx.spectrum.variant.presetClassic", "Classic")
    },
    {
        id: "preset-neon",
        label: _("zzx.spectrum.variant.presetNeon", "Neon")
    }
];

/* 固定外观的样式：颜色、间距这些锁死，条数和频率轴还能调 */
export function isFixedSpectrumVariant(variant: string) {
    return variant == "preset-classic" || variant == "preset-neon";
}

/* 频谱样式的全局默认：全部样式都支持（瀑布图只有 V3 后端给） */
export const ZZX_SPECTRUM_ALL_VARIANTS = SPECTRUM_VARIANTS.map(v => v.id);

/* 某个型号支持哪些频谱样式：型号自己写的优先，否则看它所属的大档
   型号写 undefined = 继承大档；写了空数组 = 这个型号根本不支持频谱 */
export function zzxSpectrumVariantsForModel(modelId?: string): string[] {
    const model = modelId ? zzxModelById(modelId) : undefined;
    if (!model) return ZZX_SPECTRUM_ALL_VARIANTS;
    if (model.spectrumVariants !== undefined) return model.spectrumVariants;
    const tier = zzxTierById(model.tier);
    return tier?.spectrumVariants ?? ZZX_SPECTRUM_ALL_VARIANTS;
}

/* 当前工程支持的频谱样式：按型号，再按后端（瀑布图只有 V3 有） */
export function zzxSpectrumVariantsOfProject(
    projectStore?: ProjectStore
): string[] {
    const modelId = projectStore?.project?.settings?.general?.zzxModel;
    const projectType = projectStore?.project?.settings?.general?.projectType;
    const variants = zzxSpectrumVariantsForModel(modelId);
    if (projectType === ProjectType.ZZX_V3) {
        return variants;
    }
    return variants.filter(v => v != "waterfall");
}

/* 柱形类样式 */
export function isBarSpectrumVariant(variant: string) {
    return (
        variant == "bars" ||
        variant == "radial" ||
        isFixedSpectrumVariant(variant)
    );
}

/* 曲线类样式 */
export function isCurveSpectrumVariant(variant: string) {
    return variant == "line" || variant == "area";
}

/* 仪表样式 */
export function isDialSpectrumVariant(variant: string) {
    return variant == "needle";
}

/* 径向样式 */
export function isRadialSpectrumVariant(variant: string) {
    return variant == "radial";
}

/* 瀑布样式 */
export function isWaterfallSpectrumVariant(variant: string) {
    return variant == "waterfall";
}

/* 有频率轴的样式：经典款也能开频率轴 */
export function hasFreqAxisSpectrumVariant(variant: string) {
    return (
        variant == "bars" ||
        variant == "line" ||
        variant == "area" ||
        variant == "preset-classic"
    );
}

/* 柱子数量 */
export const SPECTRUM_BAND_COUNTS = [16, 24, 32, 48, 64, 128];

/* 径向柱子数量 */
export const SPECTRUM_RADIAL_BAND_COUNTS = [12, 24, 36, 48, 72, 96, 144];

/* 内置演示数据 */
export const SPECTRUM_DEMOS = [
    { id: "music", label: _("zzx.spectrum.demo.music", "Music") },
    {
        id: "electronic",
        label: _("zzx.spectrum.demo.electronic", "Electronic")
    },
    { id: "voice", label: _("zzx.spectrum.demo.voice", "Voice") },
    { id: "none", label: _("zzx.spectrum.demo.none", "None") }
];

/* 柱子最小高度（像素） */
export const SPECTRUM_MIN_BAR_HEIGHT = 2;

/* 默认频率范围 */
export const SPECTRUM_DEFAULT_FREQ_MIN = 20;
export const SPECTRUM_DEFAULT_FREQ_MAX = 20000;

////////////////////////////////////////////////////////////////////////////////
// 频段 → 频率：对数分布，20Hz - 20kHz 各频段等宽
////////////////////////////////////////////////////////////////////////////////

export function spectrumBandFrequency(
    index: number,
    count: number,
    min: number,
    max: number
) {
    if (count <= 1) {
        return min;
    }
    const t = index / (count - 1);
    return min * Math.pow(max / min, t);
}

/* 频率 → 短标签：20 / 100 / 1k / 10k */
export function spectrumFrequencyLabel(hz: number) {
    if (hz >= 10000) {
        return `${Math.round(hz / 1000)}k`;
    }
    if (hz >= 1000) {
        const k = hz / 1000;
        return `${k % 1 == 0 ? k.toFixed(0) : k.toFixed(1)}k`;
    }
    return `${Math.round(hz)}`;
}

////////////////////////////////////////////////////////////////////////////////
// 内置演示数据：合成的频谱帧，32 个频段 × 48 帧
////////////////////////////////////////////////////////////////////////////////

const DEMO_BANDS = 32;
const DEMO_FRAMES = 48;

/* 固定种子的伪随机：每次打开工程看到的都一样 */
function makeRandom(seed: number) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
    };
}

type DemoStyle = "music" | "electronic" | "voice";

function buildDemo(seed: number, style: DemoStyle): number[][] {
    const rand = makeRandom(seed);
    const frames: number[][] = [];

    const bassSeq = [0, 0, 3, 5, 0, 0, 7, 5];
    const leadSeq = [12, 14, 15, 17, 15, 12, 10, 12];

    for (let f = 0; f < DEMO_FRAMES; f++) {
        const row = new Array(DEMO_BANDS).fill(0);
        const beat = f % 6;
        const bar = Math.floor(f / 12) % 4;

        for (let i = 0; i < DEMO_BANDS; i++) {
            // 1/f 倾斜的底噪
            row[i] =
                (0.16 + 0.42 * Math.exp(-i / 7)) * (0.6 + 0.4 * rand());
        }

        if (style == "voice") {
            // 人声：中低频为主，随句子起伏
            const phrase = Math.sin((f / DEMO_FRAMES) * Math.PI * 4);
            for (let i = 2; i < 18; i++) {
                const formant = 1 - Math.abs(i - 8) / 12;
                row[i] += 0.5 * Math.max(0, formant) * (0.5 + 0.5 * phrase);
            }
            for (let i = 18; i < DEMO_BANDS; i++) {
                row[i] += 0.08 * rand();
            }
            const env = phrase > 0.4 ? 1 : 0.45;
            for (let i = 0; i < DEMO_BANDS; i++) {
                row[i] = Math.max(0, Math.min(100, row[i] * 100 * env));
            }
            frames.push(row);
            continue;
        }

        // 底鼓：低频冲击
        if (beat == 0) {
            for (let i = 0; i < 4; i++) {
                row[i] += 0.75 * (1 - i / 5);
            }
        }

        // 贝斯：跟着和弦走
        const bassIdx = bassSeq[Math.floor(f / 3) % bassSeq.length];
        for (let i = 0; i < 8; i++) {
            const d = Math.abs(i - bassIdx);
            if (d <= 2) {
                row[i] += 0.55 * (1 - d / 3);
            }
        }

        // 军鼓
        if (beat == 3) {
            for (let i = 8; i < 20; i++) {
                row[i] += 0.45 * rand();
            }
        }

        // 踩镲
        if (f % 3 == 2) {
            for (let i = 22; i < DEMO_BANDS; i++) {
                row[i] += 0.3 * rand();
            }
        }

        if (style == "electronic") {
            // 电子：锯齿琶音铺中高频
            const arp = Math.floor(f / 2) % 6;
            for (let i = 12; i < 28; i++) {
                const d = Math.abs(i - (14 + arp * 2));
                if (d <= 2) {
                    row[i] += 0.45 * (1 - d / 3);
                }
            }
        } else {
            // 音乐：主音旋律
            const leadIdx = leadSeq[Math.floor(f / 4) % leadSeq.length];
            for (let i = 10; i < 26; i++) {
                const d = Math.abs(i - leadIdx);
                if (d <= 3) {
                    row[i] += 0.42 * (1 - d / 4);
                }
            }
        }

        // 小节强弱
        const env = bar == 0 ? 1 : bar == 1 ? 0.75 : bar == 2 ? 0.9 : 0.6;
        for (let i = 0; i < DEMO_BANDS; i++) {
            row[i] = Math.max(0, Math.min(100, row[i] * 100 * env));
        }

        frames.push(row);
    }

    return frames;
}

const MUSIC_FRAMES = buildDemo(20250101, "music");
const ELECTRONIC_FRAMES = buildDemo(20250202, "electronic");
const VOICE_FRAMES = buildDemo(20250303, "voice");

export function getSpectrumDemoFrames(id: string): number[][] {
    if (id == "electronic") {
        return ELECTRONIC_FRAMES;
    }
    if (id == "voice") {
        return VOICE_FRAMES;
    }
    if (id == "none") {
        return [];
    }
    return MUSIC_FRAMES;
}

/* 帧数少的时候按频段数取样，多的时候重采样 */
export function resampleSpectrum(
    frame: number[],
    count: number
): number[] {
    const result: number[] = [];
    const src = frame.length;

    for (let i = 0; i < count; i++) {
        if (src <= 1) {
            result.push(frame[0] ?? 0);
            continue;
        }
        const pos = (i / (count - 1)) * (src - 1);
        const i0 = Math.floor(pos);
        const i1 = Math.min(src - 1, i0 + 1);
        const t = pos - i0;
        result.push((frame[i0] ?? 0) * (1 - t) + (frame[i1] ?? 0) * t);
    }

    return result;
}
