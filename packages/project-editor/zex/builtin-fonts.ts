import fs from "fs";
import path from "path";

import { isDev } from "eez-studio-shared/util-electron";
import { sourceRootDir } from "eez-studio-shared/util";

////////////////////////////////////////////////////////////////////////////////
// 内置字体：MONTSERRAT_xx 是 LVGL 编译期内置字库的名字，
// ZEX 打包走的是 .zzb 资源表，必须有真的字体数据才能取模。
//
// 所以这里把 Montserrat 字体文件随安装包分发，
// 打包时按工程实际用到的字符取模，写进 fonts[] 资源里。

/** 内置字体的字体文件（Montserrat，SIL OFL 1.1，可自由分发） */
const BUILT_IN_FONT_FILE = "Montserrat-Medium.otf";

/** 内置字体目录名（安装包里是 resources/fonts） */
const BUILT_IN_FONT_DIR = "fonts";

/** 内置字体名 → 字号：MONTSERRAT_14 → 14 */
function builtInFontSize(name: string): number | undefined {
    const m = /^MONTSERRAT_(\d+)$/.exec(name);
    if (!m) {
        return undefined;
    }
    const size = parseInt(m[1], 10);
    return size > 0 ? size : undefined;
}

/** 内置字体目录的绝对路径 */
export function builtInFontDir(): string {
    return isDev
        ? path.resolve(`${sourceRootDir()}/../resources/${BUILT_IN_FONT_DIR}`)
        : process.resourcesPath! + "/" + BUILT_IN_FONT_DIR;
}

/** 内置字体文件是否存在（装好的包里应该有；开发时看 resources/fonts） */
export function hasBuiltInFontFile(): boolean {
    try {
        return fs.existsSync(
            path.join(builtInFontDir(), BUILT_IN_FONT_FILE)
        );
    } catch (err) {
        return false;
    }
}

/** 读内置字体文件的字节 */
export function readBuiltInFontFile(): Buffer | undefined {
    try {
        const filePath = path.join(builtInFontDir(), BUILT_IN_FONT_FILE);
        if (!fs.existsSync(filePath)) {
            return undefined;
        }
        return fs.readFileSync(filePath);
    } catch (err) {
        return undefined;
    }
}

////////////////////////////////////////////////////////////////////////////////

/** .zex-project 的 fonts[] 里的一条字体资源 */
export interface BuiltInFontResource {
    name: string;
    embeddedFontFile: string;
    source: { filePath: string; size: number };
    bpp: number;
    lvglRanges: string;
    lvglSymbols: string;
}

/**
 * 为内置字体名生成一条 .zex-project 的字体资源。
 * codepoints 决定取模哪些字：这里按工程里实际用到的字符给。
 */
export function makeBuiltInFontResource(
    name: string,
    codepoints: number[]
): BuiltInFontResource | undefined {
    const size = builtInFontSize(name);
    if (size == undefined) {
        return undefined;
    }

    const bytes = readBuiltInFontFile();
    if (!bytes) {
        return undefined;
    }

    const sorted = Array.from(new Set(codepoints)).sort((a, b) => a - b);

    return {
        name,
        embeddedFontFile: bytes.toString("base64"),
        source: { filePath: BUILT_IN_FONT_FILE, size },
        bpp: 4,
        lvglRanges: "",
        lvglSymbols: sorted.map(c => String.fromCodePoint(c)).join("")
    };
}

////////////////////////////////////////////////////////////////////////////////

let builtInFontFaceReady = false;

/**
 * 把内置字体注册成网页字体。
 * 画布自绘用 ctx.font 画字，浏览器不认识 Montserrat 就画成系统默认字体，
 * 注册之后画布跟设备端的字形才一致。
 */
export function ensureBuiltInFontFace(): void {
    if (builtInFontFaceReady) {
        return;
    }
    builtInFontFaceReady = true;
    if (typeof document == "undefined") {
        return;
    }
    const bytes = readBuiltInFontFile();
    if (!bytes) {
        return;
    }
    try {
        const style = document.createElement("style");
        style.textContent =
            `@font-face { font-family: "Montserrat"; font-weight: 500; font-style: normal; ` +
            `src: url("data:font/otf;base64,${bytes.toString(
                "base64"
            )}") format("opentype"); }`;
        document.head.appendChild(style);
        document.fonts.load("14px Montserrat").catch(() => {});
    } catch (err) {
        // 注册不了就画系统字体
    }
}

////////////////////////////////////////////////////////////////////////////////

/** 默认字体：样式里没设字体时用它 */
export const DEFAULT_BUILT_IN_FONT = "MONTSERRAT_14";

/** 工程里出现过的内置字体名 */
function collectBuiltInFontNames(node: any, out: Set<string>) {
    if (node == null) {
        return;
    }
    if (typeof node === "string") {
        if (/^MONTSERRAT_\d+$/.test(node)) {
            out.add(node);
        }
        return;
    }
    if (Array.isArray(node)) {
        for (const item of node) {
            collectBuiltInFontNames(item, out);
        }
        return;
    }
    if (typeof node === "object") {
        for (const key of Object.keys(node)) {
            collectBuiltInFontNames(node[key], out);
        }
    }
}

/**
 * 编译前把工程里用到的内置字体补进 fonts[]。
 * 打包器按 fonts[] 取模，所以字体数据必须进工程；
 * 字形由打包器按工程实际用到的字符裁剪。
 */
export function injectBuiltInFonts(projectJson: string): string {
    let project: any;
    try {
        project = JSON.parse(projectJson);
    } catch (err) {
        return projectJson;
    }
    if (project == null || typeof project !== "object") {
        return projectJson;
    }

    const names = new Set<string>();
    collectBuiltInFontNames(project, names);
    names.add(DEFAULT_BUILT_IN_FONT);

    const fonts: any[] = Array.isArray(project.fonts) ? project.fonts : [];
    const existing = new Set<string>(
        fonts.map(f => f && f.name).filter(n => typeof n == "string")
    );

    const added: any[] = [];
    let carrierIndex = -1;
    for (const name of Array.from(names).sort()) {
        if (existing.has(name)) {
            continue;
        }
        const res = makeBuiltInFontResource(name, []);
        if (!res) {
            continue;
        }
        const entry: any = {
            name: res.name,
            source: res.source,
            bpp: res.bpp,
            lvglRanges: res.lvglRanges,
            lvglSymbols: res.lvglSymbols
        };
        if (carrierIndex < 0) {
            entry.embeddedFontFile = res.embeddedFontFile;
            carrierIndex = fonts.length;
        } else {
            // 字体字节一样，用索引指过去，别重复塞一遍
            entry.embeddedFontFileIndex = carrierIndex;
        }
        added.push(entry);
    }

    if (added.length == 0) {
        return projectJson;
    }

    project.fonts = fonts.concat(added);
    return JSON.stringify(project);
}
