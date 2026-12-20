import { IEezObject } from "project-editor/core/object";
import { getProjectStore } from "project-editor/store";
import { _ } from "eez-studio-shared/i18n";

/* 端口能力：端口能干什么。
 * 同一个设备上不同端口的能力不一样：端口 3 只有 IO，就只能绑保护这类开关操作。
 * 这张表与 unpack_v1/zzx_action/zzx_action_format.h 里的 zzx_act_port_caps() 一一对应，
 * 型号能力表定下来后两边一起换。 */

export const ZZX_PORT_CAP_METER_READ = 0x0001;
export const ZZX_PORT_CAP_METER_SEND = 0x0002;
export const ZZX_PORT_CAP_IO = 0x0004;
export const ZZX_PORT_CAP_SPECTRUM = 0x0008;
export const ZZX_PORT_CAP_TEMP = 0x0010;
export const ZZX_PORT_CAP_PWM = 0x0020;

/* 端口角色：仪表拿端口干什么 */
export const ZZX_ROLE_READ = 0;
export const ZZX_ROLE_SEND = 1;
export const ZZX_ROLE_PROTECT = 2;
export const ZZX_ROLE_TEMP = 3;
export const ZZX_ROLE_PWM = 4;

export const ZZX_PORT_CAPS: { port: number; caps: number }[] = [
    { port: 1, caps: ZZX_PORT_CAP_METER_READ },
    { port: 2, caps: ZZX_PORT_CAP_METER_SEND | ZZX_PORT_CAP_IO },
    { port: 3, caps: ZZX_PORT_CAP_IO },
    { port: 4, caps: ZZX_PORT_CAP_SPECTRUM },
    { port: 5, caps: ZZX_PORT_CAP_TEMP },
    { port: 6, caps: ZZX_PORT_CAP_IO | ZZX_PORT_CAP_PWM }
];

export function getPortCaps(port: number): number {
    const item = ZZX_PORT_CAPS.find(p => p.port == port);
    return item ? item.caps : 0;
}

/** 这个角色要什么能力 */
export function getRoleCap(role: number): number {
    switch (role) {
        case ZZX_ROLE_READ:
            return ZZX_PORT_CAP_METER_READ;
        case ZZX_ROLE_SEND:
            return ZZX_PORT_CAP_METER_SEND;
        case ZZX_ROLE_PROTECT:
            return ZZX_PORT_CAP_IO;
        case ZZX_ROLE_TEMP:
            return ZZX_PORT_CAP_TEMP;
        case ZZX_ROLE_PWM:
            return ZZX_PORT_CAP_PWM;
    }
    return 0;
}

/** 这个角色能用的端口：能力对得上 */
export function getRolePorts(role: number): number[] {
    const need = getRoleCap(role);
    if (need == 0) return [];
    return ZZX_PORT_CAPS.filter(p => (p.caps & need) != 0).map(p => p.port);
}

/** 端口号 → 能力说明（面板上给人看的） */
export function getPortCapsLabel(port: number): string {
    const caps = getPortCaps(port);
    const names: string[] = [];
    if (caps & ZZX_PORT_CAP_METER_READ) names.push(_("zzx.portCap.meterRead", "Energy read"));
    if (caps & ZZX_PORT_CAP_METER_SEND) names.push(_("zzx.portCap.meterSend", "Energy send"));
    if (caps & ZZX_PORT_CAP_IO) names.push(_("zzx.portCap.io", "IO"));
    if (caps & ZZX_PORT_CAP_SPECTRUM) names.push(_("zzx.portCap.spectrum", "Spectrum"));
    if (caps & ZZX_PORT_CAP_TEMP) names.push(_("zzx.portCap.temp", "Temperature"));
    if (caps & ZZX_PORT_CAP_PWM) names.push(_("zzx.portCap.pwm", "PWM output"));
    return names.join(" / ");
}

/** 工程里已经被别的仪表 / 控制器占掉的端口 → 占用者名字（不含自己） */
export function collectUsedPorts(
    object: IEezObject,
    self?: IEezObject
): Map<number, string> {
    const used = new Map<number, string>();

    const projectStore = getProjectStore(object);
    const project = projectStore?.project;
    if (!project) return used;

    for (const page of project.userPages) {
        for (const component of page.components) {
            if (self && component === self) continue;

            const type = (component as any).type;
            if (typeof type != "string") continue;

            const ports: number[] = [];

            if (/MeterActionComponent$/.test(type)) {
                ports.push(Number((component as any).portRead) || 0);
                ports.push(Number((component as any).portSend) || 0);
                ports.push(Number((component as any).portProtect) || 0);
            } else if (/PidActionComponent$/.test(type)) {
                /* 只有真走了端口才算占用 */
                if ((component as any).currentSourceType == "port") {
                    ports.push(Number((component as any).currentPort) || 0);
                }
                ports.push(Number((component as any).outputPort) || 0);
            }

            for (const port of ports) {
                if (port > 0 && !used.has(port)) {
                    used.set(port, type);
                }
            }
        }
    }

    return used;
}
