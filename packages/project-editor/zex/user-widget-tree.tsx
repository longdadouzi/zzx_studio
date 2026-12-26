import React from "react";

import { Icon } from "eez-studio-ui/icon";

import {
    ClassInfo,
    EezObject,
    getClassInfo,
    IEezObject,
    registerClass
} from "project-editor/core/object";
import {
    zexFmtAddr,
    zexUserWidgetTemplateOf
} from "project-editor/zex/zex-addresses";

////////////////////////////////////////////////////////////////////////////////

/** 类名去掉 Widget 后缀（ZexButtonWidget → ZexButton） */
function shortTypeName(type: string): string {
    const parts = type.split("/");
    const name = parts.length == 2 ? parts[1] : type;
    if (name.endsWith("Widget")) {
        return name.substring(0, name.length - "Widget".length);
    }
    return name;
}

/** 用户控件实例里的虚拟子节点：模板控件树的副本
 *
 *  打包时模板被内联展开进页面，实例内控件的地址 = 实例地址 + 1 + 模板内号。
 *  模板是共享的，每个实例各有一套地址，所以树里显示的是副本 —— 只读。
 */
export class ZexUserWidgetChild extends EezObject {
    /** 模板里那个控件的类型名（ZexButtonWidget…） */
    type = "";

    /** 控件名 */
    identifier = "";

    /** 页内地址 = 实例地址 + 1 + 模板内号 */
    addr = 0;

    /** 图标（从模板控件的类拿） */
    icon: any = undefined;

    /** 子节点 */
    children: ZexUserWidgetChild[] = [];

    constructor(type?: string, identifier?: string, addr?: number, icon?: any) {
        super();
        this.type = type ?? "";
        this.identifier = identifier ?? "";
        this.addr = addr ?? 0;
        this.icon = icon;
    }

    static classInfo: ClassInfo = {
        properties: [],

        label: (object: any) => {
            let name = shortTypeName(object.type);
            if (object.identifier) {
                return `${name} [${object.identifier}]`;
            }
            return name;
        },

        listLabel: (object: any) => {
            const label = ZexUserWidgetChild.classInfo.label!(object);
            return (
                <>
                    {object.icon && (
                        <Icon
                            icon={object.icon}
                            style={{
                                opacity: 0.66,
                                marginRight: 5,
                                width: 18,
                                height: 18
                            }}
                        />
                    )}
                    <span title={label}>{label}</span>
                    <em
                        className="font-monospace"
                        style={{ opacity: 0.5, marginLeft: 8 }}
                    >
                        #{zexFmtAddr(object.addr)}
                    </em>
                </>
            );
        },

        getIcon: (object: any) => object.icon,

        getTreeChildren: (object: any) => object.children,

        showTreeCollapseIcon: "has-children"
    };
}

registerClass("ZexUserWidgetChild", ZexUserWidgetChild);

/** 是不是用户控件实例里的虚拟子节点 */
export function isZexUserWidgetChild(object: any): boolean {
    return object instanceof ZexUserWidgetChild;
}

////////////////////////////////////////////////////////////////////////////////

/** 模板控件的图标 */
function getWidgetIcon(widget: any): any {
    try {
        return getClassInfo(widget).icon;
    } catch (err) {
        return undefined;
    }
}

/** 实例在树里的虚拟子节点：模板控件树的副本，地址按实例换算 */
export function zexUserWidgetTreeChildren(widget: any): IEezObject[] {
    const template = zexUserWidgetTemplateOf(widget);
    if (!template) {
        return [];
    }
    if (typeof widget.addr !== "number") {
        return [];
    }

    /* 实例地址 + 1 = 模板内控件号的起点（打包时按同一套号换） */
    const base = widget.addr + 1;

    const visit = (components: any[]): ZexUserWidgetChild[] => {
        const result: ZexUserWidgetChild[] = [];

        for (const component of components || []) {
            const type = component?.type;
            if (typeof type !== "string") {
                continue;
            }
            const templateAddr =
                typeof component.addr === "number" ? component.addr : 0;
            const child = new ZexUserWidgetChild(
                type,
                component.identifier || "",
                base + templateAddr,
                getWidgetIcon(component)
            );
            (child as any)._eez_id = `${widget.objID}/${component.objID}`;
            (child as any)._eez_parent = widget;
            child.children = visit(component.children || []);
            result.push(child);
        }

        return result;
    };

    /* 模板页的 Screen 根下面的控件才是模板内容 */
    const root = (template.components || []).find(
        (component: any) =>
            typeof component?.type === "string" &&
            component.type.endsWith("ScreenWidget")
    );

    return visit(root?.children || []);
}
