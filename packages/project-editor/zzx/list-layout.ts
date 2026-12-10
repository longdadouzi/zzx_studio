import { getParent } from "project-editor/core/object";
import { readLocalStyle } from "project-editor/zzx/sgl-render/style";
import { getWidgetStyleDefault } from "project-editor/zzx/widget-style-defaults";
import { zzxRenderTypeName } from "project-editor/zzx/zzx-family";

////////////////////////////////////////////////////////////////////////////////
// 列表（List / SGL viewlist）的排布规则 —— 画布、选中框、属性面板共用这一份
////////////////////////////////////////////////////////////////////////////////

export const LIST_ITEM_HEIGHT_DEFAULT = 20;
export const LIST_ITEM_MARGIN_DEFAULT = 1;

/** SGL 的 margin_x 固定 1，行间距只管上下方向 */
const LIST_MARGIN_X = 1;

export interface ZzxListMetrics {
    itemHeight: number;
    itemMargin: number;
    border: number;
}

/** 这个控件是不是列表的子项；是就返回那个列表 */
export function getListParent(widget: any): any | undefined {
    const parentChildren = getParent(widget);
    const parent = parentChildren ? getParent(parentChildren) : undefined;
    return parent &&
        zzxRenderTypeName((parent as any).type) == "ZzxListWidget"
        ? parent
        : undefined;
}

export function getListMetrics(list: any): ZzxListMetrics {
    const border = readLocalStyle(list, "border_width");
    const borderDefault = getWidgetStyleDefault(
        zzxRenderTypeName(list.type),
        "border_width"
    );

    return {
        itemHeight:
            typeof list.itemHeight == "number"
                ? list.itemHeight
                : LIST_ITEM_HEIGHT_DEFAULT,
        itemMargin:
            typeof list.itemMargin == "number"
                ? list.itemMargin
                : LIST_ITEM_MARGIN_DEFAULT,
        border:
            typeof border == "number"
                ? border
                : typeof borderDefault == "number"
                  ? borderDefault
                  : 0
    };
}

/** 第 index 个子项相对列表左上角的位置和尺寸（与 sgl_viewlist_append_obj 同一套算法） */
export function listItemRect(list: any, index: number, listWidth: number) {
    const { itemHeight, itemMargin, border } = getListMetrics(list);

    return {
        left: border + LIST_MARGIN_X,
        top: border + itemMargin + index * (itemHeight + itemMargin),
        width: listWidth - border * 2 - LIST_MARGIN_X * 2,
        height: itemHeight
    };
}
