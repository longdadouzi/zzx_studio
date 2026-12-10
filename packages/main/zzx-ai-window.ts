import { app, BrowserWindow, ipcMain } from "electron";

import { settings } from "main/settings";
import { sourceRootDir } from "eez-studio-shared/util";

////////////////////////////////////////////////////////////////////////////////
// 浮动的 AI 对话窗口：独立窗口，能拖到主窗口之外，一直压在主窗口上面。
// 状态和命令都在主窗口和这个窗口之间转发，改工程始终在主窗口里做。
////////////////////////////////////////////////////////////////////////////////

const AI_WINDOW_URL = "project-editor/zzx/ai/ai-window.html";

let aiWindow: BrowserWindow | undefined;
let ownerWebContents: Electron.WebContents | undefined;

function createAiWindow(owner: BrowserWindow) {
    const bounds = owner.getBounds();

    const win = new BrowserWindow({
        width: 420,
        height: 640,
        minWidth: 320,
        minHeight: 320,
        frame: false,
        show: false,
        resizable: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        parent: owner,
        backgroundColor: settings.isDarkTheme ? "#212529" : "#ffffff",
        webPreferences: {
            nodeIntegration: true,
            webSecurity: false,
            contextIsolation: false,
            backgroundThrottling: false
        }
    });

    require("@electron/remote/main").enable(win.webContents);

    win.setPosition(
        Math.max(0, bounds.x + bounds.width - 440),
        bounds.y + 80
    );

    win.loadURL(`file://${sourceRootDir()}/${AI_WINDOW_URL}`);

    win.once("ready-to-show", () => win.show());

    // 关窗口只是收起，下次点 logo 再打开
    win.on("close", event => {
        console.log("[zzx-ai-window] close, appQuitting=" + appQuitting);
        if (!appQuitting) {
            event.preventDefault();
            win.hide();
        }
    });

    win.on("hide", () => console.log("[zzx-ai-window] hide"));
    win.on("show", () => console.log("[zzx-ai-window] show"));

    win.on("closed", () => {
        console.log("[zzx-ai-window] closed");
        aiWindow = undefined;
    });

    win.webContents.on("render-process-gone", (_event, details) => {
        console.log("[zzx-ai-window] render-process-gone: " + details.reason);
    });

    return win;
}

let appQuitting = false;

app.on("before-quit", () => {
    appQuitting = true;
    if (aiWindow && !aiWindow.isDestroyed()) {
        aiWindow.destroy();
    }
});

ipcMain.on("zzx-ai-window-toggle", event => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    if (!owner) {
        return;
    }

    ownerWebContents = event.sender;

    if (aiWindow && !aiWindow.isDestroyed()) {
        if (aiWindow.isVisible()) {
            aiWindow.hide();
        } else {
            aiWindow.show();
            aiWindow.focus();
        }
        return;
    }

    aiWindow = createAiWindow(owner);
});

ipcMain.on("zzx-ai-window-hide", () => {
    if (aiWindow && !aiWindow.isDestroyed()) {
        aiWindow.hide();
    }
});

// 主窗口推状态过来，转给浮动窗口
ipcMain.on("zzx-ai-view-state", (_event, state) => {
    if (!aiWindow || aiWindow.isDestroyed()) {
        return;
    }
    try {
        aiWindow.webContents.send("zzx-ai-view-state", state);
    } catch (err) {
        console.log("[zzx-ai-window] 状态转发失败：" + err);
    }
});

// 浮动窗口发操作过来，转给主窗口
ipcMain.on("zzx-ai-view-cmd", (_event, command) => {
    if (!ownerWebContents || ownerWebContents.isDestroyed()) {
        return;
    }
    try {
        ownerWebContents.send("zzx-ai-view-cmd", command);
    } catch (err) {
        console.log("[zzx-ai-window] 命令转发失败：" + err);
    }
});

// 浮动窗口起来了，要一份当前状态
ipcMain.on("zzx-ai-view-ready", () => {
    if (ownerWebContents && !ownerWebContents.isDestroyed()) {
        ownerWebContents.send("zzx-ai-view-request-state");
    }
});
