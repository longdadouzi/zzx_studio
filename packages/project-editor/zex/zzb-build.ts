import fs from "fs";
import os from "os";
import path from "path";
import { ChildProcess, execFileSync, spawn } from "child_process";

import { injectBuiltInFonts } from "project-editor/zex/builtin-fonts";

////////////////////////////////////////////////////////////////////////////////
// ZEX 编译：把工程导出成 .zex-project，交给 ZEXHMI 打成 .zzb
// ZEX 的产物是 .zzb 二进制（MCU 上的 zex_unpack_v1 直接读），不生成 LVGL 那套 C 代码
////////////////////////////////////////////////////////////////////////////////

// ZEXHMI 的位置：开发模式用 Debug 版，打包版用 Release 版
const ZEXHMI_TRIED: string[] = [];
const ZEXHMI_EXE = resolveZexHmiExe();

/** 开发模式（npm start）还是打包出来的正式版 */
function isDevStudio(): boolean {
    if (process.env.NODE_ENV === "development") {
        return true;
    }
    try {
        // 渲染进程里通过 @electron/remote 拿主进程的 app
        const { app } = require("@electron/remote");
        if (app && typeof app.isPackaged === "boolean") {
            return !app.isPackaged;
        }
    } catch (err) {
        // 拿不到就按进程名猜
    }
    // 从源码跑时进程是 electron.exe，打包后是 ZEX Studio.exe
    return path.basename(process.execPath).toLowerCase().startsWith("electron");
}

/**
 * 读 Windows 的用户 / 系统环境变量。
 * 终端开得比设置变量早时，进程环境里没有，但注册表里有。
 */
function readWindowsEnv(name: string): string {
    if (process.platform !== "win32") {
        return "";
    }

    const scopes = [
        "HKCU\\Environment",
        "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment"
    ];

    for (const scope of scopes) {
        try {
            const out = execFileSync("reg", ["query", scope, "/v", name], {
                encoding: "utf8",
                windowsHide: true,
                stdio: ["ignore", "pipe", "ignore"]
            });
            const matched = out.match(/REG_SZ\s+(.+)/);
            if (matched) {
                const value = matched[1].trim();
                if (value) {
                    return value;
                }
            }
        } catch (err) {
            // 没这个变量就当没有
        }
    }

    return "";
}

function resolveZexHmiExe(): string {
    // 开发模式用 Debug 版，打包版用 Release 版
    const envNames = isDevStudio()
        ? ["ZEXHMI_EXE_DEBUG", "ZEXHMI_EXE"]
        : ["ZEXHMI_EXE", "ZEXHMI_EXE_DEBUG"];

    for (const name of envNames) {
        const value = (
            process.env[name] || readWindowsEnv(name) || ""
        ).trim();
        if (!value) {
            ZEXHMI_TRIED.push(`${name}（未设置）`);
            continue;
        }
        if (fs.existsSync(value)) {
            return value;
        }
        // 环境变量指着的老路径没有文件，继续往下找
        ZEXHMI_TRIED.push(`${name}=${value}`);
    }

    // 装在同一目录下的 ZEXHMI（发布包布局）
    const beside = path.join(path.dirname(process.execPath), "ZexHmi.exe");
    if (fs.existsSync(beside)) {
        return beside;
    }
    ZEXHMI_TRIED.push(beside);

    // 合并安装包布局：<根>\Studio\ZEX Studio.exe 与 <根>\HMI\ZexHmi.exe
    const sibling = path.join(
        path.dirname(process.execPath),
        "..",
        "HMI",
        "ZexHmi.exe"
    );
    if (fs.existsSync(sibling)) {
        return path.resolve(sibling);
    }
    ZEXHMI_TRIED.push(sibling);

    // 找不到就交回空串，调用方会提示「找不到 ZEXHMI」。
    // 开发机上把环境变量 ZEXHMI_EXE_DEBUG 指到本机的 ZexHmi.exe 即可。
    return "";
}

/** 找不到 ZEXHMI 时的提示：把试过的路径都列出来 */
function missingZexHmiMessage(): string {
    if (ZEXHMI_TRIED.length > 0) {
        return `找不到 ZEXHMI，试过：${ZEXHMI_TRIED.join("、")}`;
    }
    const name = isDevStudio() ? "ZEXHMI_EXE_DEBUG" : "ZEXHMI_EXE";
    return `找不到 ZEXHMI：请把环境变量 ${name} 指到 ZexHmi.exe`;
}

/** 记下 Studio 自己起的 ZEXHMI 进程，Studio 退出时按 PID 收掉 */
function trackZexHmiProcess(child: ChildProcess) {
    try {
        const { ipcRenderer } = require("electron");
        if (!child.pid) {
            return;
        }
        const pid = child.pid;
        ipcRenderer.send("zex-hmi-process", pid);
        child.on("exit", () => ipcRenderer.send("zex-hmi-process-exit", pid));
    } catch (err) {
        // 没有 IPC 的环境不记，不影响启动
    }
}

export interface ZexRequest {
    projectJson: string;
    baseName: string;
    destinationFolderPath: string;
    onLog: (text: string) => void;
    serial?: ZexSerialOptions;
    /** 渲染后端：v1 = ZEX，v3 = LVGL */
    renderBackend?: "v1" | "v3";
}

/** 串口配置：工具栏上那三个下拉框 */
export interface ZexSerialOptions {
    /** 空串口 = 自动搜索所有口 */
    port: string;
    /** 与设备通信的波特率 */
    baud: number;
    /** 下载时设备切到的波特率，0 = 由设备决定 */
    upgradeBaud: number;
}

export interface ZexResult {
    ok: boolean;
    outputPath: string;
    size: number;
    elapsedMs: number;
    error?: string;
    /** 设备校验状态：passed / failed / unavailable / skipped */
    verifyState?: string | null;
    verifyDetail?: string | null;
}

/** 串口下拉框的候选项 */
export interface ZexPortInfo {
    name: string;
    kind: string;
    description: string;
}

/** 操作员账号：ZEXHMI 本机存的登录票据对应的账号 */
export interface ZexOperatorInfo {
    account: string;
    username: string;
    signedIn: boolean;
}

/** 问 ZEXHMI 当前是哪个操作员账号 */
export function queryZexOperator(): Promise<ZexOperatorInfo> {
    return new Promise(resolve => {
        if (!fs.existsSync(ZEXHMI_EXE)) {
            resolve({ account: "", username: "", signedIn: false });
            return;
        }
        const child = spawn(ZEXHMI_EXE, ["--op", "whoami"], {
            windowsHide: true
        });
        trackZexHmiProcess(child);
        let out = "";
        child.stdout?.on("data", d => (out += String(d)));
        child.on("error", () =>
            resolve({ account: "", username: "", signedIn: false })
        );
        child.on("close", () => {
            try {
                const info = JSON.parse(out.trim() || "{}");
                resolve({
                    account: String(info.account || ""),
                    username: String(info.username || ""),
                    signedIn: !!info.signedIn
                });
            } catch (err) {
                resolve({ account: "", username: "", signedIn: false });
            }
        });
    });
}

/**
 * 下载前确保有操作员登录：没有就起一个登录框让用户登。
 * 票据存在 ZEXHMI 本机，服务器才知道这条异常是哪个账号触发的。
 */
export async function ensureZexOperator(
    onLog: (text: string) => void
): Promise<{ ok: boolean; account: string; error?: string }> {
    if (!fs.existsSync(ZEXHMI_EXE)) {
        return { ok: false, account: "", error: missingZexHmiMessage() };
    }

    const current = await queryZexOperator();
    if (current.signedIn) {
        return { ok: true, account: current.username || current.account };
    }

    onLog("没有操作员登录，先登录 SNM 账号...");
    const code = await new Promise<number>(resolve => {
        const child = spawn(ZEXHMI_EXE, ["--op", "login"], {
            windowsHide: false
        });
        trackZexHmiProcess(child);
        child.on("error", () => resolve(-1));
        child.on("close", c => resolve(c ?? -1));
    });
    if (code != 0) {
        return { ok: false, account: "", error: "登录没完成" };
    }

    const after = await queryZexOperator();
    if (!after.signedIn) {
        return { ok: false, account: "", error: "登录没成功" };
    }
    return { ok: true, account: after.username || after.account };
}

////////////////////////////////////////////////////////////////////////////////
// 正在跑的任务：用来取消
////////////////////////////////////////////////////////////////////////////////

interface ZexRunningTask {
    child: ChildProcess;
    cancelFilePath: string;
    exitFilePath: string;
    cancelled: boolean;
}

let runningTask: ZexRunningTask | undefined;

// 跑完但还驻留的 ZEXHMI，等 Studio 关掉它们
const residentTasks: ZexRunningTask[] = [];

export function isZexTaskRunning() {
    return !!runningTask;
}

/**
 * 取消正在跑的下载：先放取消文件让 ZEXHMI 自己收尾，
 * 它不听就强杀进程。退出文件一起放，跑完的驻留进程也会跟着走。
 */
export function cancelZexTask(): boolean {
    const task = runningTask;
    if (!task) {
        return false;
    }

    task.cancelled = true;

    try {
        fs.writeFileSync(task.cancelFilePath, "cancel", "utf8");
        fs.writeFileSync(task.exitFilePath, "exit", "utf8");
    } catch (err) {
        // 文件写不进去就只剩强杀一条路
    }

    setTimeout(() => {
        if (runningTask === task && !task.child.killed) {
            try {
                task.child.kill();
            } catch (err) {
                // 杀不掉就算了
            }
        }
    }, 5000);

    return true;
}

/** 关掉所有还在跑的、还驻留的 ZEXHMI。切工程和退 Studio 时调。 */
export function closeZexTasks(): void {
    cancelZexTask();

    for (const task of residentTasks.slice()) {
        try {
            fs.writeFileSync(task.exitFilePath, "exit", "utf8");
        } catch (err) {
            // 文件写不进去就只剩强杀
        }
        setTimeout(() => {
            if (!task.child.killed) {
                try {
                    task.child.kill();
                } catch (err) {
                    // 杀不掉就算了
                }
            }
        }, 3000);
    }
    residentTasks.length = 0;
}

// Studio 关掉时把还驻留的 ZEXHMI 收掉，别留一堆进程
if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", () => {
        closeZexTasks();
    });
}

/** 列串口，给 COM 口下拉框用 */
export function listZexPorts(): Promise<ZexPortInfo[]> {
    return new Promise<ZexPortInfo[]>(resolve => {
        if (!fs.existsSync(ZEXHMI_EXE)) {
            resolve([]);
            return;
        }

        const child = spawn(ZEXHMI_EXE, ["--list-ports"], { windowsHide: true });
        trackZexHmiProcess(child);

        let stdout = "";
        child.stdout?.on("data", (chunk: Buffer) => {
            stdout += chunk.toString("utf8");
        });
        child.on("error", () => resolve([]));
        child.on("close", () => {
            const line = stdout
                .split("\n")
                .map(l => l.trim())
                .filter(l => l.startsWith("["))
                .pop();
            if (!line) {
                resolve([]);
                return;
            }
            try {
                const parsed = JSON.parse(line);
                resolve(
                    Array.isArray(parsed)
                        ? parsed.map((p: any) => ({
                              name: String(p.name ?? ""),
                              kind: String(p.kind ?? ""),
                              description: String(p.description ?? "")
                          }))
                        : []
                );
            } catch (err) {
                resolve([]);
            }
        });
    });
}

interface ZexHmiResult {
    Success: boolean;
    Error: string | null;
    OutputSize: number;
    ElapsedMs: number;
    DeviceVerified: boolean;
    VerifyState: string | null;
    VerifyDetail: string | null;
    AbnormalMarked: boolean;
    Log: string[];
}

/** 编译 ZEX 工程，产出 .zzb */
export async function compileZexProject(
    request: ZexRequest
): Promise<ZexResult> {
    return runZexTask("compile", request);
}

/** 编译并通过串口把 .zzb 烧进板子 */
export async function downloadZexProject(
    request: ZexRequest
): Promise<ZexResult> {
    return runZexTask("download", request);
}

////////////////////////////////////////////////////////////////////////////////
// ZEXHMI 进程：重复点调试时不叠窗口
////////////////////////////////////////////////////////////////////////////////

/** 系统里跑着的一个 ZexHmi.exe */
interface ZexHmiProcess {
    pid: number;
    commandLine: string;
}

/** 列系统里正在跑的 ZexHmi.exe，查不到返回 null */
function listZexHmiProcesses(): Promise<ZexHmiProcess[] | null> {
    return new Promise(resolve => {
        const script = `Get-CimInstance Win32_Process -Filter "Name='ZexHmi.exe'" | ForEach-Object { $_.ProcessId.ToString() + '|' + $_.CommandLine }`;
        const child = spawn(
            "powershell.exe",
            ["-NoProfile", "-NonInteractive", "-Command", script],
            { windowsHide: true }
        );
        let out = "";
        child.stdout?.on("data", d => (out += String(d)));
        child.on("error", () => resolve(null));
        child.on("close", code =>
            resolve(code === 0 ? parseZexHmiProcesses(out) : null)
        );
    });
}

/** 解析进程列表输出，一行一个 pid|命令行 */
function parseZexHmiProcesses(stdout: string): ZexHmiProcess[] {
    const list: ZexHmiProcess[] = [];
    for (const raw of stdout.split(/\r?\n/)) {
        const line = raw.trim();
        const sep = line.indexOf("|");
        if (sep <= 0) {
            continue;
        }
        const pid = parseInt(line.slice(0, sep), 10);
        if (Number.isFinite(pid) && pid > 0) {
            list.push({ pid, commandLine: line.slice(sep + 1).trim() });
        }
    }
    return list;
}

/** 命令行带 --op debug 的，是 Studio 起的调试窗口 */
function isDebugWindow(p: ZexHmiProcess): boolean {
    return /--op[=\s]+(debug|run)\b/i.test(p.commandLine);
}

/** 命令行没有 --op 的，是手工双击起的窗口 */
function isManualWindow(p: ZexHmiProcess): boolean {
    return !/--op[=\s]/i.test(p.commandLine);
}

/** 结束进程 */
function killProcess(pid: number): Promise<void> {
    return new Promise(resolve => {
        const child = spawn("taskkill", ["/PID", String(pid), "/T", "/F"], {
            windowsHide: true
        });
        child.on("error", () => resolve());
        child.on("close", () => resolve());
    });
}

/**
 * 重复点调试时旧窗口还在，新的会叠上来。
 * Studio 起的调试窗口直接收掉；手工开的不动，只提示。
 */
async function closeRunningDebugWindows(
    onLog: (text: string) => void
): Promise<void> {
    const all = await listZexHmiProcesses();
    if (!all) {
        onLog("查不到已有的 ZEXHMI 进程，直接起新的");
        return;
    }

    for (const p of all) {
        if (!isDebugWindow(p)) {
            continue;
        }
        await killProcess(p.pid);
        onLog(`关掉旧的 ZEXHMI 调试窗口（PID ${p.pid}）`);
    }

    const others = all.filter(p => isManualWindow(p));
    if (others.length > 0) {
        onLog(
            `还有手工开的 ZEXHMI 窗口（PID ${others
                .map(p => p.pid)
                .join(", ")}），没动它`
        );
    }
}

// 调试窗口同时只留一个，重复点排队执行
let debugChain: Promise<unknown> = Promise.resolve();

/** 编译后起 ZEXHMI 窗口，用 MCU 同款 unpack 运行时渲染预览 */
export async function debugZexProject(
    request: ZexRequest
): Promise<ZexResult> {
    const run = debugChain.then(
        () => startDebugWindow(request),
        () => startDebugWindow(request)
    );
    debugChain = run.catch(() => undefined);
    return run;
}

async function startDebugWindow(request: ZexRequest): Promise<ZexResult> {
    const compiled = await runZexTask("compile", request);
    if (!compiled.ok) {
        return compiled;
    }

    // 旧的调试窗口先收掉，不然新的会叠上来
    await closeRunningDebugWindows(request.onLog);

    request.onLog(`启动 ZEXHMI 调试窗口：${compiled.outputPath}`);

    try {
        await startZexHmiWindow([
            "--op",
            "debug",
            "--input",
            compiled.outputPath,
            ...circularArgs(request.projectJson),
            ...renderBackendArgs(request.renderBackend),
            ...serialArgs(request.serial)
        ]);
    } catch (err) {
        return {
            ok: false,
            outputPath: compiled.outputPath,
            size: compiled.size,
            elapsedMs: compiled.elapsedMs,
            error: `调试窗口启动失败：${err?.toString() || err}`
        };
    }

    return compiled;
}

/**
 * 跑一次 ZEXHMI 静默任务。
 * stdout 是过程日志，末尾的结果 JSON 落在 --result 文件里。
 */
async function runZexTask(
    operation: "compile" | "download",
    request: ZexRequest
): Promise<ZexResult> {
    const { projectJson, baseName, destinationFolderPath, onLog } = request;

    const outputPath = path.join(destinationFolderPath, baseName + ".zzb");

    if (!fs.existsSync(ZEXHMI_EXE)) {
        return {
            ok: false,
            outputPath,
            size: 0,
            elapsedMs: 0,
            error: missingZexHmiMessage()
        };
    }

    if (!fs.existsSync(destinationFolderPath)) {
        fs.mkdirSync(destinationFolderPath, { recursive: true });
    }

    // 导出当前内存里的工程状态到临时目录，不污染用户工程目录
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zex-build-"));
    const tempProjectPath = path.join(tempDir, baseName + ".zex-project");
    const resultFilePath = path.join(tempDir, "result.json");
    const cancelFilePath = path.join(tempDir, "cancel");
    const exitFilePath = path.join(tempDir, "exit");

    let tempDirKept = false;
    const removeTempDir = () => {
        try {
            fs.rmSync(tempDir, { recursive: true, force: true });
        } catch (err) {
            // 临时目录删不掉就算了
        }
    };

    try {
        fs.writeFileSync(tempProjectPath, injectBuiltInFonts(projectJson), "utf8");

        onLog(
            `ZEX ${operation == "download" ? "下载" : "编译"}：${baseName}.zex-project → ${baseName}.zzb`
        );

        let myTask: ZexRunningTask | undefined;
        let resolveStageDone: ((result?: ZexHmiResult) => void) | undefined;

        const closed = runZexHmi(
            operation,
            tempProjectPath,
            outputPath,
            resultFilePath,
            onLog,
            [
                ...renderBackendArgs(request.renderBackend),
                ...(operation == "download"
                    ? [
                          ...serialArgs(request.serial),
                          "--cancel-file",
                          cancelFilePath,
                          "--exit-file",
                          exitFilePath,
                          "--keep-alive"
                      ]
                    : [])
            ],
            child => {
                myTask = { child, cancelFilePath, exitFilePath, cancelled: false };
                runningTask = myTask;
            },
            (stage, result) => {
                if (stage == "download") {
                    onLog("[download] 数据已发完，设备正在复位，后台继续确认");
                    resolveStageDone?.(result);
                }
            },
            () => {
                // 任务收尾了（成功或失败），放退出文件让 ZEXHMI 自己走，别在后台挂着
                if (operation != "download") {
                    return;
                }
                try {
                    fs.writeFileSync(exitFilePath, "exit", "utf8");
                } catch (err) {
                    // 写不进去就靠 ZEXHMI 自己的常驻超时兜底
                }
            }
        );

        const stageDone = new Promise<ZexHmiResult | undefined>(resolve => {
            resolveStageDone = resolve;
        });

        // 数据发完就能放开按钮，不用等 ZEXHMI 收尾退出
        const outcome = await Promise.race([
            closed.then(() => ({ kind: "closed" as const })),
            stageDone.then(result => ({ kind: "stage" as const, result }))
        ]);

        if (runningTask === myTask) {
            runningTask = undefined;
        }

        if (outcome.kind == "stage") {
            // ZEXHMI 还在后台确认设备复位，进程退了再清临时目录
            tempDirKept = true;
            if (myTask) {
                residentTasks.push(myTask);
            }
            closed.then(() => {
                if (myTask) {
                    const i = residentTasks.indexOf(myTask);
                    if (i >= 0) {
                        residentTasks.splice(i, 1);
                    }
                }
                removeTempDir();
            });

            return {
                ok: true,
                outputPath,
                size: outcome.result?.OutputSize ?? 0,
                elapsedMs: outcome.result?.ElapsedMs ?? 0,
                verifyState: outcome.result?.VerifyState ?? null,
                verifyDetail: outcome.result?.VerifyDetail ?? null
            };
        }

        const { exitCode, stderr, lastLine, lineCount } = await closed;

        const result = readResult(resultFilePath);
        const failed = exitCode !== 0 || (result && !result.Success);

        // 失败时最后一行是失败结论，改由错误提示统一呈现，不重复刷一遍
        if (lastLine && !failed) {
            onLog(lastLine);
        }

        // stdout 抓不到东西时才退回用结果 JSON 里的日志，避免和 stdout 重复
        if (result && lineCount === 0) {
            for (const line of result.Log || []) {
                onLog(line);
            }
        }

        if (failed) {
            let error =
                (result && result.Error) ||
                (lastLine ? stripStage(lastLine) : "") ||
                `ZEXHMI 退出码 ${exitCode}`;
            if (!result && !lastLine && stderr) {
                error += "\n" + stderr.trim().slice(-1000);
            }
            return {
                ok: false,
                outputPath,
                size: result ? result.OutputSize : 0,
                elapsedMs: result ? result.ElapsedMs : 0,
                error
            };
        }

        return {
            ok: true,
            outputPath,
            size: result ? result.OutputSize : 0,
            elapsedMs: result ? result.ElapsedMs : 0,
            verifyState: result ? result.VerifyState : null,
            verifyDetail: result ? result.VerifyDetail : null
        };
    } catch (err) {
        return {
            ok: false,
            outputPath,
            size: 0,
            elapsedMs: 0,
            error: `编译异常：${err?.toString() || err}`
        };
    } finally {
        if (!tempDirKept) {
            removeTempDir();
        }
    }
}

/**
 * 起 ZEXHMI 静默跑一次。
 * stdout 一行一个 JSON 事件（log / step / stage_done / done），逐行转发给调用方。
 * 老版本 ZEXHMI 只有纯文本行，按老办法处理。
 */
function runZexHmi(
    operation: "compile" | "download",
    inputPath: string,
    outputPath: string,
    resultPath: string,
    onLine: (line: string) => void,
    extraArgs: string[] = [],
    onSpawn?: (child: ChildProcess) => void,
    onStageDone?: (stage: string, result?: ZexHmiResult) => void,
    onDone?: (result: ZexHmiResult) => void
): Promise<{
    exitCode: number;
    stderr: string;
    lastLine: string | undefined;
    lineCount: number;
}> {
    return new Promise<{
        exitCode: number;
        stderr: string;
        lastLine: string | undefined;
        lineCount: number;
    }>((resolve, reject) => {
        const args = [
            "--silent",
            "--op",
            operation,
            "--input",
            inputPath,
            "--output",
            outputPath,
            "--result",
            resultPath,
            ...extraArgs
        ];

        const child: ChildProcess = spawn(ZEXHMI_EXE, args, {
            windowsHide: true
        });
        trackZexHmiProcess(child);

        onSpawn?.(child);

        let stdoutBuffer = "";
        let stderrText = "";
        let lastLine: string | undefined;
        let lineCount = 0;
        let inResultJson = false;

        const handleEvent = (ev: any) => {
            switch (ev.t) {
                case "log":
                    if (ev.text) {
                        onLine(String(ev.text));
                    }
                    break;
                case "step":
                    onLine(`[${ev.stage ?? ""}] ${ev.text ?? ""}`);
                    break;
                case "stage_done":
                    onStageDone?.(String(ev.stage ?? ""), ev.result);
                    break;
                case "done":
                    if (ev.result) {
                        onDone?.(ev.result as ZexHmiResult);
                    }
                    break;
            }
        };

        const handleLine = (line: string) => {
            if (line.startsWith("{")) {
                try {
                    const ev = JSON.parse(line);
                    if (ev && typeof ev.t === "string") {
                        handleEvent(ev);
                        return;
                    }
                } catch (err) {
                    // 不是事件 JSON，按老协议处理
                }
                // 老协议的结果 JSON 整块，不往面板刷
                inResultJson = !line.endsWith("}");
                return;
            }

            if (inResultJson) {
                if (line === "}") {
                    inResultJson = false;
                }
                return;
            }

            if (lastLine !== undefined) {
                lineCount++;
                onLine(lastLine);
            }
            lastLine = line;
        };

        child.stdout?.on("data", (chunk: Buffer) => {
            stdoutBuffer += chunk.toString("utf8");
            let index;
            while ((index = stdoutBuffer.indexOf("\n")) >= 0) {
                const line = stdoutBuffer.substring(0, index).trim();
                stdoutBuffer = stdoutBuffer.substring(index + 1);
                if (line) {
                    handleLine(line);
                }
            }
        });

        child.stderr?.on("data", (chunk: Buffer) => {
            stderrText += chunk.toString("utf8");
        });

        child.on("error", (err) => {
            reject(err);
        });

        child.on("close", (code) => {
            const line = stdoutBuffer.trim();
            if (line) {
                handleLine(line);
            }
            resolve({
                exitCode: code == null ? -1 : code,
                stderr: stderrText,
                lastLine,
                lineCount
            });
        });
    });
}

/** 起 ZEXHMI 的界面窗口（渲染预览），等进程创建成功就算启动完成 */
function startZexHmiWindow(args: string[]): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        // detached：窗口不继承控制台，Studio 退出也不会把窗口带下去
        const child = spawn(ZEXHMI_EXE, args, {
            windowsHide: false,
            detached: true,
            stdio: "ignore"
        });
        trackZexHmiProcess(child);
        child.on("error", reject);
        child.on("spawn", () => {
            child.unref();
            resolve();
        });
    });
}

/** 圆屏标志：.zzb 文件头里没有，靠启动参数告诉 ZEXHMI */
function circularArgs(projectJson: string): string[] {
    try {
        const project = JSON.parse(projectJson);
        return project?.settings?.general?.circularDisplay ? ["--circular"] : [];
    } catch (err) {
        return [];
    }
}

/** 渲染后端标志：v1 = ZEX，v3 = LVGL */
function renderBackendArgs(renderBackend?: "v1" | "v3"): string[] {
    return renderBackend == "v3" ? ["--render-backend", "v3"] : [];
}

/**
 * 串口相关命令行参数。
 * 探测档位 = 通信波特率 + 9600 + 115200 + 下载波特率，
 * 下载波特率选了具体值就多探一档，设备停在那档也能找到。
 */
function serialArgs(serial?: ZexSerialOptions): string[] {
    if (!serial) {
        return [];
    }

    const args: string[] = [];

    if (serial.port) {
        args.push("--port", serial.port);
    }

    args.push("--baud", String(serial.baud));
    args.push("--upgrade-baud", String(serial.upgradeBaud));

    const bauds = [serial.baud, 9600, 115200];
    if (serial.upgradeBaud > 0) {
        bauds.push(serial.upgradeBaud);
    }
    const unique = bauds.filter((b, i) => bauds.indexOf(b) === i);
    args.push("--bauds", unique.join(","));

    return args;
}

/** 去掉进度行的 [stage] 前缀，只留正文 */
function stripStage(line: string): string {
    return line.replace(/^\[[^\]]+\]\s*/, "");
}

/** 读 ZEXHMI 写的结果 JSON；读不到就返回 undefined */
function readResult(resultPath: string): ZexHmiResult | undefined {
    try {
        if (!fs.existsSync(resultPath)) {
            return undefined;
        }
        return JSON.parse(fs.readFileSync(resultPath, "utf8"));
    } catch (err) {
        return undefined;
    }
}
