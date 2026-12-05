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
