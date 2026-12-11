import React from "react";
import { computed, makeObservable } from "mobx";
import { observer } from "mobx-react";

import { ProjectContext } from "project-editor/project/context";
import { EezObject, getParent, IEezObject } from "project-editor/core/object";
import {
    EezValueObject,
    getAncestorOfType,
    getClassInfo,
    getLabel,
    getObjectIcon,
    isObjectExists
} from "project-editor/store";
import { PropertyGrid } from "project-editor/ui-components/PropertyGrid";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { Settings } from "../project";
import { Icon } from "eez-studio-ui/icon";

export const PropertiesPanel = observer(
    class PropertiesPanel extends React.Component {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        bodyRef = React.createRef<HTMLDivElement>();
        lastObjectsKey: string | undefined;

        constructor(props: { readOnly?: boolean }) {
            super(props);

            makeObservable(this, {
                objects: computed
            });
        }

        get objects() {
            return this.context.navigationStore.propertyGridObjects
                .filter(
                    object =>
                        object != undefined &&
                        !getAncestorOfType(object, Settings.classInfo)
                )
                .filter(object => isObjectExists(object));
        }

        getObjectsKey(objects: IEezObject[]): string | undefined {
            if (objects.length === 0) {
                return undefined;
            }
            return objects
                .map(obj => {
                    let object = obj;
                    if (object instanceof EezValueObject) {
                        object = getParent(object);
                    }
                    return (object as EezObject).objID;
                })
                .join(",");
        }

        onScroll = () => {
            if (this.lastObjectsKey && this.bodyRef.current) {
                this.context.uiStateStore.setPropertiesPanelScrollPosition(
                    this.lastObjectsKey,
                    this.bodyRef.current.scrollTop
                );
            }
        };

        restoreScrollPosition() {
            const objects = this.objects;
            const currentObjID = this.getObjectsKey(objects);

            if (currentObjID !== this.lastObjectsKey) {
                this.lastObjectsKey = currentObjID;

                // Restore scroll position for the new object
                if (currentObjID && this.bodyRef.current) {
                    const savedScrollTop =
                        this.context.uiStateStore.getPropertiesPanelScrollPosition(
                            currentObjID
                        );
                    if (savedScrollTop !== undefined) {
                        this.bodyRef.current.scrollTop = savedScrollTop;
                    } else {
                        this.bodyRef.current.scrollTop = 0;
                    }
                }
            }
        }

        componentDidMount() {
            this.restoreScrollPosition();
        }

        componentDidUpdate() {
            this.restoreScrollPosition();
        }

        render() {
            this.context.lastRevision;

            let title;

            const objects = this.objects;

            let icon = null;

            if (objects.length == 0) {
                title = "Nothing selected";
            } else if (objects.length == 1) {
                let object = objects[0];
                if (object instanceof EezValueObject) {
                    object = getParent(object);
                }

                icon = getObjectIcon(object);
                title = getPropertiesPanelLabel(object);
            } else {
                title = "Multiple objects selected";
            }

            // if LVGL/ZZX project show properties for both Page object and Screen widget object
            let secondObject;
            if (
                objects.length == 1 &&
                objects[0] instanceof ProjectEditor.PageClass &&
                (this.context.projectTypeTraits.isLVGL || this.context.projectTypeTraits.isZZX)
            ) {
                secondObject = objects[0].lvglScreenWidget;
            }

            return (
                <div className="EezStudio_PropertiesPanel">
                    <div className="EezStudio_PropertiesPanel_Header">
                        {typeof icon === "string" ? <Icon icon={icon} /> : icon}
                        {title}
                    </div>
                    <div
                        className="EezStudio_PropertiesPanel_Body"
                        ref={this.bodyRef}
                        onScroll={this.onScroll}
                    >
                        <ErrorBoundary>
                            <PropertyGrid
                                objects={objects}
                                readOnly={!!this.context.runtime}
                            />
                        </ErrorBoundary>
                        {secondObject && (
                            <div style={{ marginTop: 10 }}>
                                <ErrorBoundary>
                                    <PropertyGrid
                                        objects={[secondObject]}
                                        readOnly={!!this.context.runtime}
                                    />
                                </ErrorBoundary>
                            </div>
                        )}
                    </div>
                </div>
            );
        }
    }
);

/**
 * 临时错误边界组件，帮助调试属性面板渲染错误。
 * 当 PropertiesPanel 内任何子组件渲染出错时，会显示具体错误信息，
 * 而不是整个面板消失。这样我们能清楚知道是哪个属性/组件导致的问题。
 */
class ErrorBoundary extends React.Component<
    { children?: React.ReactNode },
    { hasError: boolean; errorMessage: string }
> {
    constructor(props: {}) {
        super(props);
        this.state = { hasError: false, errorMessage: "" };
    }

    static getDerivedStateFromError(error: any) {
        return {
            hasError: true,
            errorMessage:
                (error?.message ||
                    String(error) ||
                    "Unknown error") +
                (error?.stack ? "\n" + error.stack : "")
        };
    }

    componentDidCatch(error: any, info: any) {
        console.error("[PropertiesPanel Error]", error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div
                    style={{
                        padding: 12,
                        color: "#d32f2f",
                        background: "#ffebee",
                        borderRadius: 4,
                        fontFamily: "monospace",
                        fontSize: 12,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-all"
                    }}
                >
                    <strong>Error rendering component:</strong>
                    {"\n"}
                    {this.state.errorMessage}
                </div>
            );
        }
        return this.props.children;
    }
}

function getPropertiesPanelLabel(object: IEezObject) {
    const classInfo = getClassInfo(object);
    if (classInfo.propertiesPanelLabel) {
        return classInfo.propertiesPanelLabel(object);
    }
    return getLabel(object);
}
