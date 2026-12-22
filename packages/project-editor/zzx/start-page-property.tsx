import React from "react";
import { observer } from "mobx-react";

import { PropertyProps } from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { updateObject } from "project-editor/store";

/** 启动页标记：勾上以后 .zzb 的初始页地址就用这一页的地址 */
export const ZzxStartPageProperty = observer(
    (props: PropertyProps) => {
        const page = props.objects[0] as any;

        if (!page) {
            return null;
        }

        const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const checked = e.target.checked;

            props.updateObject({ startPage: checked });

            /* 只有一个启动页：别的页的标记清掉 */
            if (checked) {
                try {
                    const project = ProjectEditor.getProject(page);
                    for (const other of project?.userPages || []) {
                        if (other !== page && other.startPage) {
                            updateObject(other, { startPage: false });
                        }
                    }
                } catch (err) {
                    /* 拿不到工程就算了 */
                }
            }
        };

        return (
            <label
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    cursor: "pointer"
                }}
            >
                <input
                    type="checkbox"
                    checked={!!page.startPage}
                    disabled={props.readOnly}
                    onChange={onChange}
                />
                <span>启动页</span>
            </label>
        );
    }
);
