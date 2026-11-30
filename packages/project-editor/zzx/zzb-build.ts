import fs from "fs";
import os from "os";
import path from "path";
import { ChildProcess, spawn } from "child_process";

////////////////////////////////////////////////////////////////////////////////
// ZZX 编译：把工程导出成 .zzx-project，交给 ZZXHMI 打成 .zzb
// ZZX 的产物是 .zzb 二进制（MCU 上的 zzx_unpack_v1 直接读），不生成 LVGL 那套 C 代码
////////////////////////////////////////////////////////////////////////////////

// ZZXHMI 的位置（固定路径）
const ZZXHMI_EXE =
    "F:\\串口屏\\ZZXHMI\\src\\ZZXHMI\\bin\\Release\\net8.0-windows\\ZzxHmi.exe";

export interface ZzxCompileRequest {
    projectJson: string;
    baseName: string;
    destinationFolderPath: string;
    onLog: (text: string) => void;
}

export interface ZzxCompileResult {
    ok: boolean;
    outputPath: string;
    size: number;
    elapsedMs: number;
    error?: string;
}

interface ZzxHmiResult {
    Success: boolean;
    Error: string | null;
    OutputSize: number;
    ElapsedMs: number;
    Log: string[];
}

/**
 * 编译 ZZX 工程，产出 .zzb。
 * 进度和错误交给调用方写进 Output 面板。
 */
export async function compileZzxProject(
    request: ZzxCompileRequest
): Promise<ZzxCompileResult> {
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

    let capturedError: string | undefined;

    try {
        fs.writeFileSync(tempProjectPath, projectJson, "utf8");

        onLog(`ZZX 编译：${baseName}.zzx-project → ${baseName}.zzb`);

        const { exitCode, stderr, lineCount } = await runZzxHmi(
            tempProjectPath,
            outputPath,
            resultFilePath,
            onLog,
            (text) => {
                capturedError = text;
            }
        );

        const result = readResult(resultFilePath);

        // stdout 抓不到东西时才退回用结果 JSON 里的日志，避免和 stdout 重复
        if (result && lineCount === 0) {
            for (const line of result.Log || []) {
                onLog(line);
            }
        }

        if (exitCode !== 0 || (result && !result.Success)) {
            let error =
                capturedError ||
                (result && result.Error) ||
                `ZZXHMI 退出码 ${exitCode}`;
            if (!result && !capturedError && stderr) {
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
 * 起 ZZXHMI 静默编译。
 * stdout 有换行，进度日志走 onLine；stderr 是 ZZXPack 原生输出，没有换行，只留作失败时的兜底信息。
 */
function runZzxHmi(
    inputPath: string,
    outputPath: string,
    resultPath: string,
    onLine: (line: string) => void,
    onError: (text: string) => void
): Promise<{ exitCode: number; stderr: string; lineCount: number }> {
    return new Promise<{ exitCode: number; stderr: string; lineCount: number }>(
        (resolve, reject) => {
            const args = [
                "--silent",
                "--op",
                "compile",
                "--input",
                inputPath,
                "--output",
                outputPath,
                "--result",
                resultPath
            ];

            const child: ChildProcess = spawn(ZZXHMI_EXE, args, {
                windowsHide: true
            });

            let stdoutBuffer = "";
            let stderrText = "";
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

                // 失败进度行由调用方统一报成错误，这里不再当普通日志刷一遍
                const errorText = extractErrorText(line);
                if (errorText !== undefined) {
                    onError(errorText);
                    return;
                }

                lineCount++;
                onLine(line);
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
                    lineCount
                });
            });
        }
    );
}

/**
 * 从 ZZXHMI 的失败进度行里取出错误正文。
 * 行形如 [compile] 编译失败：xxx / [compile] 编译异常：xxx，不是失败行就返回 undefined。
 */
function extractErrorText(line: string): string | undefined {
    const match = /^\[compile\]\s*(?:编译失败|编译异常)[：:]\s*(.*)$/.exec(line);
    return match ? match[1] : undefined;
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
