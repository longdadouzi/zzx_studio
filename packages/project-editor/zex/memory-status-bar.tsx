import React from "react";
import { observer } from "mobx-react";
import { _ } from "eez-studio-shared/i18n";
import { ProjectContext } from "project-editor/project/context";
import { ProjectType } from "project-editor/project/project";
import { computeMemoryUsage } from "project-editor/zex/memory-usage";

////////////////////////////////////////////////////////////////////////////////
// 底部状态栏：Flash / RAM 两条进度条（用量按控件 + 动作实测值估算）
////////////////////////////////////////////////////////////////////////////////

function formatSize(bytes: number): string {
    if (bytes >= 1024 * 1024) {
        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }
    if (bytes >= 1024) {
        return (bytes / 1024).toFixed(1) + " KB";
    }
    return bytes + " B";
}

const UsageBar = observer(
    class UsageBar extends React.Component<{
        label: string;
        used: number;
        budget: number;
        hint?: string;
    }> {
        render() {
            const { label, used, budget, hint } = this.props;

            const containerStyle: React.CSSProperties = {
                display: "flex",
                alignItems: "center",
                gap: 6,
                marginRight: 16,
                fontSize: 11,
                whiteSpace: "nowrap"
            };

            // 没选型号：没有预算可比，只报用量
            if (budget <= 0) {
                return (
                    <div title={hint} style={containerStyle}>
                        <span style={{ opacity: 0.8 }}>{label}</span>
                        <span>{formatSize(used)}</span>
                    </div>
                );
            }

            const ratio = used / budget;
            const percent = Math.min(100, ratio * 100);
            const color =
                ratio > 1 ? "#e04040" : ratio > 0.8 ? "#e0a030" : "#3aa0d0";

            return (
                <div title={hint} style={containerStyle}>
                    <span style={{ opacity: 0.8 }}>{label}</span>
                    <div
                        style={{
                            width: 120,
                            height: 8,
                            backgroundColor: "rgba(128,128,128,0.25)",
                            borderRadius: 2,
                            overflow: "hidden"
                        }}
                    >
                        <div
                            style={{
                                width: percent + "%",
                                height: "100%",
                                backgroundColor: color
                            }}
                        />
                    </div>
                    <span style={{ color: ratio > 1 ? "#e04040" : undefined }}>
                        {formatSize(used)} / {formatSize(budget)}
                    </span>
                </div>
            );
        }
    }
);

export const ZexMemoryStatusBar = observer(
    class ZexMemoryStatusBar extends React.Component {
        static contextType = ProjectContext;
        declare context: React.ContextType<typeof ProjectContext>;

        render() {
            const project = this.context.project;
            if (
                !project ||
                project.settings?.general?.projectType !== ProjectType.ZEX
            ) {
                return null;
            }

            const usage = computeMemoryUsage(project);
            const noModel = usage.flashBudget <= 0 || usage.ramBudget <= 0;

            return (
                <div
                    style={{
                        display: "flex",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        height: 22,
                        paddingLeft: 8,
                        paddingRight: 8,
                        borderTop: "1px solid rgba(128,128,128,0.3)"
                    }}
                >
                    {noModel && (
                        <span
                            style={{
                                marginRight: 16,
                                fontSize: 11,
                                opacity: 0.7,
                                whiteSpace: "nowrap"
                            }}
                        >
                            {_("zex.memory.noModel", "No model")}
                        </span>
                    )}
                    <UsageBar
                        label={_("zex.memory.flash", "Flash")}
                        used={usage.flashUsed}
                        budget={usage.flashBudget}
                        hint={usage.modelName}
                    />
                    <UsageBar
                        label={_("zex.memory.ram", "RAM")}
                        used={usage.ramUsed}
                        budget={usage.ramBudget}
                        hint={usage.ramPageName}
                    />
                </div>
            );
        }
    }
);
