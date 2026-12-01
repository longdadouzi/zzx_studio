import fs from "fs";
import os from "os";
import path from "path";
import { ChildProcess, spawn } from "child_process";

////////////////////////////////////////////////////////////////////////////////
// ZZX 编译：把工程导出成 .zzx-project，交给 ZZXHMI 打成 .zzb
// ZZX 的产物是 .zzb 二进制（MCU 上的 zx_unpack_v1 直接读），不生成 LVGL 那套 C 代码
////////////////////////////////////////////////////////////////////////////////

// ZZXHMI 的位置（固定路径）
const ZZXHMI_EXE =
    "F:\\串口屏\\ZZXHMI\\src\\ZZXHMI\\bin\\Release\\net8.0-windows\\ZzxHmi.exe";

export interface ZzxRequest {
    projectJson: string;
    baseName: string;
    destinationFolderPath: string;
    onLog: (text: string) => void;
    serial?: ZzxSerialOptions;
}

/** 串口配置：工具栏上那三个下拉框 */
export interface ZzxSerialOptions {
    /** 空串口 = 自动搜索所有口 */
    port: string;
    /** 与设备通信的波特率 */
    baud: number;
    /** 下载时设备切到的波特率，0 = 由设备决定 */
    upgradeBaud: number;
}

export interface ZzxResult {
    ok: boolean;
    outputPath: string;
    size: number;
    elapsedMs: number;
    error?: string;
}

/** 串口下拉框的候选项 */
export interface ZzxPortInfo {
    name: string;
    kind: string;
    description: string;
}

////////////////////////////////////////////////////////////////////////////////
// 正在跑的任务：用来取消
////////////////////////////////////////////////////////////////////////////////

interface ZzxRunningTask {
    child: ChildProcess;
    cancelFilePath: string;
    cancelled: boolean;
}

let runningTask: ZzxRunningTask | undefined;

export function isZzxTaskRunning() {
    return !!runningTask;
}

/**
 * 取消正在跑的下载：先放取消文件让 ZZXHMI 自己收尾，
 * 它不听就强杀进程。
 */
export function cancelZzxTask(): boolean {
    const task = runningTask;
    if (!task) {
        return false;
    }

    task.cancelled = true;

    try {
        fs.writeFileSync(task.cancelFilePath, "cancel", "utf8");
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

/** 列串口，给 COM 口下拉框用 */
export function listZzxPorts(): Promise<ZzxPortInfo[]> {
    return new Promise<ZzxPortInfo[]>(resolve => {
        if (!fs.existsSync(ZZXHMI_EXE)) {
            resolve([]);
            return;
        }

        const child = spawn(ZZXHMI_EXE, ["--list-ports"], { windowsHide: true });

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

interface ZzxHmiResult {
    Success: boolean;
    Error: string | null;
    OutputSize: number;
    ElapsedMs: number;
    Log: string[];
}

/** 编译 ZZX 工程，产出 .zzb */
export async function compileZzxProject(
    request: ZzxRequest
): Promise<ZzxResult> {
    return runZzxTask("compile", request);
}

/** 编译并通过串口把 .zzb 烧进板子 */
export async function downloadZzxProject(
    request: ZzxRequest
): Promise<ZzxResult> {
    return runZzxTask("download", request);
}

/** 编译后起 ZZXHMI 窗口，用 MCU 同款 unpack 运行时渲染预览 */
export async function debugZzxProject(
    request: ZzxRequest
): Promise<ZzxResult> {
    const compiled = await runZzxTask("compile", request);
    if (!compiled.ok) {
        return compiled;
    }

    request.onLog(`启动 ZZXHMI 调试窗口：${compiled.outputPath}`);

    try {
        await startZzxHmiWindow([
            "--op",
            "debug",
            "--input",
            compiled.outputPath,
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
 * 跑一次 ZZXHMI 静默任务。
 * stdout 是过程日志，末尾的结果 JSON 落在 --result 文件里。
 */
async function runZzxTask(
    operation: "compile" | "download",
    request: ZzxRequest
): Promise<ZzxResult> {
    const { projectJson, baseName, destinationFolderPath, onLog } = request;

    const outputPath = path.join(destinationFolderPath, baseName + ".zzb");

    if (!fs.existsSync(ZZXHMI_EXE)) {
        return {
            ok: false,
            outputPath,
            size: 0,
            elapsedMs: 0,
            error: `找不到 ZZXHMI：${ZZXHMI_EXE}`
        };
    }

    if (!fs.existsSync(destinationFolderPath)) {
        fs.mkdirSync(destinationFolderPath, { recursive: true });
    }

    // 导出当前内存里的工程状态到临时目录，不污染用户工程目录
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "zzx-build-"));
    const tempProjectPath = path.join(tempDir, baseName + ".zzx-project");
    const resultFilePath = path.join(tempDir, "result.json");
    const cancelFilePath = path.join(tempDir, "cancel");

    try {
        fs.writeFileSync(tempProjectPath, projectJson, "utf8");

        onLog(
            `ZZX ${operation == "download" ? "下载" : "编译"}：${baseName}.zzx-project → ${baseName}.zzb`
        );

        let myTask: ZzxRunningTask | undefined;

        const { exitCode, stderr, lastLine, lineCount } = await runZzxHmi(
            operation,
            tempProjectPath,
            outputPath,
            resultFilePath,
            onLog,
            operation == "download"
                ? [...serialArgs(request.serial), "--cancel-file", cancelFilePath]
                : [],
            child => {
                myTask = { child, cancelFilePath, cancelled: false };
                runningTask = myTask;
            }
        );

        if (runningTask === myTask) {
            runningTask = undefined;
        }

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
                `ZZXHMI 退出码 ${exitCode}`;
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
            elapsedMs: result ? result.ElapsedMs : 0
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
        try {
            fs.rmSync(tempDir, { recursive: true, force: true });
        } catch (err) {
            // 临时目录删不掉就算了
        }
    }
}

/**
 * 起 ZZXHMI 静默跑一次。
 * stdout 有换行，过程日志走 onLine；stderr 是 ZZXPack 原生输出，没有换行，只留作失败时的兜底信息。
 * 末尾一行先扣住不转发，由调用方决定当成普通日志还是失败结论。
 */
function runZzxHmi(
    operation: "compile" | "download",
    inputPath: string,
    outputPath: string,
    resultPath: string,
    onLine: (line: string) => void,
    extraArgs: string[] = [],
    onSpawn?: (child: ChildProcess) => void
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

        const child: ChildProcess = spawn(ZZXHMI_EXE, args, {
            windowsHide: true
        });

        onSpawn?.(child);

        let stdoutBuffer = "";
        let stderrText = "";
        let lastLine: string | undefined;
        let lineCount = 0;
        let inResultJson = false;

        const handleLine = (line: string) => {
            if (inResultJson) {
                if (line === "}") {
                    inResultJson = false;
                }
                return;
            }

            // 末尾的结果 JSON 已经落到 --result 文件里，不往面板刷
            if (line.startsWith("{")) {
                inResultJson = !line.endsWith("}");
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

/** 起 ZZXHMI 的界面窗口（渲染预览），等进程创建成功就算启动完成 */
function startZzxHmiWindow(args: string[]): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        // detached：窗口不继承控制台，Studio 退出也不会把窗口带下去
        const child = spawn(ZZXHMI_EXE, args, {
            windowsHide: false,
            detached: true,
            stdio: "ignore"
        });
        child.on("error", reject);
        child.on("spawn", () => {
            child.unref();
            resolve();
        });
    });
}

/**
 * 串口相关命令行参数。
 * 探测档位 = 通信波特率 + 9600 + 115200 + 下载波特率，
 * 下载波特率选了具体值就多探一档，设备停在那档也能找到。
 */
function serialArgs(serial?: ZzxSerialOptions): string[] {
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

/** 读 ZZXHMI 写的结果 JSON；读不到就返回 undefined */
function readResult(resultPath: string): ZzxHmiResult | undefined {
    try {
        if (!fs.existsSync(resultPath)) {
            return undefined;
        }
        return JSON.parse(fs.readFileSync(resultPath, "utf8"));
    } catch (err) {
        return undefined;
    }
}
