/* 滚轮可见行数只允许奇数：偶数向下取整，最少 3 行 */

/** 可见行数归一化：钳到 [3,255] 内的奇数 */
export function clampVisibleRows(value: number): number {
    if (!isFinite(value)) {
        return 3;
    }

    let rows = Math.round(value);
    if (rows < 3) {
        return 3;
    }
    if (rows > 255) {
        rows = 255;
    }

    return rows % 2 === 0 ? rows - 1 : rows;
}
