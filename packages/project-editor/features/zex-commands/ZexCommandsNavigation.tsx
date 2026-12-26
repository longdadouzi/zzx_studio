import React from "react";
import { observer } from "mobx-react";

import { IEezObject } from "project-editor/core/object";
import { ProjectContext } from "project-editor/project/context";
import { ListNavigation } from "project-editor/ui-components/ListNavigation";

import { ZexCommand } from "./zex-commands";
import { showZexCommandDialog } from "./ZexCommandDialog";

////////////////////////////////////////////////////////////////////////////////

export const ZexCommandsList = observer(
    class ZexCommandsList extends React.Component {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        // 点一条指令就弹编辑窗，不走编辑器 tab
        onClickItem = (object: IEezObject) => {
            showZexCommandDialog(
                this.context,
                object as ZexCommand,
                () => {},
                () => {}
            );
        };

        render() {
            const zexCommands = this.context.project.zexCommands;
            if (!zexCommands) {
                return null;
            }

            return (
                <ListNavigation
                    id="zex-commands"
                    navigationObject={zexCommands.commands}
                    selectedObject={
                        this.context.navigationStore.selectedZexCommandObject
                    }
                    onClickItem={this.onClickItem}
                />
            );
        }
    }
);
