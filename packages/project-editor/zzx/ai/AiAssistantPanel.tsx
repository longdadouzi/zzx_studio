import React from "react";

import { Icon } from "eez-studio-ui/icon";
import { Button } from "eez-studio-ui/button";
import { Loader } from "eez-studio-ui/loader";

import type { AiViewState } from "./ai-view-types";

////////////////////////////////////////////////////////////////////////////////
// AI 对话面板：只负责显示和收集输入，状态和动作都由外部给。
// 主窗口里的控制器通过 IPC 把状态推过来，命令再发回去。
////////////////////////////////////////////////////////////////////////////////

interface AiAssistantPanelProps {
    state: AiViewState;
    onSend: (text: string) => void;
    onCancel: () => void;
    onClear: () => void;
}

export class AiAssistantPanel extends React.Component<
    AiAssistantPanelProps,
    { inputValue: string }
> {
    private scrollRef = React.createRef<HTMLDivElement>();

    constructor(props: AiAssistantPanelProps) {
        super(props);
        this.state = { inputValue: "" };
    }

    componentDidUpdate(prevProps: AiAssistantPanelProps) {
        if (prevProps.state.entries.length != this.props.state.entries.length) {
            this.scrollToBottom();
        }
    }

    scrollToBottom() {
        setTimeout(() => {
            this.scrollRef.current?.scrollTo({
                top: this.scrollRef.current.scrollHeight
            });
        }, 0);
    }

    send = () => {
        const text = this.state.inputValue.trim();
        if (!text) {
            return;
        }
        this.setState({ inputValue: "" });
        this.props.onSend(text);
    };

    render() {
        const { state } = this.props;

        return (
            <div className="EezStudio_ZzxAiAssistant">
                <div className="EezStudio_ZzxAiAssistant_Header">
                    <Icon icon="material:smart_toy" size={16} />
                    <span>
                        AI 助手
                        {state.pageName ? ` · ${state.pageName}` : ""}
                    </span>
                    <div className="EezStudio_ZzxAiAssistant_HeaderActions">
                        <button
                            className="EezStudio_ZzxAiAssistant_IconButton"
                            title="清空本页对话"
                            onClick={this.props.onClear}
                        >
                            <Icon icon="material:delete_outline" size={15} />
                        </button>
                    </div>
                </div>

                {!state.providerUsable && (
                    <div className="EezStudio_ZzxAiAssistant_Warning">
                        {state.providerWarning ||
                            "读不到 CCSwitch 的模型配置（~/.claude/settings.json）"}
                    </div>
                )}

                <div
                    className="EezStudio_ZzxAiAssistant_Messages"
                    ref={this.scrollRef}
                >
                    {state.entries.length == 0 && (
                        <div className="EezStudio_ZzxAiAssistant_Empty">
                            描述你想要的效果，比如：{"\n"}
                            「在右上角放一个 Arc 表示温度，60 到 120 度，
                            下面配个 Button，点击发一条指令」
                        </div>
                    )}
                    {state.entries.map((entry, index) => (
                        <div
                            key={index}
                            className={
                                "EezStudio_ZzxAiAssistant_Message EezStudio_ZzxAiAssistant_Message_" +
                                entry.role +
                                (entry.isError
                                    ? " EezStudio_ZzxAiAssistant_Message_Error"
                                    : "")
                            }
                        >
                            {entry.role == "tool" && (
                                <div className="EezStudio_ZzxAiAssistant_ToolName">
                                    <Icon icon="material:build" size={12} />
                                    {entry.toolName}
                                </div>
                            )}
                            <div className="EezStudio_ZzxAiAssistant_MessageText">
                                {entry.text}
                            </div>
                        </div>
                    ))}
                    {state.isBusy && (
                        <div className="EezStudio_ZzxAiAssistant_Busy">
                            <Loader />
                            <span>思考中…</span>
                        </div>
                    )}
                </div>

                {state.errorText && (
                    <div className="EezStudio_ZzxAiAssistant_Error">
                        {state.errorText}
                    </div>
                )}

                <div className="EezStudio_ZzxAiAssistant_InputRow">
                    <textarea
                        className="EezStudio_ZzxAiAssistant_Input"
                        placeholder="描述你要的界面效果…"
                        value={this.state.inputValue}
                        disabled={state.isBusy}
                        onChange={e =>
                            this.setState({ inputValue: e.target.value })
                        }
                        onKeyDown={e => {
                            if (e.key == "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                this.send();
                            }
                        }}
                    />
                    {state.isBusy ? (
                        <Button
                            color="secondary"
                            size="small"
                            onClick={this.props.onCancel}
                        >
                            取消
                        </Button>
                    ) : (
                        <Button
                            color="primary"
                            size="small"
                            onClick={this.send}
                        >
                            发送
                        </Button>
                    )}
                </div>
            </div>
        );
    }
}
