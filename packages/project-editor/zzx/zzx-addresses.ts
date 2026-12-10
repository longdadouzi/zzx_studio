import { ProjectEditor } from "project-editor/project-editor-interface";
import { zzxRenderTypeName } from "project-editor/zzx/zzx-family";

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

    return used;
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

    const addr = zzxNextPageLocalAddr(page);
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

/** 页地址：页在工程页列表里的序号 + 1 */
export function zzxPageAddr(page: Page): number | undefined {
    if (!isZzxProject(page)) {
        return undefined;
    }
    try {
        const project = ProjectEditor.getProject(page);
        const index = project.userPages.indexOf(page);
        if (index < 0) {
            return undefined;
        }
        return index + ZZX_PAGE_ADDR_MIN;
    } catch (err) {
        return undefined;
    }
}

/** 是不是 user_widget 模板页 */
export function isZzxUserWidget(object: any): boolean {
    try {
        return !!ProjectEditor.getProject(object)?.userWidgets?.includes(object);
    } catch (err) {
        return false;
    }
}

/** user_widget 模板地址：模板在工程 userWidgets 里的序号 + 0x7000 */
export function zzxUserWidgetAddr(userWidget: any): number | undefined {
    if (!isZzxProject(userWidget)) {
        return undefined;
    }
    try {
        const project = ProjectEditor.getProject(userWidget);
        const index = project.userWidgets.indexOf(userWidget);
        if (index < 0) {
            return undefined;
        }
        return index + ZZX_USER_WIDGET_ADDR_MIN;
    } catch (err) {
        return undefined;
    }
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
        const visit = (components: any[]) => {
            for (const component of components || []) {
                if (typeof component.addr !== "number") {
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
