import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////
// ZZX 型号目录：大类（超值型 / 通用型 / 性能型）→ 具体型号
// 新建工程向导直接读这张表：加型号、改分辨率、改归类都只动这里
////////////////////////////////////////////////////////////////////////////////

export type ZzxTierId = "value" | "general" | "performance";

export interface ZzxTier {
    id: ZzxTierId;
    /** i18n 键：类别名 */
    nameKey: string;
    /** i18n 键：类别说明 */
    descriptionKey: string;
}

export interface ZzxModel {
    /** 型号 id：写进工程设置，运行时用它回答「我是哪个型号」 */
    id: string;
    /** 所属大类 */
    tier: ZzxTierId;
    /** 显示名 */
    name: string;
    /** 屏幕分辨率 */
    width: number;
    height: number;
}

export const ZZX_TIERS: ZzxTier[] = [
    {
        id: "value",
        nameKey: "zzx.tier.value",
        descriptionKey: "zzx.tier.value.description"
    },
    {
        id: "general",
        nameKey: "zzx.tier.general",
        descriptionKey: "zzx.tier.general.description"
    },
    {
        id: "performance",
        nameKey: "zzx.tier.performance",
        descriptionKey: "zzx.tier.performance.description"
    }
];

export const ZZX_MODELS: ZzxModel[] = [
    {
        id: "ZZX-V43",
        tier: "value",
        name: "ZZX-V43",
        width: 480,
        height: 272
    },
    {
        id: "ZZX-V70",
        tier: "value",
        name: "ZZX-V70",
        width: 800,
        height: 480
    },
    {
        id: "ZZX-G43",
        tier: "general",
        name: "ZZX-G43",
        width: 480,
        height: 272
    },
    {
        id: "ZZX-G70",
        tier: "general",
        name: "ZZX-G70",
        width: 800,
        height: 480
    },
    {
        id: "ZZX-G101",
        tier: "general",
        name: "ZZX-G101",
        width: 1024,
        height: 600
    },
    {
        id: "ZZX-P70",
        tier: "performance",
        name: "ZZX-P70",
        width: 800,
        height: 480
    },
    {
        id: "ZZX-P101",
        tier: "performance",
        name: "ZZX-P101",
        width: 1024,
        height: 600
    }
];

export function zzxTierById(id: string): ZzxTier | undefined {
    return ZZX_TIERS.find(tier => tier.id === id);
}

export function zzxModelById(id: string): ZzxModel | undefined {
    return ZZX_MODELS.find(model => model.id === id);
}

export function zzxModelsOfTier(tierId: string): ZzxModel[] {
    return ZZX_MODELS.filter(model => model.tier === tierId);
}

export function zzxTierName(tier: ZzxTier): string {
    switch (tier.id) {
        case "value":
            return _("zzx.tier.value", "Value");
        case "general":
            return _("zzx.tier.general", "General");
        case "performance":
            return _("zzx.tier.performance", "Performance");
    }
}

export function zzxTierDescription(tier: ZzxTier): string {
    switch (tier.id) {
        case "value":
            return _("zzx.tier.value.description", "Entry level");
        case "general":
            return _("zzx.tier.general.description", "General purpose");
        case "performance":
            return _("zzx.tier.performance.description", "High end");
    }
}

/** 向导左侧树用的目录 id */
export const ZZX_TIER_FOLDER_PREFIX = "_zzxTier_";

export function zzxTierFolderId(tierId: string): string {
    return ZZX_TIER_FOLDER_PREFIX + tierId;
}

export function zzxTierIdFromFolder(folder: string): string | undefined {
    if (!folder.startsWith(ZZX_TIER_FOLDER_PREFIX)) {
        return undefined;
    }
    return folder.substring(ZZX_TIER_FOLDER_PREFIX.length);
}
