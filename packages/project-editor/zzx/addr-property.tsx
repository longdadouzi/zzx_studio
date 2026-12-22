import React from "react";
import { observer } from "mobx-react";

import { PropertyProps } from "project-editor/core/object";
import { zzxFmtAddr } from "project-editor/zzx/zzx-addresses";

// 地址在属性面板里按 0x 十六进制只读显示
export const ZzxAddrProperty = observer(
    class ZzxAddrProperty extends React.Component<PropertyProps> {
        render() {
            const texts: string[] = [];

            for (const object of this.props.objects) {
                const addr = (object as any).addr;
                if (typeof addr !== "number") {
                    continue;
                }
                const text = zzxFmtAddr(addr)!;
                if (texts.indexOf(text) < 0) {
                    texts.push(text);
                }
            }

            return (
                <div style={{ width: "100%" }}>
                    <input
                        type="text"
                        className="form-control"
                        value={texts.join(", ")}
                        readOnly={true}
                    />
                </div>
            );
        }
    }
);
