import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable } from "mobx";

import {
    findPropertyByNameInClassInfo,
    getDefaultValue,
    IEezObject,
    makeDerivedClassInfo,
    PropertyInfo,
    PropertyProps,
    PropertyType
} from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxLabelWidget, ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { getProjectStore } from "project-editor/store";
import { Property } from "project-editor/ui-components/PropertyGrid/Property";
import { observer } from "mobx-react";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

// 按钮的「特定」组就是子 Label 的「特定」组：读写都落到子 Label 上
function getButtonLabel(
    widget: ZzxButtonWidget
): ZzxLabelWidget | undefined {
    return widget.children?.find(
        (child): child is ZzxLabelWidget => child instanceof ZzxLabelWidget
    );
}

const LabelPropertyProxy = observer(
    class LabelPropertyProxy extends React.Component<PropertyProps> {
        render() {
            const labels = this.props.objects
                .map(object => getButtonLabel(object as ZzxButtonWidget))
                .filter((label): label is ZzxLabelWidget => !!label);

            if (labels.length === 0) {
                return null;
            }

            const propertyInfo =
                findPropertyByNameInClassInfo(
                    ZzxLabelWidget.classInfo,
                    this.props.propertyInfo.name
                ) ?? this.props.propertyInfo;

            return (
                <Property
                    propertyInfo={propertyInfo}
                    objects={labels}
                    readOnly={this.props.readOnly}
                    updateObject={(values: Object) => {
                        const projectStore = getProjectStore(labels[0]);
                        labels.forEach(label =>
                            projectStore.updateObject(label, values)
                        );
                    }}
                />
            );
        }
    }
);

// 子 Label「特定」组的每个属性都在按钮上挂一份代理
function makeLabelProxyProperties(): PropertyInfo[] {
    return (ZzxLabelWidget.classInfo.properties ?? [])
        .filter(
            propertyInfo =>
                propertyInfo.propertyGridGroup === specificGroup &&
                !propertyInfo.hideInPropertyGrid
        )
        .map(labelPropertyInfo => {
            const propertyInfo: PropertyInfo = Object.assign(
                {},
                labelPropertyInfo,
                {
                    propertyGridRowComponent: undefined,
                    propertyGridFullRowComponent: undefined,
                    propertyGridColumnComponent: LabelPropertyProxy,
                    disabled: (object: IEezObject) => {
                        const label = getButtonLabel(
                            object as ZzxButtonWidget
                        );
                        return (
                            !label ||
                            (typeof labelPropertyInfo.disabled == "function"
                                ? labelPropertyInfo.disabled(
                                      label,
                                      labelPropertyInfo
                                  )
                                : false)
                        );
                    }
                }
            );

            if (propertyInfo.name == "text") {
                propertyInfo.displayName = _("zzx.button.text", "Text");
            }

            return propertyInfo;
        });
}

export class ZzxButtonWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("lvgl.widget.button"),

        properties: [
            ...makeLabelProxyProperties(),
            {
                name: "uploadMode",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "NONE",
                        label: _("zzx.button.uploadMode.none", "No Upload")
                    },
                    {
                        id: "KEY",
                        label: _("zzx.button.uploadMode.key", "Key Upload")
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 100,
            height: 50,
            clickableFlag: true,
            children: [
                Object.assign(
                    {},
                    getDefaultValue(undefined, ZzxLabelWidget.classInfo),
                    {
                        type: "ZzxLabelWidget",
                        text: "Button",
                        localStyles: {
                            definition: {
                                MAIN: {
                                    DEFAULT: {
                                        align: "CENTER"
                                    }
                                }
                            }
                        }
                    }
                )
            ]
        },

        icon: (
            <svg viewBox="0 0 16 16">
                <path
                    fill="currentColor"
                    d="m15.7 5.3-1-1c-.2-.2-.4-.3-.7-.3H1c-.6 0-1 .4-1 1v5c0 .3.1.6.3.7l1 1c.2.2.4.3.7.3h13c.6 0 1-.4 1-1V6c0-.3-.1-.5-.3-.7zM14 10H1V5h13v5z"
                />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_ON_FOCUS|SCROLL_WITH_ARROW|SNAPPABLE",

            oldInitFlags:
                "PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLL_ELASTIC|SCROLL_ON_FOCUS|SCROLL_MOMENTUM|SCROLL_CHAIN",
            oldDefaultFlags:
                "CLICKABLE|PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLLABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN"
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {});
    }

    override toLVGLCode(code: ZzxCode) {
        if (code.isV9) {
            code.createObject("lv_button_create");
        } else {
            code.createObject("lv_btn_create");
        }
    }
}
