import React from "react";
import { computed, makeObservable, action } from "mobx";
import { observer } from "mobx-react";

import { ProjectContext } from "project-editor/project/context";
import classNames from "classnames";

export interface SubNavigationItem {
    /** 稳定标识：程序按它切换页签，界面文字翻译变了也不影响 */
    id?: string;
    name: string;
    component: React.ReactNode;
    numItems: number;
}

interface SubNavigationProps {
    id: string;
    items: SubNavigationItem[];
}

export const SubNavigation = observer(
    class SubNavigation extends React.Component<SubNavigationProps> {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        constructor(props: any) {
            super(props);

            makeObservable(this, {
                selectedItem: computed,
                selectItem: action.bound
            });
        }

        getItemKey(item: SubNavigationItem) {
            return item.id ?? item.name;
        }

        get selectedItem() {
            const selectedItem =
                this.context.navigationStore.subnavigationSelectedItems[
                    this.props.id
                ];

            if (selectedItem != undefined) {
                /* 标识对不上时再按界面文字找一次：老工程存的是翻译后的文字 */
                const item = this.props.items.find(
                    item =>
                        this.getItemKey(item) == selectedItem ||
                        item.name == selectedItem
                );
                if (item) {
                    return this.getItemKey(item);
                }
            }

            return this.getItemKey(this.props.items[0]);
        }

        selectItem(key: string) {
            this.context.navigationStore.subnavigationSelectedItems[
                this.props.id
            ] = key;
        }

        render() {
            return (
                <div
                    className="EezStudio_SubNavigation"
                    onContextMenu={e => e.preventDefault()}
                >
                    <ul className="nav nav-pills">
                        {this.props.items.map(item => (
                            <li
                                key={this.getItemKey(item)}
                                className="nav-item"
                                onClick={() =>
                                    this.selectItem(this.getItemKey(item))
                                }
                            >
                                <a
                                    className={classNames("nav-link", {
                                        active:
                                            this.selectedItem ==
                                            this.getItemKey(item)
                                    })}
                                    href="#"
                                >
                                    {item.name}
                                    {item.numItems > 0 ? (
                                        <span
                                            className="badge rounded-pill bg-secondary ms-1"
                                            style={{
                                                opacity: 0.7,
                                                transform: "translateY(-1px)"
                                            }}
                                        >
                                            {item.numItems}
                                        </span>
                                    ) : (
                                        ""
                                    )}
                                </a>
                            </li>
                        ))}
                    </ul>
                    <div>
                        {this.props.items.find(
                            item =>
                                this.getItemKey(item) == this.selectedItem
                        )?.component ?? null}
                    </div>
                </div>
            );
        }
    }
);
