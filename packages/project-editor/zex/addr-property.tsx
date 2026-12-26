import React from "react";
import { observer } from "mobx-react";

import { PropertyProps } from "project-editor/core/object";
import { zexFmtAddr } from "project-editor/zex/zex-addresses";

// 地址在属性面板里按 0x 十六进制只读显示
export const ZexAddrProperty = observer(
    class ZexAddrProperty extends React.Component<PropertyProps> {
        render() {
            const texts: string[] = [];

            for (const object of this.props.objects) {
                const addr = (object as any).addr;
                if (typeof addr !== "number") {
                    continue;
                }
                const text = zexFmtAddr(addr)!;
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
