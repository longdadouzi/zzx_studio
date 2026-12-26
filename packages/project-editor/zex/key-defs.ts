import { EnumItem } from "project-editor/core/object";
import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////

/** 可选按键：码值 + 显示名 + 分组 */
export interface ZexKeyDef {
    code: number;
    name: string;
    group: string;
}

const GROUP_ARROW = "arrow";
const GROUP_CTRL = "ctrl";
const GROUP_DIGIT = "digit";
const GROUP_ALPHA = "alpha";
const GROUP_SIGN = "sign";
const GROUP_OTHER = "other";

/** 方向键的码值跟屏幕键盘一致：左 36、右 38，上下补在 37 / 39 */
function buildKeyDefs(): ZexKeyDef[] {
    const defs: ZexKeyDef[] = [];

    defs.push({ code: 36, name: "left", group: GROUP_ARROW });
    defs.push({ code: 37, name: "up", group: GROUP_ARROW });
    defs.push({ code: 38, name: "right", group: GROUP_ARROW });
    defs.push({ code: 39, name: "down", group: GROUP_ARROW });

    defs.push({ code: 8, name: "backspace", group: GROUP_CTRL });
    defs.push({ code: 9, name: "tab", group: GROUP_CTRL });
    defs.push({ code: 13, name: "enter", group: GROUP_CTRL });
    defs.push({ code: 27, name: "escape", group: GROUP_CTRL });
    defs.push({ code: 32, name: "space", group: GROUP_CTRL });
    defs.push({ code: 127, name: "delete", group: GROUP_CTRL });

    for (let c = 48; c <= 57; c++) {
        defs.push({ code: c, name: String.fromCharCode(c), group: GROUP_DIGIT });
    }
    for (let c = 65; c <= 90; c++) {
        defs.push({ code: c, name: String.fromCharCode(c), group: GROUP_ALPHA });
    }
    for (let c = 97; c <= 122; c++) {
        defs.push({ code: c, name: String.fromCharCode(c), group: GROUP_ALPHA });
    }
    for (let c = 33; c <= 126; c++) {
        const ch = String.fromCharCode(c);
        if (/[0-9A-Za-z]/.test(ch)) continue;
        defs.push({ code: c, name: ch, group: GROUP_SIGN });
    }

    return defs;
}

const KEY_DEFS = buildKeyDefs();

/** 码值 → 显示名；表里没有就按字符显示，再不行给个 #码 */
export function zexKeyName(code: number): string {
    const def = KEY_DEFS.find(d => d.code === code);
    if (def) return def.name;
    if (code >= 0x20 && code < 0x7f) return String.fromCharCode(code);
    return "#" + code;
}

/** 码值 → 显示文本：「显示名=码值」，码值一直摆在明面上 */
export function zexKeyLabel(code: number): string {
    return `${zexKeyName(code)}=${code}`;
}

/** 分组名的本地化文本 */
export function zexKeyGroupLabel(group: string): string {
    switch (group) {
        case GROUP_ARROW:
            return _("zex.keyList.group.arrow", "Arrow");
        case GROUP_CTRL:
            return _("zex.keyList.group.ctrl", "Control");
        case GROUP_DIGIT:
            return _("zex.keyList.group.digit", "Digit");
        case GROUP_ALPHA:
            return _("zex.keyList.group.alpha", "Letter");
        case GROUP_SIGN:
            return _("zex.keyList.group.sign", "Symbol");
        default:
            return _("zex.keyList.group.other", "Other");
    }
}

/** 下拉框的条目：标签是「分组 / 显示名=码值」，属性面板按分隔符分组显示 */
export function getKeyEnumItems(): EnumItem[] {
    return KEY_DEFS.map(d => ({
        id: String(d.code),
        label: `${zexKeyGroupLabel(d.group)} / ${d.name}=${d.code}`
    }));
}

/** 表里没有的码值补一条，免得老工程打开时对不上 */
export function getKeyEnumItemsWith(code: number): EnumItem[] {
    const items = getKeyEnumItems();
    if (!isNaN(code) && !items.some(i => i.id === String(code))) {
        items.push({
            id: String(code),
            label: `${zexKeyGroupLabel(GROUP_OTHER)} / ${code}`
        });
    }
    return items;
}
