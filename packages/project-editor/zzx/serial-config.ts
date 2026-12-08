import { observable, runInAction } from "mobx";

import { settingsController } from "home/settings";

import { listZzxPorts, type ZzxPortInfo, type ZzxSerialOptions } from "./zzb-build";
import { ZZX_BAUD_OPTIONS } from "./device-config";

////////////////////////////////////////////////////////////////////////////////
// ZZX 工程的串口配置：工具栏上那三个下拉框的值，记在本机设置里
////////////////////////////////////////////////////////////////////////////////

/** 通信波特率候选项 */
export { ZZX_BAUD_OPTIONS };

/** 下载波特率候选项：0 = 由设备决定（用设备上报的那一档） */
export const ZZX_UPGRADE_BAUD_OPTIONS = [0, ...ZZX_BAUD_OPTIONS];

/** 系统上的串口，ZZXHMI 枚举出来的 */
export const zzxPorts = observable.array<ZzxPortInfo>([], {
    deep: false
});

let refreshing: Promise<void> | null = null;

/** 正在扫就复用同一次，别叠一堆 ZzxHmi 进程 */
export function refreshZzxPorts() {
    if (refreshing) return refreshing;

    refreshing = (async () => {
        try {
            const ports = await listZzxPorts();
            runInAction(() => {
                zzxPorts.replace(ports);
            });
        } finally {
            refreshing = null;
        }
    })();

    return refreshing;
}

export function getZzxSerialOptions(): ZzxSerialOptions {
    return {
        port: settingsController.zzxSerialPort ?? "",
        baud: settingsController.zzxBaud || 9600,
        upgradeBaud: settingsController.zzxUpgradeBaud || 0
    };
}
