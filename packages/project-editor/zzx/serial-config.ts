import { observable, runInAction } from "mobx";

import { settingsController } from "home/settings";

import { listZzxPorts, type ZzxPortInfo, type ZzxSerialOptions } from "./zzb-build";

////////////////////////////////////////////////////////////////////////////////
// ZZX 工程的串口配置：工具栏上那三个下拉框的值，记在本机设置里
////////////////////////////////////////////////////////////////////////////////

/** 通信波特率候选项 */
export const ZZX_BAUD_OPTIONS = [
    9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600, 1500000
];

/** 下载波特率候选项：0 = 由设备决定（用设备上报的那一档） */
export const ZZX_UPGRADE_BAUD_OPTIONS = [0, ...ZZX_BAUD_OPTIONS];

/** 系统上的串口，ZZXHMI 枚举出来的 */
export const zzxPorts = observable.array<ZzxPortInfo>([], {
    deep: false
});

export async function refreshZzxPorts() {
    const ports = await listZzxPorts();
    runInAction(() => {
        zzxPorts.replace(ports);
    });
}

export function getZzxSerialOptions(): ZzxSerialOptions {
    return {
        port: settingsController.zzxSerialPort ?? "",
        baud: settingsController.zzxBaud || 9600,
        upgradeBaud: settingsController.zzxUpgradeBaud || 0
    };
}
