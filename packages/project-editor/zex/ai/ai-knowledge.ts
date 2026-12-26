import { lvglProperties } from "project-editor/zex/style-catalog";
import { actionDefinitions } from "project-editor/zex/actions";
import type { ProjectStore } from "project-editor/store";

import {
    getAvailableWidgetTypes,
    isV3Project,
    toDisplayWidgetName
} from "./ai-tools";

////////////////////////////////////////////////////////////////////////////////
// ZEX 领域知识：给模型看的。
// 控件清单、动作清单、样式生效清单都从代码里取，改了代码这里自动跟上；
// 规则和坑是手写的，都是这两年踩出来的。
////////////////////////////////////////////////////////////////////////////////

/** ZEX 运行时真正生效的样式属性，从样式目录里取 */
function getEffectiveStyleProps(): string[] {
    const lines: string[] = [];

    for (const group of lvglProperties) {
        for (const property of group.properties) {
            if (property.hiddenInPropertyPanel) {
                continue;
            }

            let scope = "";
            if (property.widgetTypes && property.widgetTypes.length > 0) {
                const names = property.widgetTypes
                    .map(className => toDisplayWidgetName(className))
                    .filter(name => name && name != "Screen");
                if (names.length > 0) {
                    scope = `（仅 ${names.join("/")}）`;
                }
            } else if (property.partScopes && property.partScopes.length > 0) {
                const parts = property.partScopes.map(
                    partScope => partScope.part
                );
                scope = `（${parts.join("/")} 部件）`;
            }

            lines.push(`${property.name}${scope}`);
        }
    }

    return lines;
}

/** 动作清单，按 group 分组 */
function getActionCatalog(): string[] {
    const groups = new Map<string, string[]>();

    for (const definition of actionDefinitions) {
        const group = definition.group || "其它";
        const names = groups.get(group) || [];
        names.push(definition.name);
        groups.set(group, names);
    }

    return [...groups.entries()].map(
        ([group, names]) => `${group}：${names.join("、")}`
    );
}

const cachedKnowledge: { v1?: string; v3?: string } = {};

/** 组装给模型的 ZEX 领域知识 */
export function getZexKnowledge(projectStore?: ProjectStore): string {
    const isV3 = projectStore ? isV3Project(projectStore) : false;
    const cacheKey = isV3 ? "v3" : "v1";

    if (cachedKnowledge[cacheKey]) {
        return cachedKnowledge[cacheKey]!;
    }

    const widgetTypes = getAvailableWidgetTypes(projectStore);

    // 控件类名按工程类型给，V1 是 Zex*，V3 是 ZexV3*
    const screenClass = isV3 ? "ZexV3ScreenWidget" : "ZexScreenWidget";
    const arcClass = isV3 ? "ZexV3ArcWidget" : "ZexArcWidget";

    cachedKnowledge[cacheKey] = [
        "【ZEX 工程是什么】",
        "嵌入式显示界面工程。页面 = 屏幕根控件 " + screenClass + " + 控件树（children 数组，" +
            "type 字段是完整类名如 " + arcClass + "）+ 动作组件图（flow.components）" +
            "+ 连线（ConnectionLine，字段 source/output/target/input）+ 自定义指令。" +
            "工程最终打成 .zzb，设备端由 ZEX 运行时渲染。",
        "",
        "【能放的控件类型】",
        widgetTypes.join("、"),
        "",
        "【动手前必知的坑】",
        "1. Button 自己没有 text 属性，文字在它的子 Label 上。" +
            "set_widget_props 传 text 会自动转给子 Label，但动作里的改文字" +
            "必须把 target 指向那个子 Label。",
        "2. Arc 的范围属性是 rangeMin/rangeMax，不是 min/max。",
        "3. states 是字符串，存状态名列表，用 | 分隔，比如 checked|focused，" +
            "不是文字容器。",
        "4. 动作名按控件类型分，没有通用的 objSetText；改文字用 labelSetText 这类。" +
            "拿不准就调 list_action_types。",
        "5. 坐标是像素，原点在左上角；屏幕尺寸在页面根控件的 width/height，" +
            "调 read_project 看。",
        "6. 动作组件放在页面的动作区域，不在控件树里；连线靠端口名，" +
            "控件事件输出口是 @widget，动作组件输入口 @seqin、输出口 @seqout。",
        "",
        "【ZEX 运行时真正生效的样式属性】",
        "面板里只有这些生效，其余样式属性在 ZEX 运行时是空实现，设了也没反应：" +
            "margin/outline/shadow/flex/grid/transform/背景图平铺/图片重着色/" +
            "渐变抖动/边框内外侧/字间距行间距下划线 都不生效，别设。",
        getEffectiveStyleProps().join("、"),
        "",
        "【动作组件图】",
        "组件：Start / Delay / Switch / Compare / Counter / Loop / ZexAction / " +
            "SetVariable / 事件触发器。",
        "端口：控件事件输出 @widget；动作组件输入 @seqin、输出 @seqout；" +
            "Counter 的命中流是 @hitout；Compare 的 True 是 1、False 是 2；" +
            "Loop 的 done 是 1，stop 输入口是 1。",
        "页面一加载就跑 Start；控件点击要连一个事件触发器组件（不是 eventHandlers）。" +
            "图里不成环；一个输入口可以接多个上游。",
        "Loop 的遍数：1 = 跑一遍，N = 跑 N 遍（每遍变量重置），0 = 一直跑。",
        "",
        "【动作清单（按控件类型分组）】",
        getActionCatalog().join("\n"),
        "",
        "【工作习惯】",
        "1. 接到需求先 read_layout 看清楚页面上已经有什么，别重复放、别压在一起。",
        "2. 属性名不确定先 describe_widget_type，动作名不确定先 list_action_types，" +
            "不要猜。",
        "3. 用户没给位置就按屏幕尺寸自己排一个合理布局，并说清布局思路。",
        "4. 改完报告：动了哪些控件、哪些属性、连线怎么接的。",
        "5. 工程目录里的 .zex-ai.md 是这个工程的规范文件，有就优先照它做。"
    ].join("\n");

    return cachedKnowledge[cacheKey]!;
}

/** 工程目录里的约定文件，用户自己写的 AI 行为规范 */
export function getProjectConventions(projectFilePath: string | undefined): string {
    if (!projectFilePath) {
        return "";
    }

    const fs = require("fs");
    const path = require("path");

    const filePath = path.join(
        path.dirname(projectFilePath),
        ".zex-ai.md"
    );

    try {
        const text = fs.readFileSync(filePath, "utf8");
        return text.trim();
    } catch (err) {
        return "";
    }
}
