import { app, ipcMain } from "electron";
import { execFileSync } from "child_process";

////////////////////////////////////////////////////////////////////////////////
// ZEX Studio 自己起的 ZEXHMI 进程：记下 PID，退出前按 PID 收掉。
// 手工双击开的窗口不在表里，不会被误杀。
////////////////////////////////////////////////////////////////////////////////

const pids = new Set<number>();
let cleanedUp = false;

ipcMain.on("zex-hmi-process", (_event, pid: number) => {
    if (Number.isInteger(pid) && pid > 0) {
        pids.add(pid);
    }
});

ipcMain.on("zex-hmi-process-exit", (_event, pid: number) => {
    pids.delete(pid);
});

/** 退出前把记着的进程收掉；带上镜像名过滤，PID 被别的程序占了也不误杀 */
function killTrackedProcesses() {
    if (cleanedUp) {
        return;
    }
    cleanedUp = true;

    for (const pid of pids) {
        try {
            execFileSync(
                "taskkill",
                [
                    "/F",
                    "/T",
                    "/FI",
                    `PID eq ${pid}`,
                    "/FI",
                    "IMAGENAME eq ZexHmi.exe"
                ],
                { windowsHide: true, stdio: "ignore" }
            );
        } catch (err) {
            // 进程已经退了就算了
        }
    }

    pids.clear();
}

app.on("before-quit", killTrackedProcesses);
process.on("exit", killTrackedProcesses);
