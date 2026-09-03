/**
 * Internationalization (i18n) module for ZZX Studio
 */

import { getLocale } from "./i10n";
import * as path from "path";
import * as fs from "fs";

let translations: Record<string, string> = {};
let currentLocale: string = "en";
let translationsLoaded: boolean = false;

let syncTranslations: Record<string, string> = {};
let syncTranslationsLoaded: boolean = false;

export function getCurrentLocale(): string {
    return currentLocale;
}

export function areTranslationsLoaded(): boolean {
    return translationsLoaded;
}

export function _(key: string, fallback?: string): string {
    if (!translationsLoaded) {
        return fallback !== undefined ? fallback : key;
    }
    const result = translations[key] ?? fallback ?? key;
    if (key.startsWith("ui.") || key.startsWith("lvgl.")) {
        if (result === fallback) {
            console.error(`[i18n] MISSING TRANSLATION: key="${key}", fallback="${fallback}", translationsLoaded=${translationsLoaded}, hasKey=${key in translations}`);
        }
    }
    return result;
}

export function _s(key: string, fallback?: string): string {
    if (!syncTranslationsLoaded) {
        return fallback !== undefined ? fallback : key;
    }
    return syncTranslations[key] ?? fallback ?? key;
}

export function __(key: string, ...args: string[]): string {
    let result = _(key);
    return result.replace(/\{(\d+)\}/g, (_, index) => args[parseInt(index)] ?? `{${index}}`);
}

function getLocaleDir(): string {
    const pathModule = require("path");
    let baseDir = __dirname;
    if (!baseDir || !baseDir.includes("eez-studio")) {
        baseDir = pathModule.join(process.cwd(), "build", "eez-studio-shared");
    }
    return pathModule.join(baseDir, "locale");
}

function loadTranslationsFromFile(locale: string): Record<string, string> | null {
    const localeDir = getLocaleDir();
    const localePath = path.join(localeDir, `${locale}.json`);

    try {
        if (fs.existsSync(localePath)) {
            const content = fs.readFileSync(localePath, "utf-8");
            const data = JSON.parse(content);
            return data;
        }
    } catch (error: any) {
        console.error(`[i18n] Error loading ${localePath}:`, error);
    }
    return null;
}

function normalizeLocale(locale: string): string {
    if (!locale) return "en";
    if (locale.startsWith("en")) return "en";
    if (locale.startsWith("zh-CN") || locale.startsWith("zh-Hans")) return "zh-CN";
    if (locale.startsWith("zh")) return "zh-CN";
    return locale;
}

// AUTO-INIT: Load translations immediately when module is imported
function initializeTranslations() {
    const locale = getLocale();
    const normalizedLocale = normalizeLocale(locale);
    currentLocale = normalizedLocale;

    const localesToTry = [normalizedLocale, "en"];

    for (const loc of localesToTry) {
        const data = loadTranslationsFromFile(loc);
        if (data && typeof data === "object" && Object.keys(data).length > 0) {
            // Load for both renderer (_) and main process (_s)
            translations = data;
            translationsLoaded = true;
            syncTranslations = data;
            syncTranslationsLoaded = true;
            console.log(`[i18n] Loaded ${Object.keys(data).length} translations for "${loc}"`);
            break;
        }
    }

    if (!translationsLoaded) {
        console.error(`[i18n] Failed to load any translations`);
        translations = {};
        translationsLoaded = true;
        syncTranslations = {};
        syncTranslationsLoaded = true;
    }
}

export async function loadTranslations(locale: string): Promise<void> {
    // Kept for API compatibility
}

export function loadSyncTranslations(locale: string): void {
    // Kept for API compatibility - actual loading is done in initializeTranslations()
}

export async function loadCurrentTranslations(): Promise<void> {
    initializeTranslations();
}

export function getAllTranslations(): Record<string, string> {
    return { ...translations };
}

export function getSyncTranslations(): Record<string, string> {
    return { ...syncTranslations };
}

// Initialize immediately
initializeTranslations();
