/** 数据动作组件的端口名
 *
 * 每条指令一个连线点：SendData 的口是触发点，RecvData 的口是输出点。
 * 端口名跟指令名分开存，改指令不动端口，已有连线不用重连。
 */

export const SEND_DATA_PORT_PREFIX = "@send:";
export const RECV_DATA_PORT_PREFIX = "@recv:";

/** 组件内唯一的端口名；指令名为空时按序号占位 */
export function makeDataPortName(
    prefix: string,
    command: string,
    index: number,
    used: Set<string>
): string {
    const base = command || "#" + (index + 1);
    let name = prefix + base;
    let n = 2;
    while (used.has(name)) {
        name = prefix + base + "_" + n;
        n++;
    }
    used.add(name);
    return name;
}

/** 上一版组件只有 @send / @recv 两个固定口，新设计下这两个口不存在了 */
export function dropLegacyDataActionPorts(jsObject: any) {
    if (!jsObject || !Array.isArray(jsObject.connectionLines)) {
        return;
    }
    jsObject.connectionLines = jsObject.connectionLines.filter((line: any) => {
        if (!line) {
            return false;
        }
        return !(line.input == "@send" || line.output == "@recv");
    });
}
