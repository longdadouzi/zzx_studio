import { ProjectEditor } from "project-editor/project-editor-interface";
import {
    isZexUserWidgetWidget,
    zexRenderTypeName
} from "project-editor/zex/zex-family";

import type { Page } from "project-editor/features/page/page";
import type { Variable } from "project-editor/features/variable/variable";

/* ZEX 地址体系 —— 和 .zzb 里写进去的地址一一对应
 *
 *   页面地址      1 起，全工程唯一（没有控件树的页也占号，号会留洞）
 *   页内号段      0 起，控件和页内局部变量共用一个号段
 *                 0x0000-0x0FFF  静态（Studio 分配）
 *                 0x1000-0x6FFF  动态（运行时加进来的 user_widget 实例控件）
 *   user_widget   0x7000 起，模板地址，像页面一样由 Studio 分配
 *   全局变量地址  0x8000 起
 *   系统变量地址  0xA000 起（独立空间，Studio 不分配）
 */

export const ZEX_PAGE_ADDR_MIN = 1;

/** 普通页地址段上限（user_widget 模板段从 0x7000 起） */
export const ZEX_PAGE_ADDR_MAX = 0x6fff;

export const ZEX_PAGE_LOCAL_ADDR_MIN = 0;
export const ZEX_PAGE_LOCAL_ADDR_MAX = 0x0fff;

/** 运行时 user_widget 实例控件的号段起点 */
export const ZEX_PAGE_LOCAL_DYNAMIC_MIN = 0x1000;

export const ZEX_USER_WIDGET_ADDR_MIN = 0x7000;
export const ZEX_USER_WIDGET_ADDR_MAX = 0x7fff;

export const ZEX_VAR_GLOBAL_ADDR_MIN = 0x8000;
export const ZEX_VAR_GLOBAL_ADDR_MAX = 0x8fff;

export const ZEX_VAR_SYSTEM_ADDR_MIN = 0xa000;
export const ZEX_VAR_SYSTEM_ADDR_MAX = 0xafff;

/** 对象有没有地址 */
export function hasZexAddr(object: any): boolean {
    return typeof object?.addr === "number";
}

/** 地址统一按 0x 十六进制显示 */
export function zexFmtAddr(addr: number | undefined): string | undefined {
    if (typeof addr !== "number") {
        return undefined;
    }
    return "0x" + addr.toString(16).toUpperCase();
}

/** 本页已占用的页内号（控件 + 页内局部变量） */
export function zexUsedPageLocalAddrs(page: Page): Set<number> {
    const used = new Set<number>();

    const visit = (components: any[]) => {
        for (const component of components || []) {
            if (typeof component.addr === "number") {
                used.add(component.addr);
            }
            if (component.children) {
                visit(component.children);
            }
        }
    };
    visit(page.components);

    for (const variable of page.localVariables || []) {
        if (typeof variable.addr === "number") {
            used.add(variable.addr);
        }
    }

    // 静态 user_widget 实例整段占号：容器 + 内联展开的模板控件
    for (const instance of zexUserWidgetInstances(page)) {
        const size = zexUserWidgetInstanceBlockSize(instance);
        for (let i = 0; i < size; i++) {
            used.add(instance.addr + i);
        }
    }

    return used;
}

/** 本页里的静态 user_widget 实例 */
export function zexUserWidgetInstances(page: Page): any[] {
    const result: any[] = [];

    const visit = (components: any[]) => {
        for (const component of components || []) {
            if (isZexUserWidgetWidget(component)) {
                result.push(component);
            }
            if (component.children) {
                visit(component.children);
            }
        }
    };
    visit(page.components);

    return result;
}

/** 实例引用的 user_widget 模板页 */
export function zexUserWidgetTemplateOf(component: any): any | undefined {
    const name = component?.userWidgetPageName;
    if (!name) {
        return undefined;
    }
    try {
        const project = ProjectEditor.getProject(component);
        return (project?.userWidgets || []).find(
            (page: any) => page.name === name
        );
    } catch (err) {
        return undefined;
    }
}

/** 模板页里最大的控件号 —— 静态实例按它预留号段 */
export function zexUserWidgetTemplateMaxAddr(template: any): number {
    let max = -1;

    const visit = (components: any[]) => {
        for (const component of components || []) {
            if (
                typeof component.addr === "number" &&
                component.addr > max
            ) {
                max = component.addr;
            }
            if (component.children) {
                visit(component.children);
            }
        }
    };
    visit(template?.components || []);

    return max;
}

/** 静态实例占的号段大小：容器 1 个 + 模板内控件（最大模板号 + 1）个 */
export function zexUserWidgetInstanceBlockSize(component: any): number {
    if (!isZexUserWidgetWidget(component)) {
        return 1;
    }
    const template = zexUserWidgetTemplateOf(component);
    if (!template) {
        return 1;
    }
    return zexUserWidgetTemplateMaxAddr(template) + 2;
}

/** 页内号段里的最小空闲号；段满了返回 undefined */
export function zexNextPageLocalAddr(page: Page): number | undefined {
    const used = zexUsedPageLocalAddrs(page);
    for (
        let addr = ZEX_PAGE_LOCAL_ADDR_MIN;
        addr <= ZEX_PAGE_LOCAL_ADDR_MAX;
        addr++
    ) {
        if (!used.has(addr)) {
            return addr;
        }
    }
    return undefined;
}

/** 页内号段里能放下 size 个连续号的最小起点；放不下返回 undefined */
export function zexNextPageLocalAddrBlock(
    page: Page,
    size: number
): number | undefined {
    if (size <= 1) {
        return zexNextPageLocalAddr(page);
    }
    const used = zexUsedPageLocalAddrs(page);
    for (
        let addr = ZEX_PAGE_LOCAL_ADDR_MIN;
        addr + size - 1 <= ZEX_PAGE_LOCAL_ADDR_MAX;
        addr++
    ) {
        let free = true;
        for (let i = 0; i < size; i++) {
            if (used.has(addr + i)) {
                free = false;
                break;
            }
        }
        if (free) {
            return addr;
        }
    }
    return undefined;
}

/** 全工程已占用的全局变量地址 */
export function zexUsedGlobalAddrs(project: any): Set<number> {
    const used = new Set<number>();
    const globalVariables = project?.variables?.globalVariables || [];
    for (const variable of globalVariables) {
        if (typeof variable.addr === "number") {
            used.add(variable.addr);
        }
    }
    return used;
}

/** 全局变量地址段里的最小空闲号；段满了返回 undefined */
export function zexNextGlobalAddr(project: any): number | undefined {
    const used = zexUsedGlobalAddrs(project);
    for (
        let addr = ZEX_VAR_GLOBAL_ADDR_MIN;
        addr <= ZEX_VAR_GLOBAL_ADDR_MAX;
        addr++
    ) {
        if (!used.has(addr)) {
            return addr;
        }
    }
    return undefined;
}

/** 工程是不是 ZEX 工程（地址体系只对 ZEX 生效） */
export function isZexProject(object: any): boolean {
    try {
        const project = ProjectEditor.getProject(object);
        return !!project?.projectTypeTraits?.isZEX;
    } catch (err) {
        return false;
    }
}

/** 给控件分配页内地址（页内号段里的最小空闲号）
 *  复制粘贴会带上原来的地址，所以这里无条件重分配 */
export function zexAssignComponentAddr(component: any) {
    if (
        !(component instanceof ProjectEditor.ZexWidgetClass) &&
        !(component instanceof ProjectEditor.ZexV3WidgetClass)
    ) {
        return;
    }
    // 页面基类（Screen）不占用户号段
    if (zexRenderTypeName(component.type) === "ZexScreenWidget") {
        return;
    }
    if (!isZexProject(component)) {
        return;
    }

    const page = ProjectEditor.getPage(component);
    if (!page) {
        return;
    }

    // 静态 user_widget 实例要连着一段号（容器 + 内联展开的模板控件）
    const blockSize = zexUserWidgetInstanceBlockSize(component);
    const addr =
        blockSize > 1
            ? zexNextPageLocalAddrBlock(page, blockSize)
            : zexNextPageLocalAddr(page);
    if (addr === undefined) {
        return;
    }
    component.addr = addr;
}

/** 给变量分配地址：全局变量进 0x8000 段，页内局部变量进所在页的页内号段 */
export function zexAssignVariableAddr(variable: Variable) {
    if (!isZexProject(variable)) {
        return;
    }

    const flow = ProjectEditor.getFlow(variable);
    if (flow) {
        // 局部变量：和本页控件共用页内号段
        const page = ProjectEditor.getPage(variable);
        if (!page) {
            return;
        }
        const addr = zexNextPageLocalAddr(page);
        if (addr === undefined) {
            return;
        }
        variable.addr = addr;
        return;
    }

    // 全局变量
    const project = ProjectEditor.getProject(variable);
    const addr = zexNextGlobalAddr(project);
    if (addr === undefined) {
        return;
    }
    variable.addr = addr;
}

/** 给页分配地址：普通页 1 起，user_widget 模板 0x7000 起
 *
 *  地址写死在页对象上，删页不动别的页 —— MCU 那边的协议不用重写。
 *  分配和控件一样取最小空闲号：删掉的号空出来，新页接着用。
 */
export function zexAssignPageAddr(page: Page) {
    if (!isZexProject(page)) {
        return;
    }

    let project: any;
    try {
        project = ProjectEditor.getProject(page);
    } catch (err) {
        return;
    }

    const isTemplate = (project.userWidgets || []).indexOf(page) >= 0;
    const min = isTemplate ? ZEX_USER_WIDGET_ADDR_MIN : ZEX_PAGE_ADDR_MIN;
    const max = isTemplate ? ZEX_USER_WIDGET_ADDR_MAX : ZEX_PAGE_ADDR_MAX;

    const pages: any[] = [
        ...(project.userPages || []),
        ...(project.userWidgets || [])
    ];

    /* 已有地址且不跟别人撞 —— 保留不动 */
    if (
        typeof page.addr === "number" &&
        page.addr >= min &&
        page.addr <= max &&
        !pages.some((p: any) => p !== page && p.addr === page.addr)
    ) {
        return;
    }

    /* 最小空闲号 */
    let next = min;
    while (next <= max) {
        const used = pages.some(
            (p: any) => p !== page && p.addr === next
        );
        if (!used) {
            break;
        }
        next++;
    }

    if (next > max) {
        return;
    }

    page.addr = next;
}

/** 页地址：普通页 1 起，user_widget 模板 0x7000 起 */
export function zexPageAddr(page: Page): number | undefined {
    if (!isZexProject(page)) {
        return undefined;
    }
    return typeof page.addr === "number" ? page.addr : undefined;
}

/** 是不是 user_widget 模板页 */
export function isZexUserWidget(object: any): boolean {
    try {
        return !!ProjectEditor.getProject(object)?.userWidgets?.includes(object);
    } catch (err) {
        return false;
    }
}

/** user_widget 模板地址：模板页自己的 addr（0x7000 段） */
export function zexUserWidgetAddr(userWidget: any): number | undefined {
    if (!isZexProject(userWidget)) {
        return undefined;
    }
    return typeof userWidget.addr === "number" ? userWidget.addr : undefined;
}

/** 老工程没有地址字段 —— 打开工程时补一遍
 *  补的顺序：先全局变量，再逐页补控件和页内局部变量 */
export function zexBackfillAddresses(project: any) {
    if (!project?.projectTypeTraits?.isZEX) {
        return;
    }
    if (project._isReadOnly) {
        return;
    }

    for (const variable of project.variables?.globalVariables || []) {
        if (typeof variable.addr !== "number") {
            zexAssignVariableAddr(variable);
        }
    }

    const pages = [...(project.userPages || []), ...(project.userWidgets || [])];

    for (const page of pages) {
        zexAssignPageAddr(page);

        const visit = (components: any[]) => {
            for (const component of components || []) {
                if (isZexUserWidgetWidget(component)) {
                    // 模板改了以后号段可能不够用 —— 重新给一段
                    if (
                        typeof component.addr !== "number" ||
                        zexUserWidgetBlockClash(page, component)
                    ) {
                        zexAssignComponentAddr(component);
                    }
                } else if (typeof component.addr !== "number") {
                    zexAssignComponentAddr(component);
                }
                if (component.children) {
                    visit(component.children);
                }
            }
        };
        visit(page.components);

        for (const variable of page.localVariables || []) {
            if (typeof variable.addr !== "number") {
                zexAssignVariableAddr(variable);
            }
        }
    }
}

/** 实例的号段是不是被别的控件占了 */
function zexUserWidgetBlockClash(page: Page, instance: any): boolean {
    const size = zexUserWidgetInstanceBlockSize(instance);
    const used = zexUsedPageLocalAddrs(page);

    for (let i = 0; i < size; i++) {
        used.delete(instance.addr + i);
    }
    for (let i = 0; i < size; i++) {
        if (used.has(instance.addr + i)) {
            return true;
        }
    }

    return false;
}
