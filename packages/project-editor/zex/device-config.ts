import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////
// ZEX 设备侧配置：波特率档位 + 指令集档位
// 工程设置里的值最终写进 .zzb，设备上电即用
////////////////////////////////////////////////////////////////////////////////

/** 设备运行波特率候选项 */
export const ZEX_BAUD_OPTIONS = [
    9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600, 1500000
];

/** 指令集档位：Z2 是私有帧，M0 是标准 Modbus RTU */
export type ZexProtocolId = "Z2" | "M0";

export const ZEX_PROTOCOL_IDS: ZexProtocolId[] = ["Z2", "M0"];

export function zexProtocolLabel(id: string): string {
    switch (id) {
        case "Z2":
            return _("zex.protocol.Z2", "Z2 (frame header + CRC)");
        case "M0":
            return _("zex.protocol.M0", "Modbus RTU");
    }
    return id;
}

/** 校验算法：复杂算法只有 CRC，其余是简单聚合，custom 用表达式自己拼 */
export type ZexChecksumId = "none" | "modbus_crc" | "sum" | "xor" | "custom";

export const ZEX_CHECKSUM_IDS: ZexChecksumId[] = [
    "none",
    "modbus_crc",
    "sum",
    "xor",
    "custom"
];

export function zexChecksumLabel(id: string): string {
    switch (id) {
        case "none":
            return _("zex.checksum.none", "No checksum");
        case "modbus_crc":
            return _("zex.checksum.modbusCrc", "Modbus CRC-16");
        case "sum":
            return _("zex.checksum.sum", "Sum of bytes");
        case "xor":
            return _("zex.checksum.xor", "XOR of bytes");
        case "custom":
            return _("zex.checksum.custom", "Custom expression");
    }
    return id;
}

/** 帧头固定 2 字节 5A A5，是协议的一部分，不在工程设置里暴露 */
export const ZEX_FRAME_HEADER_BYTES = 2;

/** 各档位的校验默认值；工程里用户填的值覆盖它 */
export function zexChecksumDefaults(protocol: string): ZexChecksumId {
    return "modbus_crc";
}
