import { observable, makeObservable } from "mobx";
import { _ } from "eez-studio-shared/i18n";

import {
    ClassInfo,
    EezObject,
    PropertyInfo,
    PropertyType,
    registerClass
} from "project-editor/core/object";

import { createObject } from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";

import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";

////////////////////////////////////////////////////////////////////////////////

/** 语言号：0 是文本字段本身（默认），1-9 是另外几种语言。 */
export const ZEX_TEXT_LANG_ITEMS = [
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9"
];

/** 一个文本字段的一种语言：语言号 + 该语言的文本。 */
export class ZexTextLang extends EezObject {
    lang: string;
    text: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "lang",
                displayName: _("zex.textLang.lang", "Language"),
                type: PropertyType.Enum,
                enumItems: ZEX_TEXT_LANG_ITEMS.map(id => ({ id, label: id })),
                enumDisallowUndefined: true,
                defaultValue: "1"
            },
            {
                name: "text",
                displayName: _("zex.textLang.text", "Text"),
                type: PropertyType.String,
                defaultValue: ""
            }
        ],
        defaultValue: {
            lang: "1",
            text: ""
        },

        // 新增一行时语言号接着已有的往后排，不用每次手动改
        newItem: async (langs: ZexTextLang[]) => {
            const used = langs
                .map(item => parseInt(item.lang, 10))
                .filter(n => !isNaN(n));
            const maxLang = parseInt(
                ZEX_TEXT_LANG_ITEMS[ZEX_TEXT_LANG_ITEMS.length - 1],
                10
            );
            const next = Math.min(Math.max(0, ...used) + 1, maxLang);
            return createObject<ZexTextLang>(
                ProjectEditor.getProject(langs)._store,
                { lang: String(next), text: "" },
                ZexTextLang
            );
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            lang: observable,
            text: observable
        });
    }
}

registerClass("ZexTextLang", ZexTextLang);

////////////////////////////////////////////////////////////////////////////////

/**
 * 给文本字段 <prop> 挂一个多语言列表属性 <prop>Langs。
 * 列表里每一行是「语言号 + 文本」；语言 0 的文本就是字段本身，不用在这里重复写。
 */
export function makeZexTextLangsProperty(prop: string): PropertyInfo {
    return {
        name: `${prop}Langs`,
        displayName: _("zex.textLang.languages", "Languages"),
        type: PropertyType.Array,
        typeClass: ZexTextLang,
        propertyGridGroup: specificGroup,
        partOfNavigation: false,
        enumerable: false,
        defaultValue: []
    };
}
