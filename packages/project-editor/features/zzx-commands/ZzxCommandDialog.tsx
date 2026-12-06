import React from "react";
import { action, makeObservable, observable } from "mobx";
import { observer } from "mobx-react";

import { Dialog, showDialog } from "eez-studio-ui/dialog";
import { IconAction } from "eez-studio-ui/action";
import {
    NumberInputProperty,
    PropertyList,
    SelectProperty,
    TextInputProperty
} from "eez-studio-ui/properties";

import { createObject } from "project-editor/store";
import type { ProjectStore } from "project-editor/store";
import { ProjectContext } from "project-editor/project/context";
import { _ } from "eez-studio-shared/i18n";

import {
    ZZX_COMMAND_CODE_MAX,
    ZZX_COMMAND_DIRECTIONS,
    ZZX_COMMAND_FIELD_SOURCES,
    ZZX_COMMAND_FIELD_TYPES,
    ZzxCommand,
    ZzxCommandField,
    getZzxGlobalVariableNames,
    getZzxProjectWidgetNames,
    zzxCommandDirectionLabel,
    zzxCommandFieldSourceLabel
} from "./zzx-commands";

////////////////////////////////////////////////////////////////////////////////

interface FieldDraft {
    name: string;
    type: string;
    bigEndian: boolean;
    source: string;
    value: string;
    variable: string;
    widget: string;
    /** 编辑已有指令时对应的工程字段；新建的字段没有 */
    object?: ZzxCommandField;
}

function fieldValues(draft: FieldDraft) {
    return {
        name: draft.name.trim(),
        type: draft.type,
        bigEndian: draft.bigEndian,
        source: draft.source,
        value: draft.value,
        variable: draft.variable,
        widget: draft.widget
    };
}

////////////////////////////////////////////////////////////////////////////////

const ZzxCommandDialog = observer(
    class ZzxCommandDialog extends React.Component<{
        command?: ZzxCommand;
        onOk: (command: ZzxCommand) => void;
        onCancel: () => void;
    }> {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        name: string = "";
        code: number = 0;
        direction: string = "output";
        description: string = "";
        fields: FieldDraft[] = [];

        constructor(props: {
            command?: ZzxCommand;
            onOk: (command: ZzxCommand) => void;
            onCancel: () => void;
        }) {
            super(props);

            const command = props.command;
            if (command) {
                this.name = command.name || "";
                this.code = command.code ?? 0;
                this.direction = command.direction || "output";
                this.description = command.description || "";
                this.fields = command.fields.map(field => ({
                    name: field.name || "",
                    type: field.type || "u8",
                    bigEndian: !!field.bigEndian,
                    source: field.source || "const",
                    value: field.value || "",
                    variable: field.variable || "",
                    widget: field.widget || "",
                    object: field
                }));
            }

            makeObservable(this, {
                name: observable,
                code: observable,
                direction: observable,
                description: observable,
                fields: observable
            });
        }

        addField = action(() => {
            this.fields.push({
                name: "",
                type: "u8",
                bigEndian: false,
                source: "const",
                value: "",
                variable: "",
                widget: ""
            });
        });

        removeField = action((index: number) => {
            this.fields.splice(index, 1);
        });

        updateField = action((index: number, patch: Partial<FieldDraft>) => {
            this.fields[index] = { ...this.fields[index], ...patch };
        });

        okEnabled = () => {
            if (!this.name.trim()) {
                return false;
            }

            if (
                this.code == undefined ||
                isNaN(this.code) ||
                this.code < 0 ||
                this.code > ZZX_COMMAND_CODE_MAX
            ) {
                return false;
            }

            for (const field of this.fields) {
                if (!field.name.trim()) {
                    return false;
                }
                if (field.source == "variable" && !field.variable) {
                    return false;
                }
                if (field.source == "widget" && !field.widget) {
                    return false;
                }
            }

            return true;
        };

        onOk = () => {
            if (!this.okEnabled()) {
                return false;
            }

            const projectStore = this.context;
            const command = this.props.command;

            if (!command) {
                this.props.onOk(
                    createObject<ZzxCommand>(
                        projectStore,
                        {
                            name: this.name.trim(),
                            code: this.code,
                            direction: this.direction,
                            description: this.description,
                            fields: this.fields.map(fieldValues) as any
                        },
                        ZzxCommand
                    )
                );
                return true;
            }

            projectStore.updateObject(command, {
                name: this.name.trim(),
                code: this.code,
                direction: this.direction,
                description: this.description
            });

            // 字段逐条对齐：已有的改、新的加、删掉的删
            const remaining = [...command.fields];

            for (const draft of this.fields) {
                const values = fieldValues(draft);

                if (draft.object && remaining.indexOf(draft.object) >= 0) {
                    remaining.splice(remaining.indexOf(draft.object), 1);
                    projectStore.updateObject(draft.object, values);
                } else {
                    projectStore.addObject(
                        command.fields,
                        createObject<ZzxCommandField>(
                            projectStore,
                            values,
                            ZzxCommandField
                        )
                    );
                }
            }

            for (const field of remaining) {
                projectStore.deleteObject(field);
            }

            this.props.onOk(command);
            return true;
        };

        renderFieldRow(field: FieldDraft, index: number) {
            return (
                <tr key={index}>
                    <td>
                        <input
                            className="form-control"
                            value={field.name}
                            onChange={event =>
                                this.updateField(index, {
                                    name: event.target.value
                                })
                            }
                        />
                    </td>
                    <td>
                        <select
                            className="form-select"
                            value={field.type}
                            onChange={event =>
                                this.updateField(index, {
                                    type: event.target.value
                                })
                            }
                        >
                            {ZZX_COMMAND_FIELD_TYPES.map(type => (
                                <option key={type} value={type}>
                                    {type}
                                </option>
                            ))}
                        </select>
                    </td>
                    <td className="text-center">
                        <input
                            type="checkbox"
                            className="form-check-input"
                            checked={field.bigEndian}
                            onChange={event =>
                                this.updateField(index, {
                                    bigEndian: event.target.checked
                                })
                            }
                        />
                    </td>
                    <td>
                        <select
                            className="form-select"
                            value={field.source}
                            onChange={event =>
                                this.updateField(index, {
                                    source: event.target.value
                                })
                            }
                        >
                            {ZZX_COMMAND_FIELD_SOURCES.map(source => (
                                <option key={source} value={source}>
                                    {zzxCommandFieldSourceLabel(source)}
                                </option>
                            ))}
                        </select>
                    </td>
                    <td>
                        {field.source == "variable" ? (
                            <select
                                className="form-select"
                                value={field.variable}
                                onChange={event =>
                                    this.updateField(index, {
                                        variable: event.target.value
                                    })
                                }
                            >
                                <option value="" />
                                {getZzxGlobalVariableNames(
                                    this.context.project
                                ).map(item => (
                                    <option
                                        key={item.id as string}
                                        value={item.id as string}
                                    >
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        ) : field.source == "const" ? (
                            <input
                                className="form-control"
                                value={field.value}
                                onChange={event =>
                                    this.updateField(index, {
                                        value: event.target.value
                                    })
                                }
                            />
                        ) : field.source == "widget" ? (
                            <select
                                className="form-select"
                                value={field.widget}
                                onChange={event =>
                                    this.updateField(index, {
                                        widget: event.target.value
                                    })
                                }
                            >
                                <option value="" />
                                {getZzxProjectWidgetNames(
                                    this.context.project
                                ).map(item => (
                                    <option
                                        key={item.id as string}
                                        value={item.id as string}
                                    >
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <span className="text-muted">
                                {zzxCommandFieldSourceLabel(field.source)}
                            </span>
                        )}
                    </td>
                    <td>
                        <IconAction
                            title={_("zzx.command.field.remove", "Remove field")}
                            icon="material:delete"
                            iconSize={16}
                            onClick={() => this.removeField(index)}
                        />
                    </td>
                </tr>
            );
        }

        render() {
            return (
                <Dialog
                    modal={true}
                    backdrop="static"
                    size="large"
                    title={
                        this.props.command
                            ? _("zzx.command.dialog.edit", "Edit command")
                            : _("zzx.command.dialog.add", "Add command")
                    }
                    okEnabled={this.okEnabled}
                    onOk={this.onOk}
                    onCancel={this.props.onCancel}
                >
                    <PropertyList>
                        <TextInputProperty
                            name={_("zzx.command.name", "Name")}
                            value={this.name}
                            onChange={action((value: string) => {
                                this.name = value;
                            })}
                        />
                        <NumberInputProperty
                            name={_("zzx.command.code", "Command code")}
                            value={this.code}
                            min={0}
                            max={ZZX_COMMAND_CODE_MAX}
                            onChange={action((value: number) => {
                                this.code = value;
                            })}
                        />
                        <SelectProperty
                            name={_("zzx.command.direction", "Direction")}
                            value={this.direction}
                            onChange={action((value: string) => {
                                this.direction = value;
                            })}
                        >
                            {ZZX_COMMAND_DIRECTIONS.map(direction => (
                                <option key={direction} value={direction}>
                                    {zzxCommandDirectionLabel(direction)}
                                </option>
                            ))}
                        </SelectProperty>
                        <TextInputProperty
                            name={_("zzx.command.description", "Description")}
                            value={this.description}
                            onChange={action((value: string) => {
                                this.description = value;
                            })}
                        />
                    </PropertyList>

                    <div className="d-flex align-items-center justify-content-between mt-3 mb-1">
                        <b>{_("zzx.command.fields", "Payload fields")}</b>
                        <IconAction
                            title={_("zzx.command.field.add", "Add field")}
                            icon="material:add"
                            iconSize={16}
                            onClick={this.addField}
                        />
                    </div>

                    <table className="table table-sm">
                        <thead>
                            <tr>
                                <th>{_("zzx.command.field.name", "Name")}</th>
                                <th>{_("zzx.command.field.type", "Type")}</th>
                                <th className="text-center">
                                    {_("zzx.command.field.bigEndian", "Big endian")}
                                </th>
                                <th>
                                    {_("zzx.command.field.source", "Source")}
                                </th>
                                <th>{_("zzx.command.field.value", "Value")}</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {this.fields.map((field, index) =>
                                this.renderFieldRow(field, index)
                            )}
                        </tbody>
                    </table>
                </Dialog>
            );
        }
    }
);

////////////////////////////////////////////////////////////////////////////////

export function showZzxCommandDialog(
    projectStore: ProjectStore,
    command: ZzxCommand | undefined,
    onOk: (command: ZzxCommand) => void,
    onCancel: () => void
) {
    showDialog(
        <ProjectContext.Provider value={projectStore}>
            <ZzxCommandDialog
                command={command}
                onOk={onOk}
                onCancel={onCancel}
            />
        </ProjectContext.Provider>
    );
}

/** 新建指令：取消时 reject(undefined)，addItem 会静默当作取消 */
export function showNewZzxCommandDialog(
    projectStore: ProjectStore
): Promise<ZzxCommand> {
    return new Promise<ZzxCommand>((resolve, reject) => {
        showZzxCommandDialog(projectStore, undefined, resolve, () => reject());
    });
}
