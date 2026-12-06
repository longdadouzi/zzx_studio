import React from "react";
import { observer } from "mobx-react";

import { IEezObject } from "project-editor/core/object";
import { ProjectContext } from "project-editor/project/context";
import { ListNavigation } from "project-editor/ui-components/ListNavigation";

import { ZzxCommand } from "./zzx-commands";
import { showZzxCommandDialog } from "./ZzxCommandDialog";

////////////////////////////////////////////////////////////////////////////////

export const ZzxCommandsList = observer(
    class ZzxCommandsList extends React.Component {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        // 点一条指令就弹编辑窗，不走编辑器 tab
        onClickItem = (object: IEezObject) => {
            showZzxCommandDialog(
                this.context,
                object as ZzxCommand,
                () => {},
                () => {}
            );
        };

        render() {
            const zzxCommands = this.context.project.zzxCommands;
            if (!zzxCommands) {
                return null;
            }

            return (
                <ListNavigation
                    id="zzx-commands"
                    navigationObject={zzxCommands.commands}
                    selectedObject={
                        this.context.navigationStore.selectedZzxCommandObject
                    }
                    onClickItem={this.onClickItem}
                />
            );
        }
    }
);
