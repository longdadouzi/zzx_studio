import React from "react";
import { observer } from "mobx-react";
import { PropertyProps } from "project-editor/core/object";

////////////////////////////////////////////////////////////////////////////////

/** 版本框只收两位数字：非数字去掉、超长截断、不足补零 */
export function normalizeZzxVersionPart(value: any, fallback: string) {
    if (typeof value != "string") {
        return fallback;
    }
    const digits = value.replace(/\D/g, "").slice(0, 2);
    if (digits.length == 0) {
        return fallback;
    }
    return digits.padStart(2, "0");
}

////////////////////////////////////////////////////////////////////////////////

/** 两位数字输入框：只收数字，最多两位，失焦补零 */
export const ZzxVersionPartPropertyUI = observer(
    class ZzxVersionPartPropertyUI extends React.Component<PropertyProps> {
        get value(): string {
            const object = this.props.objects[0] as any;
            const value = object[this.props.propertyInfo.name];
            return typeof value == "string" ? value : "";
        }

        onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
            this.props.updateObject({
                [this.props.propertyInfo.name]: digits
            });
        };

        onBlur = () => {
            const normalized = normalizeZzxVersionPart(this.value, "00");
            if (normalized != this.value) {
                this.props.updateObject({
                    [this.props.propertyInfo.name]: normalized
                });
            }
        };

        render() {
            return (
                <input
                    type="text"
                    className="form-control"
                    inputMode="numeric"
                    maxLength={2}
                    readOnly={this.props.readOnly}
                    value={this.value}
                    onChange={this.onChange}
                    onBlur={this.onBlur}
                />
            );
        }
    }
);
