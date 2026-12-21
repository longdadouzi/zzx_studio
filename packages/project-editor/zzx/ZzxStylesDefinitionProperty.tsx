import { humanize } from "eez-studio-shared/string";
import { _ } from "eez-studio-shared/i18n";
import { observer } from "mobx-react";
import { computed, makeObservable, runInAction } from "mobx";
import classNames from "classnames";
import { intersection } from "lodash";

import {
    getClassInfoLvglParts,
    IEezObject,
    PropertyInfo,
    PropertyProps,
    ZzxParts,
    getObjectPropertyDisplayName
} from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { Section } from "project-editor/store";
import React from "react";
import { ZzxStylesDefinition } from "project-editor/zzx/style-definition";
import {
    isZzxStylePropertyVisible,
    hasZzxStylePropertiesForPart,
    getLvglPropertiesForPropertyPanel,
    ZzxPropertiesGroup,
    ZzxPropertyInfo,
    PropertyValueHolder
} from "project-editor/zzx/style-catalog";
import { getStylePropDefaultValue } from "project-editor/zzx/style-helper";
import { ProjectContext } from "project-editor/project/context";
import { Icon } from "eez-studio-ui/icon";
import {
    ZzxPageRuntime,
    ZzxStylesEditorRuntime
} from "project-editor/zzx/page-runtime";
import { ITreeNode, Tree } from "eez-studio-ui/tree";
import { Checkbox } from "project-editor/ui-components/PropertyGrid/Checkbox";
import { getStyleStatesForPart } from "project-editor/zzx/lvgl-constants";
import { isZzxWidget } from "project-editor/zzx/zzx-family";

type TreeNodeData =
    | {
          part: ZzxParts;
          state: string;
      }
    | undefined;

// 当前对象的控件类名：控件取自身的 type，样式取它适用的控件类型
function getWidgetType(object: IEezObject | undefined): string | undefined {
    if (!object) {
        return undefined;
    }
    if (isZzxWidget(object)) {
        return (object as any).type;
    }
    if (object instanceof ProjectEditor.ZzxStyleClass) {
        return (object as any).forWidgetType;
    }
    return undefined;
}

// 部件在这个控件下没有任何可设属性就不算部件（SCROLLBAR 之类），面板回落到 MAIN
function getEffectiveParts(
    object: IEezObject | undefined,
    widgetType: string | undefined
) {
    return object
        ? getClassInfoLvglParts(object).filter(part =>
              hasZzxStylePropertiesForPart(widgetType, part)
          )
        : [];
}

export const ZzxStylesDefinitionProperty = observer(
    class ZzxStylesDefinitionProperty extends React.Component<PropertyProps> {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        constructor(props: any) {
            super(props);

            makeObservable(this, {
                lvglPart: computed,
                lvglState: computed
            });
        }

        componentDidMount() {
            this.resetStyleTabs();
        }

        componentDidUpdate(prevProps: PropertyProps) {
            const prevId = this.objectIdOf(prevProps.objects);
            const curId = this.objectIdOf(this.props.objects);
            if (prevId !== curId) {
                this.resetStyleTabs();
            }
        }

        private objectIdOf(objects: any) {
            const first = objects?.[0];
            if (!first) return undefined;
            return Array.isArray(first) ? first[0]?.objID : first.objID;
        }

        // 样式页签跟着控件走：不在默认状态就回默认，否则属性会写进不生效的状态组
        private resetStyleTabs() {
            const store = this.context.uiStateStore;
            if (store.lvglPart !== "MAIN" || store.lvglState !== "DEFAULT") {
                runInAction(() => {
                    store.lvglPart = "MAIN";
                    store.lvglState = "DEFAULT";
                });
            }
        }

        get lvglPart() {
            let part: ZzxParts | undefined =
                this.context.uiStateStore.lvglPart;

            if (part) {
                this.props.objects.forEach(object => {
                    const parts = getEffectiveParts(object, getWidgetType(object));
                    if (part && parts.indexOf(part) == -1) {
                        part = undefined;
                    }
                });
            }

            return part || "MAIN";
        }

        get lvglState() {
            return this.context.uiStateStore.lvglState;
        }

        isExpanded = (propertiesGroup: ZzxPropertiesGroup) => {
            return (
                this.context.uiStateStore.lvglExpandedPropertiesGroup.indexOf(
                    propertiesGroup.groupName
                ) != -1
            );
        };

        toggleExpanded = (propertiesGroup: ZzxPropertiesGroup) => {
            runInAction(() => {
                const i =
                    this.context.uiStateStore.lvglExpandedPropertiesGroup.indexOf(
                        propertiesGroup.groupName
                    );
                if (i == -1) {
                    this.context.uiStateStore.lvglExpandedPropertiesGroup.push(
                        propertiesGroup.groupName
                    );
                } else {
                    this.context.uiStateStore.lvglExpandedPropertiesGroup.splice(
                        i,
                        1
                    );
                }
            });
        };

        render() {
            const projectStore = ProjectEditor.getProject(
                this.props.objects[0]
            )._store;

            const stylesDefinitions = this.props.objects.map(
                widget =>
                    (widget as any)[
                        this.props.propertyInfo.name
                    ] as ZzxStylesDefinition
            );

            let runtime: ZzxPageRuntime | undefined;
            {
                const object = this.props.objects[0];
                if (isZzxWidget(object)) {
                    const page = ProjectEditor.getPage(object);
                    runtime = page && page._lvglRuntime;
                } else if (object instanceof ProjectEditor.ZzxStyleClass) {
                    runtime = projectStore.project.lvglStyles.lvglRuntime;
                }
            }

            const part = this.lvglPart;
            const state = this.lvglState;

            const widgetType = getWidgetType(this.props.objects[0]);

            const propertiesGroups = getLvglPropertiesForPropertyPanel()
                .map(propertiesGroup => ({
                    propertiesGroup,
                    properties: propertiesGroup.properties.filter(propertyInfo =>
                        isZzxStylePropertyVisible(
                            propertyInfo,
                            widgetType,
                            part
                        )
                    )
                }))
                .filter(item => item.properties.length > 0);

            return (
                <div className="EezStudio_LVGLStylesDefinition">
                    <div>
                        <ZzxStylesDefinitionTree
                            stylesDefinitions={stylesDefinitions}
                            {...this.props}
                        />
                    </div>
                    <div>
                        {propertiesGroups.map(item => {
                            const propertiesGroup = item.propertiesGroup;
                            const expanded = this.isExpanded(propertiesGroup);

                            const numModifications =
                                getNumModificationsForPropertiesGroup(
                                    this.props.objects,
                                    this.props.propertyInfo,
                                    part,
                                    state,
                                    propertiesGroup
                                );

                            return (
                                <div
                                    key={propertiesGroup.groupName}
                                    className="EezStudio_LVGLStylesDefinition_GroupContainer"
                                >
                                    <div
                                        className={classNames(
                                            "EezStudio_LVGLStylesDefinition_GroupName",
                                            {
                                                collapsed: !expanded,
                                                modified: numModifications > 0,
                                                inError:
                                                    stylesDefinitions.length ===
                                                        1 &&
                                                    isPropertyInError(
                                                        stylesDefinitions[0],
                                                        part,
                                                        state,
                                                        item.properties
                                                    )
                                            }
                                        )}
                                        onClick={() =>
                                            this.toggleExpanded(propertiesGroup)
                                        }
                                    >
                                        <Icon
                                            icon={
                                                expanded
                                                    ? "material:keyboard_arrow_down"
                                                    : "material:keyboard_arrow_right"
                                            }
                                            size={18}
                                            className="triangle"
                                        />
                                        {propertiesGroup.groupName}
                                        {numModifications > 0
                                            ? ` (${numModifications})`
                                            : ""}
                                    </div>

                                    {expanded && (
                                        <ZzxStylesDefinitionGroupProperties
                                            objects={this.props.objects}
                                            propertiesGroup={propertiesGroup}
                                            properties={item.properties}
                                            stylesDefinitions={
                                                stylesDefinitions
                                            }
                                            part={part}
                                            state={state}
                                            runtime={
                                                runtime as ZzxStylesEditorRuntime
                                            }
                                            readOnly={this.props.readOnly}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
        }
    }
);

export const ZzxStylesDefinitionTree = observer(
    class ZzxStylesDefinitionTree extends React.Component<
        { stylesDefinitions: ZzxStylesDefinition[] } & PropertyProps
    > {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        constructor(props: any) {
            super(props);

            makeObservable(this, {
                lvglPart: computed,
                lvglState: computed
            });
        }

        get lvglPart() {
            let part: ZzxParts | undefined =
                this.context.uiStateStore.lvglPart;

            if (part) {
                this.props.objects.forEach(object => {
                    const parts = getEffectiveParts(object, getWidgetType(object));
                    if (part && parts.indexOf(part) == -1) {
                        part = undefined;
                    }
                });
            }

            return part || "MAIN";
        }

        get lvglState() {
            return this.context.uiStateStore.lvglState;
        }

        getNumModificationsForPart(part: ZzxParts) {
            let result = 0;

            for (const state of getStyleStatesForPart(part)) {
                for (const propertiesGroup of getLvglPropertiesForPropertyPanel()) {
                    result += getNumModificationsForPropertiesGroup(
                        this.props.objects,
                        this.props.propertyInfo,
                        part,
                        state,
                        propertiesGroup
                    );
                }
            }
            return result;
        }

        getNumModificationsForPartAndState(part: ZzxParts, state: string) {
            let result = 0;
            for (const propertiesGroup of getLvglPropertiesForPropertyPanel()) {
                result += getNumModificationsForPropertiesGroup(
                    this.props.objects,
                    this.props.propertyInfo,
                    part,
                    state,
                    propertiesGroup
                );
            }
            return result;
        }

        get rootNode(): ITreeNode<TreeNodeData> {
            let parts: ZzxParts[] | undefined;

            this.props.objects.forEach(widget => {
                const widgetParts = getEffectiveParts(widget, getWidgetType(widget));

                if (parts == undefined) {
                    parts = widgetParts;
                } else {
                    parts = intersection(parts, widgetParts);
                }
            });

            let totalModifications: number = 0;
            parts?.forEach(part => {
                totalModifications += this.getNumModificationsForPart(part);
            });

            return {
                id: "root",
                label: _("lvgl.root"),
                children: parts
                    ? [
                          ...(totalModifications > 0 ? [{
                            id: "_totalModifications",
                            label: (
                                <span className="EezStudio_LVGLStyle_PartLabel">
                                    {`${_("lvgl.changed")} (${totalModifications})`}
                                </span>
                            ),
                            children: [],
                            selected: false,
                            expanded: false,
                            className: classNames("part", {
                                modified: totalModifications > 0
                            })
                          }] : []),
                          ...parts.map(part => {
                              const numModifications =
                                  this.getNumModificationsForPart(part);

                              const partLabel = `${_(`lvgl.part.${part}`, humanize(part))} ${_("part")}`;

                              return {
                                  id: part,
                                  label: (
                                      <span
                                          className={classNames(
                                              "EezStudio_LVGLStyle_PartLabel",
                                              {
                                                  inError:
                                                      this.props
                                                          .stylesDefinitions
                                                          .length === 1 &&
                                                      isPropertyInError(
                                                          this.props
                                                              .stylesDefinitions[0],
                                                          part
                                                      )
                                              }
                                          )}
                                      >
                                          {numModifications == 0
                                              ? partLabel
                                              : `${partLabel} (${numModifications})`}
                                      </span>
                                  ),
                                  children: getStyleStatesForPart(part).map(state => {
                                      const numModifications =
                                          this.getNumModificationsForPartAndState(
                                              part,
                                              state
                                          );
                                      return {
                                          id: state,
                                          label: (
                                              <span
                                                  className={classNames(
                                                      "EezStudio_LVGLStyle_StateLabel",
                                                      {
                                                          inError:
                                                              this.props
                                                                  .stylesDefinitions
                                                                  .length ===
                                                                  1 &&
                                                              isPropertyInError(
                                                                  this.props
                                                                      .stylesDefinitions[0],
                                                                  part,
                                                                  state
                                                              )
                                                      }
                                                  )}
                                              >
                                                  {numModifications == 0
                                                      ? _(`lvgl.state.${state}`, state)
                                                      : `${_(`lvgl.state.${state}`, state)} (${numModifications})`}
                                              </span>
                                          ),
                                          children: [],
                                          selected:
                                              this.lvglPart == part &&
                                              this.lvglState == state,
                                          expanded: false,
                                          data: { part, state },
                                          className: classNames("state", {
                                              modified: numModifications > 0
                                          })
                                      };
                                  }),
                                  selected: false,
                                  expanded: true,
                                  className: classNames("part", {
                                      modified: numModifications > 0
                                  })
                              };
                          })
                      ]
                    : [],
                selected: false,
                expanded: true,
                className: classNames("part", {
                    modified: totalModifications > 0
                })
            };
        }

        selectNode = (node: ITreeNode<TreeNodeData>) => {
            const treeNodeData = node.data;
            if (treeNodeData != undefined) {
                runInAction(() => {
                    this.context.uiStateStore.lvglPart = treeNodeData.part;
                    this.context.uiStateStore.lvglState = treeNodeData.state;
                });
            }
        };

        render() {
            return (
                <Tree
                    showOnlyChildren={true}
                    rootNode={this.rootNode}
                    selectNode={this.selectNode}
                    collapsable={true}
                    rowPadding={5}
                ></Tree>
            );
        }
    }
);

export const ZzxStylesDefinitionGroupProperties = observer(
    class GroupProperties extends React.Component<{
        objects: IEezObject[];
        propertiesGroup: ZzxPropertiesGroup;
        properties: ZzxPropertyInfo[];
        stylesDefinitions: ZzxStylesDefinition[];
        part: ZzxParts;
        state: string;
        runtime: ZzxStylesEditorRuntime;
        readOnly: boolean;
    }> {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        render() {
            const {
                objects,
                propertiesGroup,
                properties,
                stylesDefinitions,
                part,
                state,
                readOnly,
                runtime
            } = this.props;

            return (
                <div className="EezStudio_LVGLStylesDefinition_GroupProperties">
                    {properties.map(propertyInfo => {
                        let definedValues = stylesDefinitions.map(
                            stylesDefinition =>
                                stylesDefinition.getPropertyValue(
                                    propertyInfo,
                                    part,
                                    state
                                )
                        );

                        let numDefined = 0;
                        let numUndefined = 0;
                        definedValues.forEach(definedValue => {
                            if (definedValue !== undefined) {
                                numDefined++;
                            } else {
                                numUndefined++;
                            }
                        });

                        let checkboxState =
                            numDefined == 0
                                ? false
                                : numUndefined == 0
                                ? true
                                : undefined;

                        const values: any[] = definedValues.map(
                            (definedValue, i) => {
                                const object = objects[i];

                                let lvglObj: number | undefined;

                                if (
                                    isZzxWidget(object)
                                ) {
                                    lvglObj = object._lvglObj;
                                } else if (
                                    object instanceof
                                    ProjectEditor.ZzxStyleClass
                                ) {
                                    lvglObj = runtime?.getLvglObj(object);
                                }

                                return definedValue !== undefined
                                    ? definedValue
                                    : getStylePropDefaultValue(
                                          this.context.project,
                                          runtime,
                                          lvglObj,
                                          part,
                                          state,
                                          propertyInfo,
                                          getWidgetType(object)
                                      );
                            }
                        );

                        const propertyObjects = values.map(
                            value =>
                                new PropertyValueHolder(
                                    this.context,
                                    propertyInfo.name,
                                    value
                                )
                        );

                        const propertyName = getObjectPropertyDisplayName(
                            propertyObjects[0],
                            propertyInfo
                        );

                        let propertyNameShort;
                        let groupName = propertiesGroup.groupName.trim().toLowerCase();
                        if (groupName == "background") {
                            groupName = "bg";
                        } else if (groupName == "padding") {
                            groupName = "pad";
                        }
                        if (propertyName.toLowerCase().startsWith(groupName + " ")) {
                            // Remove group name prefix from property name
                            propertyNameShort = propertyName
                                .substring(groupName.length )
                                .trim();
                        } else {
                            propertyNameShort = propertyName;
                        }

                        return (
                            <div
                                key={propertyInfo.name}
                                className={classNames(
                                    "EezStudio_LVGLStylesDefinition_Property",
                                    {
                                        inError:
                                            stylesDefinitions.length ===
                                                1 &&
                                            isPropertyInError(
                                                stylesDefinitions[0],
                                                part,
                                                state,
                                                [propertyInfo]
                                            )
                                    }
                                )}
                            >
                                <div className="EezStudio_LVGLStylesDefinition_Name for-check">
                                    <label className="form-check-label">
                                        <Checkbox
                                            state={checkboxState}
                                            onChange={checked => {
                                                this.context.undoManager.setCombineCommands(
                                                    true
                                                );

                                                if (checked) {
                                                    stylesDefinitions.forEach(
                                                        (
                                                            stylesDefinition,
                                                            i
                                                        ) => {
                                                            if (
                                                                definedValues[
                                                                    i
                                                                ] ===
                                                                undefined
                                                            ) {
                                                                this.context.updateObject(
                                                                    stylesDefinition,
                                                                    {
                                                                        definition:
                                                                            stylesDefinition.addPropertyToDefinition(
                                                                                propertyInfo,
                                                                                part,
                                                                                state,
                                                                                values[
                                                                                    i
                                                                                ]
                                                                            )
                                                                    }
                                                                );
                                                            }
                                                        }
                                                    );
                                                } else {
                                                    stylesDefinitions.forEach(
                                                        (
                                                            stylesDefinition,
                                                            i
                                                        ) => {
                                                            this.context.updateObject(
                                                                stylesDefinition,
                                                                {
                                                                    definition:
                                                                        stylesDefinition.removePropertyFromDefinition(
                                                                            propertyInfo,
                                                                            part,
                                                                            state
                                                                        )
                                                                }
                                                            );
                                                        }
                                                    );
                                                }
                                                this.context.undoManager.setCombineCommands(
                                                    false
                                                );
                                            }}
                                            readOnly={readOnly}
                                        />
                                        <span title={propertyName}>
                                            {" " + propertyNameShort}
                                        </span>
                                    </label>
                                </div>
                                <div className="EezStudio_LVGLStylesDefinition_Value">
                                    <ProjectEditor.Property
                                        propertyInfo={propertyInfo}
                                        objects={propertyObjects}
                                        updateObject={(
                                            propertyValues: Object
                                        ) => {
                                            let newPropertyValue = (
                                                propertyValues as any
                                            )[propertyInfo.name];

                                            stylesDefinitions.forEach(
                                                (stylesDefinition, i) => {
                                                    this.context.updateObject(
                                                        stylesDefinition,
                                                        {
                                                            definition:
                                                                stylesDefinition.addPropertyToDefinition(
                                                                    propertyInfo,
                                                                    part,
                                                                    state,
                                                                    newPropertyValue
                                                                )
                                                        }
                                                    );
                                                }
                                            );
                                        }}
                                        readOnly={
                                            readOnly ||
                                            checkboxState !== true
                                        }
                                        onClick={() => {
                                            if (!checkboxState) {
                                                this.context.undoManager.setCombineCommands(
                                                    true
                                                );

                                                stylesDefinitions.forEach(
                                                    (
                                                        stylesDefinition,
                                                        i
                                                    ) => {
                                                        if (
                                                            definedValues[
                                                                i
                                                            ] === undefined
                                                        ) {
                                                            this.context.updateObject(
                                                                stylesDefinition,
                                                                {
                                                                    definition:
                                                                        stylesDefinition.addPropertyToDefinition(
                                                                            propertyInfo,
                                                                            part,
                                                                            state,
                                                                            values[
                                                                                i
                                                                            ]
                                                                        )
                                                                }
                                                            );
                                                        }
                                                    }
                                                );

                                                this.context.undoManager.setCombineCommands(
                                                    false
                                                );
                                            }
                                        }}
                                    />
                                </div>
                            </div>
                        );
                        })}
                </div>
            );
        }
    }
);
function getNumModificationsForPropertiesGroup(
    objects: IEezObject[],
    propertyInfo: PropertyInfo,
    part: ZzxParts,
    state: string,
    propertiesGroup: ZzxPropertiesGroup
) {
    let result = 0;

    const stylesDefinitions = objects.map(
        widget => (widget as any)[propertyInfo.name] as ZzxStylesDefinition
    );

    const widgetType = getWidgetType(objects[0]);

    for (const propertyInfo of propertiesGroup.properties) {
        if (!isZzxStylePropertyVisible(propertyInfo, widgetType, part)) {
            continue;
        }

        let definedValues = stylesDefinitions.map(stylesDefinition =>
            stylesDefinition.getPropertyValue(propertyInfo, part, state)
        );

        let numDefined = 0;
        let numUndefined = 0;
        definedValues.forEach(definedValue => {
            if (definedValue !== undefined) {
                numDefined++;
            } else {
                numUndefined++;
            }
        });

        let checkboxState =
            numDefined == 0 ? false : numUndefined == 0 ? true : undefined;

        if (checkboxState !== false) {
            result++;
        }
    }
    return result;
}

function isPropertyInError(
    stylesDefinition: ZzxStylesDefinition,
    part: ZzxParts,
    state?: string,
    propertyInfoArray?: ZzxPropertyInfo[]
) {
    return ProjectEditor.getProjectStore(stylesDefinition)
        .outputSectionsStore.getSection(Section.CHECKS)
        .messages.isLVGLStylePropertyInError(
            stylesDefinition,
            part,
            state,
            propertyInfoArray
        );
}
