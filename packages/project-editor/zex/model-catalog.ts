import { _ } from "eez-studio-shared/i18n";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////
// ZEX 型号目录：大类（超值型 / 通用型 / 性能型）→ 具体型号
// 新建工程向导直接读这张表：加型号、改分辨率、改归类都只动这里
////////////////////////////////////////////////////////////////////////////////

export type ZexTierId = "value" | "general" | "performance";

export interface ZexTier {
    id: ZexTierId;
    /** i18n 键：类别名 */
    nameKey: string;
    /** i18n 键：类别说明 */
    descriptionKey: string;
    /** 这一档支持的频谱样式；不填 = 全部样式；填空数组 = 整档都不支持频谱 */
    spectrumVariants?: string[];
}

export interface ZexModel {
    /** 型号 id：写进工程设置，运行时用它回答「我是哪个型号」 */
    id: string;
    /** 所属大类 */
    tier: ZexTierId;
    /** 显示名 */
    name: string;
    /** 画布宽：画图用，也是写进 .zzb 的 display 宽 */
    width: number;
    /** 画布高：画图用，也是写进 .zzb 的 display 高 */
    height: number;
    /** 圆屏：画布按圆形遮罩预览 */
    round: boolean;
    /** 实际可见高度：圆屏底部切掉一截时比画布矮 */
    visibleHeight: number;
    /** Flash 预算（字节）：.zzb 装得下的上限 */
    flashBytes: number;
    /** RAM 预算（字节）：控件 + 动作的堆上限 */
    ramBytes: number;
    /** 型号自己支持的频谱样式；不填 = 跟所属大档一样；填空数组 = 这个型号不支持频谱 */
    spectrumVariants?: string[];
}

const MB = 1024 * 1024;
const KB = 1024;

export const ZEX_TIERS: ZexTier[] = [
    {
        id: "value",
        nameKey: "zex.tier.value",
        descriptionKey: "zex.tier.value.description"
    },
    {
        id: "general",
        nameKey: "zex.tier.general",
        descriptionKey: "zex.tier.general.description"
    },
    {
        id: "performance",
        nameKey: "zex.tier.performance",
        descriptionKey: "zex.tier.performance.description"
    }
];

export const ZEX_MODELS: ZexModel[] = [
    {
        id: "ZEX_F12B_L090_Z01",
        tier: "value",
        name: "ZEX_F12B_L090_Z01",
        width: 128,
        height: 128,
        round: true,
        visibleHeight: 128,
        flashBytes: 2 * MB,
        ramBytes: 16 * KB
    },
    {
        id: "ZEX_F8_L096_Z01",
        tier: "value",
        name: "ZEX_F8_L096_Z01",
        width: 160,
        height: 80,
        round: false,
        visibleHeight: 80,
        flashBytes: 2 * MB,
        ramBytes: 16 * KB
    },
    {
        // 画布 128x128，屏是圆的且底部切掉 13 行 → 看得见的只有 128x115
        id: "ZEX_F12B_L099_Z01",
        tier: "value",
        name: "ZEX_F12B_L099_Z01",
        width: 128,
        height: 128,
        round: true,
        visibleHeight: 115,
        flashBytes: 2 * MB,
        ramBytes: 16 * KB,
        spectrumVariants: ["preset-classic"]
    },
    {
        id: "ZEX_F8_L114_Z01",
        tier: "value",
        name: "ZEX_F8_L114_Z01",
        width: 135,
        height: 240,
        round: false,
        visibleHeight: 240,
        flashBytes: 4 * MB,
        ramBytes: 32 * KB,
        // 这个型号不支持频谱控件
        spectrumVariants: []
    },
    {
        id: "ZEX_F12_L128_Z01",
        tier: "value",
        name: "ZEX_F12_L128_Z01",
        width: 240,
        height: 240,
        round: true,
        visibleHeight: 240,
        flashBytes: 4 * MB,
        ramBytes: 32 * KB
    },
    {
        id: "ZEX_F12_L138_Z01",
        tier: "value",
        name: "ZEX_F12_L138_Z01",
        width: 240,
        height: 240,
        round: true,
        visibleHeight: 240,
        flashBytes: 4 * MB,
        ramBytes: 32 * KB
    }
];

export function zexTierById(id: string): ZexTier | undefined {
    return ZEX_TIERS.find(tier => tier.id === id);
}

export function zexModelById(id: string): ZexModel | undefined {
    return ZEX_MODELS.find(model => model.id === id);
}

/** 工程档次：绑了型号看型号的档次；没绑型号的调试工程按超值型算 */
export function zexTierOfProject(
    projectStore: ProjectStore | undefined
): ZexTierId {
    const model = projectStore
        ? zexModelById(projectStore.project.settings.general.zexModel)
        : undefined;
    return model ? model.tier : "value";
}

/** 型号的分辨率文本：圆屏按实际可见高度写 */
export function zexModelResolution(model: ZexModel): string {
    return `${model.width} x ${model.visibleHeight}`;
}

export function zexModelsOfTier(tierId: string): ZexModel[] {
    return ZEX_MODELS.filter(model => model.tier === tierId);
}

export function zexTierName(tier: ZexTier): string {
    switch (tier.id) {
        case "value":
            return _("zex.tier.value", "Value");
        case "general":
            return _("zex.tier.general", "General");
        case "performance":
            return _("zex.tier.performance", "Performance");
    }
}

export function zexTierDescription(tier: ZexTier): string {
    switch (tier.id) {
        case "value":
            return _("zex.tier.value.description", "Entry level");
        case "general":
            return _("zex.tier.general.description", "General purpose");
        case "performance":
            return _("zex.tier.performance.description", "High end");
    }
}

/** 向导左侧树用的目录 id */
export const ZEX_TIER_FOLDER_PREFIX = "_zzxTier_";

export function zexTierFolderId(tierId: string): string {
    return ZEX_TIER_FOLDER_PREFIX + tierId;
}

export function zexTierIdFromFolder(folder: string): string | undefined {
    if (!folder.startsWith(ZEX_TIER_FOLDER_PREFIX)) {
        return undefined;
    }
    return folder.substring(ZEX_TIER_FOLDER_PREFIX.length);
}
