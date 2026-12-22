import { ProjectEditor } from "project-editor/project-editor-interface";
import {
    isZzxUserWidgetWidget,
    zzxRenderTypeName
} from "project-editor/zzx/zzx-family";

import type { Page } from "project-editor/features/page/page";
import type { Variable } from "project-editor/features/variable/variable";

/* ZZX 地址体系 —— 和 .zzb 里写进去的地址一一对应
 *
 *   页面地址      1 起，全工程唯一（没有控件树的页也占号，号会留洞）
 *   页内号段      0 起，控件和页内局部变量共用一个号段
 *                 0x0000-0x0FFF  静态（Studio 分配）
 *                 0x1000-0x6FFF  动态（运行时加进来的 user_widget 实例控件）
 *   user_widget   0x7000 起，模板地址，像页面一样由 Studio 分配
 *   全局变量地址  0x8000 起
 *   系统变量地址  0xA000 起（独立空间，Studio 不分配）
 */

export const ZZX_PAGE_ADDR_MIN = 1;

/** 普通页地址段上限（user_widget 模板段从 0x7000 起） */
export const ZZX_PAGE_ADDR_MAX = 0x6fff;

export const ZZX_PAGE_LOCAL_ADDR_MIN = 0;
export const ZZX_PAGE_LOCAL_ADDR_MAX = 0x0fff;

/** 运行时 user_widget 实例控件的号段起点 */
export const ZZX_PAGE_LOCAL_DYNAMIC_MIN = 0x1000;

export const ZZX_USER_WIDGET_ADDR_MIN = 0x7000;
export const ZZX_USER_WIDGET_ADDR_MAX = 0x7fff;

export const ZZX_VAR_GLOBAL_ADDR_MIN = 0x8000;
export const ZZX_VAR_GLOBAL_ADDR_MAX = 0x8fff;

export const ZZX_VAR_SYSTEM_ADDR_MIN = 0xa000;
export const ZZX_VAR_SYSTEM_ADDR_MAX = 0xafff;

/** 对象有没有地址 */
export function hasZzxAddr(object: any): boolean {
    return typeof object?.addr === "number";
}

/** 地址统一按 0x 十六进制显示 */
export function zzxFmtAddr(addr: number | undefined): string | undefined {
    if (typeof addr !== "number") {
        return undefined;
    }
    return "0x" + addr.toString(16).toUpperCase();
}

/** 本页已占用的页内号（控件 + 页内局部变量） */
export function zzxUsedPageLocalAddrs(page: Page): Set<number> {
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
    for (const instance of zzxUserWidgetInstances(page)) {
        const size = zzxUserWidgetInstanceBlockSize(instance);
        for (let i = 0; i < size; i++) {
            used.add(instance.addr + i);
        }
    }

    return used;
}

/** 本页里的静态 user_widget 实例 */
export function zzxUserWidgetInstances(page: Page): any[] {
    const result: any[] = [];

    const visit = (components: any[]) => {
        for (const component of components || []) {
            if (isZzxUserWidgetWidget(component)) {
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
export function zzxUserWidgetTemplateOf(component: any): any | undefined {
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
export function zzxUserWidgetTemplateMaxAddr(template: any): number {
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
export function zzxUserWidgetInstanceBlockSize(component: any): number {
    if (!isZzxUserWidgetWidget(component)) {
        return 1;
    }
    const template = zzxUserWidgetTemplateOf(component);
    if (!template) {
        return 1;
    }
    return zzxUserWidgetTemplateMaxAddr(template) + 2;
}

/** 页内号段里的最小空闲号；段满了返回 undefined */
export function zzxNextPageLocalAddr(page: Page): number | undefined {
    const used = zzxUsedPageLocalAddrs(page);
    for (
        let addr = ZZX_PAGE_LOCAL_ADDR_MIN;
        addr <= ZZX_PAGE_LOCAL_ADDR_MAX;
        addr++
    ) {
        if (!used.has(addr)) {
            return addr;
        }
    }
    return undefined;
}

/** 页内号段里能放下 size 个连续号的最小起点；放不下返回 undefined */
export function zzxNextPageLocalAddrBlock(
    page: Page,
    size: number
): number | undefined {
    if (size <= 1) {
        return zzxNextPageLocalAddr(page);
    }
    const used = zzxUsedPageLocalAddrs(page);
    for (
        let addr = ZZX_PAGE_LOCAL_ADDR_MIN;
        addr + size - 1 <= ZZX_PAGE_LOCAL_ADDR_MAX;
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
export function zzxUsedGlobalAddrs(project: any): Set<number> {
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
export function zzxNextGlobalAddr(project: any): number | undefined {
    const used = zzxUsedGlobalAddrs(project);
    for (
        let addr = ZZX_VAR_GLOBAL_ADDR_MIN;
        addr <= ZZX_VAR_GLOBAL_ADDR_MAX;
        addr++
    ) {
        if (!used.has(addr)) {
            return addr;
        }
    }
    return undefined;
}

/** 工程是不是 ZZX 工程（地址体系只对 ZZX 生效） */
export function isZzxProject(object: any): boolean {
    try {
        const project = ProjectEditor.getProject(object);
        return !!project?.projectTypeTraits?.isZZX;
    } catch (err) {
        return false;
    }
}

/** 给控件分配页内地址（页内号段里的最小空闲号）
 *  复制粘贴会带上原来的地址，所以这里无条件重分配 */
export function zzxAssignComponentAddr(component: any) {
    if (
        !(component instanceof ProjectEditor.ZzxWidgetClass) &&
        !(component instanceof ProjectEditor.ZzxV3WidgetClass)
    ) {
        return;
    }
    // 页面基类（Screen）不占用户号段
    if (zzxRenderTypeName(component.type) === "ZzxScreenWidget") {
        return;
    }
    if (!isZzxProject(component)) {
        return;
    }

    const page = ProjectEditor.getPage(component);
    if (!page) {
        return;
    }

    // 静态 user_widget 实例要连着一段号（容器 + 内联展开的模板控件）
    const blockSize = zzxUserWidgetInstanceBlockSize(component);
    const addr =
        blockSize > 1
            ? zzxNextPageLocalAddrBlock(page, blockSize)
            : zzxNextPageLocalAddr(page);
    if (addr === undefined) {
        return;
    }
    component.addr = addr;
}

/** 给变量分配地址：全局变量进 0x8000 段，页内局部变量进所在页的页内号段 */
export function zzxAssignVariableAddr(variable: Variable) {
    if (!isZzxProject(variable)) {
        return;
    }

    const flow = ProjectEditor.getFlow(variable);
    if (flow) {
        // 局部变量：和本页控件共用页内号段
        const page = ProjectEditor.getPage(variable);
        if (!page) {
            return;
        }
        const addr = zzxNextPageLocalAddr(page);
        if (addr === undefined) {
            return;
        }
        variable.addr = addr;
        return;
    }

    // 全局变量
    const project = ProjectEditor.getProject(variable);
    const addr = zzxNextGlobalAddr(project);
    if (addr === undefined) {
        return;
    }
    variable.addr = addr;
}

/** 给页分配地址：普通页 1 起，user_widget 模板 0x7000 起
 *
 *  地址写死在页对象上，删页不动别的页 —— MCU 那边的协议不用重写。
 *  分配只增不减：拿当前最大的号 + 1，删掉的号留洞。
 */
export function zzxAssignPageAddr(page: Page) {
    if (!isZzxProject(page)) {
        return;
    }

    let project: any;
    try {
        project = ProjectEditor.getProject(page);
    } catch (err) {
        return;
    }

    const isTemplate = (project.userWidgets || []).indexOf(page) >= 0;
    const min = isTemplate ? ZZX_USER_WIDGET_ADDR_MIN : ZZX_PAGE_ADDR_MIN;
    const max = isTemplate ? ZZX_USER_WIDGET_ADDR_MAX : ZZX_PAGE_ADDR_MAX;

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

    let next = min;
    for (const p of pages) {
        if (p === page) {
            continue;
        }
        if (
            typeof p.addr === "number" &&
            p.addr >= min &&
            p.addr <= max &&
            p.addr + 1 > next
        ) {
            next = p.addr + 1;
        }
    }

    if (next > max) {
        return;
    }

    page.addr = next;
}

/** 页地址：普通页 1 起，user_widget 模板 0x7000 起 */
export function zzxPageAddr(page: Page): number | undefined {
    if (!isZzxProject(page)) {
        return undefined;
    }
    return typeof page.addr === "number" ? page.addr : undefined;
}

/** 是不是 user_widget 模板页 */
export function isZzxUserWidget(object: any): boolean {
    try {
        return !!ProjectEditor.getProject(object)?.userWidgets?.includes(object);
    } catch (err) {
        return false;
    }
}

/** user_widget 模板地址：模板页自己的 addr（0x7000 段） */
export function zzxUserWidgetAddr(userWidget: any): number | undefined {
    if (!isZzxProject(userWidget)) {
        return undefined;
    }
    return typeof userWidget.addr === "number" ? userWidget.addr : undefined;
}

/** 老工程没有地址字段 —— 打开工程时补一遍
 *  补的顺序：先全局变量，再逐页补控件和页内局部变量 */
export function zzxBackfillAddresses(project: any) {
    if (!project?.projectTypeTraits?.isZZX) {
        return;
    }
    if (project._isReadOnly) {
        return;
    }

    for (const variable of project.variables?.globalVariables || []) {
        if (typeof variable.addr !== "number") {
            zzxAssignVariableAddr(variable);
        }
    }

    const pages = [...(project.userPages || []), ...(project.userWidgets || [])];

    for (const page of pages) {
        zzxAssignPageAddr(page);

        const visit = (components: any[]) => {
            for (const component of components || []) {
                if (isZzxUserWidgetWidget(component)) {
                    // 模板改了以后号段可能不够用 —— 重新给一段
                    if (
                        typeof component.addr !== "number" ||
                        zzxUserWidgetBlockClash(page, component)
                    ) {
                        zzxAssignComponentAddr(component);
                    }
                } else if (typeof component.addr !== "number") {
                    zzxAssignComponentAddr(component);
                }
                if (component.children) {
                    visit(component.children);
                }
            }
        };
        visit(page.components);

        for (const variable of page.localVariables || []) {
            if (typeof variable.addr !== "number") {
                zzxAssignVariableAddr(variable);
            }
        }
    }
}

/** 实例的号段是不是被别的控件占了 */
function zzxUserWidgetBlockClash(page: Page, instance: any): boolean {
    const size = zzxUserWidgetInstanceBlockSize(instance);
    const used = zzxUsedPageLocalAddrs(page);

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
