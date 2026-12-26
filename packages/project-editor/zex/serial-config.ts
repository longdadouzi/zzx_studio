import { observable, runInAction } from "mobx";

import { settingsController } from "home/settings";

import { listZexPorts, type ZexPortInfo, type ZexSerialOptions } from "./zzb-build";
import { ZEX_BAUD_OPTIONS } from "./device-config";

////////////////////////////////////////////////////////////////////////////////
// ZEX 工程的串口配置：工具栏上那三个下拉框的值，记在本机设置里
////////////////////////////////////////////////////////////////////////////////

/** 通信波特率候选项 */
export { ZEX_BAUD_OPTIONS };

/** 下载波特率候选项：0 = 由设备决定（用设备上报的那一档） */
export const ZEX_UPGRADE_BAUD_OPTIONS = [0, ...ZEX_BAUD_OPTIONS];

/** 系统上的串口，ZEXHMI 枚举出来的 */
export const zexPorts = observable.array<ZexPortInfo>([], {
    deep: false
});

let refreshing: Promise<void> | null = null;

/** 正在扫就复用同一次，别叠一堆 ZexHmi 进程 */
export function refreshZexPorts() {
    if (refreshing) return refreshing;

    refreshing = (async () => {
        try {
            const ports = await listZexPorts();
            runInAction(() => {
                zexPorts.replace(ports);
            });
        } finally {
            refreshing = null;
        }
    })();

    return refreshing;
}

export function getZexSerialOptions(): ZexSerialOptions {
    return {
        port: settingsController.zexSerialPort ?? "",
        baud: settingsController.zexBaud || 9600,
        upgradeBaud: settingsController.zexUpgradeBaud || 0
    };
}
