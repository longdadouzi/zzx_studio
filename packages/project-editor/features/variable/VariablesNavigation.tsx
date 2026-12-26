import React from "react";
import { computed, makeObservable } from "mobx";
import { observer } from "mobx-react";

import { _ } from "eez-studio-shared/i18n";
import { ListNavigation } from "project-editor/ui-components/ListNavigation";
import {
    SubNavigation,
    SubNavigationItem
} from "project-editor/ui-components/SubNavigation";
import { ProjectContext } from "project-editor/project/context";
import { Page } from "project-editor/features/page/page";
import { Action } from "project-editor/features/action/action";
import { NavigationStore } from "project-editor/store/navigation";

////////////////////////////////////////////////////////////////////////////////

export const VariablesTab = observer(
    class VariablesTab extends React.Component {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        constructor(props: any) {
            super(props);

            makeObservable(this, {
                localVariables: computed
            });
        }

        get localVariables() {
            const editor = this.context.editorsStore.activeEditor;
            if (editor) {
                const object = editor.object;
                if (object instanceof Page || object instanceof Action) {
                    return object.localVariables;
                }
            }

            return undefined;
        }
        render() {
            const isZEX = this.context.projectTypeTraits.isZEX;

            const items: SubNavigationItem[] = [
                {
                    id: NavigationStore.VARIABLES_SUB_NAVIGATION_ITEM_GLOBAL,
                    name: _("ui.global"),
                    component: (
                        <ListNavigation
                            id="global-variables"
                            navigationObject={
                                this.context.project.variables.globalVariables
                            }
                            selectedObject={
                                this.context.navigationStore
                                    .selectedGlobalVariableObject
                            }
                        />
                    ),
                    numItems:
                        this.context.project.variables.globalVariables.length
                }
            ];

            if (this.context.projectTypeTraits.hasFlowSupport) {
                if (this.localVariables) {
                    items.push({
                        id: NavigationStore.VARIABLES_SUB_NAVIGATION_ITEM_LOCAL,
                        name: _("ui.local"),
                        component: (
                            <ListNavigation
                                id="local-variables"
                                navigationObject={this.localVariables}
                                selectedObject={
                                    this.context.navigationStore
                                        .selectedLocalVariable
                                }
                            />
                        ),
                        numItems: this.localVariables?.length ?? 0
                    });
                }

                // ZEX 运行时只有 integer / boolean / string，没有结构体
                if (!isZEX) {
                    items.push({
                        id: NavigationStore.VARIABLES_SUB_NAVIGATION_ITEM_STRUCTS,
                        name: _("ui.structs"),
                        component: (
                            <ListNavigation
                                id="structs"
                                navigationObject={
                                    this.context.project.variables.structures
                                }
                                selectedObject={
                                    this.context.navigationStore
                                        .selectedStructureObject
                                }
                            />
                        ),
                        numItems:
                            this.context.project.variables.structures.length
                    });
                }
            }

            // ZEX 没有枚举类型
            if (!isZEX) {
                items.push({
                    id: NavigationStore.VARIABLES_SUB_NAVIGATION_ITEM_ENUMS,
                    name: _("ui.enums"),
                    component: (
                        <ListNavigation
                            id="enums"
                            navigationObject={
                                this.context.project.variables.enums
                            }
                            selectedObject={
                                this.context.navigationStore.selectedEnumObject
                            }
                        />
                    ),
                    numItems: this.context.project.variables.enums.length
                });
            }

            return (
                <SubNavigation
                    id={NavigationStore.VARIABLES_SUB_NAVIGATION_ID}
                    items={items}
                />
            );
        }
    }
);
