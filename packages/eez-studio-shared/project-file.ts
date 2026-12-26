export const PROJECT_FILE_EXT = "zex-project";
export const PROJECT_FILE_EXTENSION = ".zex-project";
export const DEFAULT_PROJECTS_FOLDER = "zex";
export const LEGACY_PROJECT_FILE_EXT = "eez-project";
export const LEGACY_PROJECT_FILE_EXTENSION = ".eez-project";
export const DASHBOARD_FILE_EXT = "eez-dashboard";
export const DASHBOARD_FILE_EXTENSION = ".eez-dashboard";

export const PROJECT_OPEN_FILE_FILTER = {
    name: "ZEX Project",
    extensions: [PROJECT_FILE_EXT, LEGACY_PROJECT_FILE_EXT]
};

export const PROJECT_SAVE_FILE_FILTER = {
    name: "ZEX Project",
    extensions: [PROJECT_FILE_EXT]
};

export function isProjectFile(filePath: string) {
    const lower = filePath.toLowerCase();
    return (
        lower.endsWith(PROJECT_FILE_EXTENSION) ||
        lower.endsWith(LEGACY_PROJECT_FILE_EXTENSION)
    );
}

export function isDashboardFile(filePath: string) {
    return filePath.toLowerCase().endsWith(DASHBOARD_FILE_EXTENSION);
}

export function ensureProjectFileExtension(filePath: string) {
    if (isProjectFile(filePath)) {
        return filePath;
    }
    return filePath + PROJECT_FILE_EXTENSION;
}

export function migrateProjectsFolder(location: string | undefined) {
    if (!location) {
        return location;
    }
    return location
        .replace(/eez-projects/g, DEFAULT_PROJECTS_FOLDER)
        .replace(/zex-projects/g, DEFAULT_PROJECTS_FOLDER);
}

export function getProjectFileExtension(filePath: string) {
    const lower = filePath.toLowerCase();
    if (lower.endsWith(PROJECT_FILE_EXTENSION)) {
        return PROJECT_FILE_EXTENSION;
    }
    if (lower.endsWith(LEGACY_PROJECT_FILE_EXTENSION)) {
        return LEGACY_PROJECT_FILE_EXTENSION;
    }
    if (lower.endsWith(DASHBOARD_FILE_EXTENSION)) {
        return DASHBOARD_FILE_EXTENSION;
    }
    return "";
}
