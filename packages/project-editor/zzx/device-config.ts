import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////
// ZZX 设备侧配置：波特率档位 + 指令集档位
// 工程设置里的值最终写进 .zzb，设备上电即用
////////////////////////////////////////////////////////////////////////////////

/** 设备运行波特率候选项 */
export const ZZX_BAUD_OPTIONS = [
    9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600, 1500000
];

/** 指令集档位：Z2/Z1/Z0 是私有档，M0 是标准 Modbus RTU，custom 是工程自定义 */
export type ZzxProtocolId = "Z2" | "Z1" | "Z0" | "M0" | "custom";

export const ZZX_PROTOCOL_IDS: ZzxProtocolId[] = ["Z2", "Z1", "Z0", "M0", "custom"];

export function zzxProtocolLabel(id: string): string {
    switch (id) {
        case "Z2":
            return _("zzx.protocol.Z2", "Z2 (frame header + CRC)");
        case "Z1":
            return _("zzx.protocol.Z1", "Z1 (CRC only)");
        case "Z0":
            return _("zzx.protocol.Z0", "Z0 (no checksum)");
        case "M0":
            return _("zzx.protocol.M0", "Modbus RTU");
        case "custom":
            return _("zzx.protocol.custom", "Custom");
    }
    return id;
}

/** 校验算法：复杂算法只有 CRC，其余是简单聚合，custom 用表达式自己拼 */
export type ZzxChecksumId = "none" | "modbus_crc" | "sum" | "xor" | "custom";

export const ZZX_CHECKSUM_IDS: ZzxChecksumId[] = [
    "none",
    "modbus_crc",
    "sum",
    "xor",
    "custom"
];

export function zzxChecksumLabel(id: string): string {
    switch (id) {
        case "none":
            return _("zzx.checksum.none", "No checksum");
        case "modbus_crc":
            return _("zzx.checksum.modbusCrc", "Modbus CRC-16");
        case "sum":
            return _("zzx.checksum.sum", "Sum of bytes");
        case "xor":
            return _("zzx.checksum.xor", "XOR of bytes");
        case "custom":
            return _("zzx.checksum.custom", "Custom expression");
    }
    return id;
}

/** 帧头固定 2 字节；关掉帧头就不填 */
export const ZZX_FRAME_HEADER_MAX_BYTES = 2;

/** 各档位的帧头 / 校验默认值；工程里用户填的值覆盖它 */
export function zzxFrameDefaults(protocol: string): {
    headerEnabled: boolean;
    header: string;
    checksum: ZzxChecksumId;
} {
    switch (protocol) {
        case "Z1":
            return { headerEnabled: false, header: "", checksum: "modbus_crc" };
        case "Z0":
            return { headerEnabled: false, header: "", checksum: "none" };
        case "M0":
            return { headerEnabled: true, header: "", checksum: "modbus_crc" };
        default:
            return { headerEnabled: true, header: "5A A5", checksum: "modbus_crc" };
    }
}

/** 帧头文本是否合法：空格分隔的 1~2 位十六进制，最多 2 字节 */
export function checkZzxFrameHeader(header: string): string | undefined {
    const bytes = header
        .trim()
        .split(/\s+/)
        .filter(token => token.length > 0);

    if (bytes.length > ZZX_FRAME_HEADER_MAX_BYTES) {
        return `Max. ${ZZX_FRAME_HEADER_MAX_BYTES} bytes`;
    }

    for (const byte of bytes) {
        if (!/^[0-9a-fA-F]{1,2}$/.test(byte)) {
            return `"${byte}" is not a hex byte`;
        }
    }

    return undefined;
}
