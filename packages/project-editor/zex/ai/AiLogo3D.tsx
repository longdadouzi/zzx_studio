import React from "react";

import type { ProjectStore } from "project-editor/store";

import { toggleAiWindow } from "./ai-chat-store";

////////////////////////////////////////////////////////////////////////////////
// 工具栏上的 AI 入口：一个可旋转的 3D 立方体 logo。
// 自己慢慢转，鼠标拖拽能转，点了打开 / 收起浮动对话窗口。
////////////////////////////////////////////////////////////////////////////////

const SIZE = 22;
const HALF = SIZE / 2;

/** 超过这个位移就算拖拽，不算点击 */
const DRAG_THRESHOLD = 4;

/** 自动旋转的角速度，度每帧 */
const SPIN_SPEED = 0.7;

/** logo 的两种格子色 */
const CYAN = "#00E5FF";
const BLUE = "#0066CC";

// 3×3 缺中间左一格，八个格子；null = 空位
const CELLS: (string | null)[] = [
    CYAN,
    BLUE,
    BLUE,
    null,
    CYAN,
    BLUE,
    BLUE,
    BLUE,
    BLUE
];

const CELL = 10;
const GAP = 2;

/** 品牌 logo：3×3 的八个方块，中间左格是空的 */
function LogoFace() {
    return (
        <svg viewBox={`0 0 ${CELL * 3 + GAP * 2} ${CELL * 3 + GAP * 2}`} width={SIZE} height={SIZE}>
            {CELLS.map((color, index) => {
                if (!color) {
                    return null;
                }
                const col = index % 3;
                const row = Math.floor(index / 3);
                return (
                    <rect
                        key={index}
                        x={col * (CELL + GAP)}
                        y={row * (CELL + GAP)}
                        width={CELL}
                        height={CELL}
                        fill={color}
                    />
                );
            })}
        </svg>
    );
}

const FACE_TRANSFORMS = [
    `translateZ(${HALF}px)`,
    `rotateY(180deg) translateZ(${HALF}px)`,
    `rotateY(90deg) translateZ(${HALF}px)`,
    `rotateY(-90deg) translateZ(${HALF}px)`,
    `rotateX(90deg) translateZ(${HALF}px)`,
    `rotateX(-90deg) translateZ(${HALF}px)`
];

export class ZexAiLogo extends React.Component<{ projectStore: ProjectStore }> {
    private cubeRef = React.createRef<HTMLDivElement>();
    private frame: any;
    private rx = -22;
    private ry = 28;
    private dragging = false;
    private moved = false;
    private lastX = 0;
    private lastY = 0;

    componentDidMount() {
        this.frame = requestAnimationFrame(this.tick);
    }

    componentWillUnmount() {
        if (this.frame) {
            cancelAnimationFrame(this.frame);
        }
    }

    tick = () => {
        if (!this.dragging) {
            this.ry = (this.ry + SPIN_SPEED) % 360;
        }
        this.applyTransform();
        this.frame = requestAnimationFrame(this.tick);
    };

    private applyTransform() {
        const cube = this.cubeRef.current;
        if (cube) {
            cube.style.transform = `rotateX(${this.rx}deg) rotateY(${this.ry}deg)`;
        }
    }

    onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        this.dragging = true;
        this.moved = false;
        this.lastX = event.clientX;
        this.lastY = event.clientY;
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!this.dragging) {
            return;
        }

        const dx = event.clientX - this.lastX;
        const dy = event.clientY - this.lastY;
        this.lastX = event.clientX;
        this.lastY = event.clientY;

        if (Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD) {
            this.moved = true;
        }

        this.ry = (this.ry + dx * 0.9) % 360;
        this.rx = Math.max(-80, Math.min(80, this.rx - dy * 0.9));
    };

    onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!this.dragging) {
            return;
        }
        this.dragging = false;
        event.currentTarget.releasePointerCapture(event.pointerId);

        if (!this.moved) {
            toggleAiWindow(this.props.projectStore);
        }
    };

    onPointerCancel = () => {
        this.dragging = false;
    };

    render() {
        return (
            <div
                className="EezStudio_ZexAiLogo"
                title="AI 助手（拖拽旋转，点击打开）"
                role="button"
                tabIndex={0}
                onPointerDown={this.onPointerDown}
                onPointerMove={this.onPointerMove}
                onPointerUp={this.onPointerUp}
                onPointerCancel={this.onPointerCancel}
                onKeyDown={event => {
                    if (event.key == "Enter" || event.key == " ") {
                        event.preventDefault();
                        toggleAiWindow(this.props.projectStore);
                    }
                }}
            >
                <div className="EezStudio_ZexAiLogo_Cube" ref={this.cubeRef}>
                    {FACE_TRANSFORMS.map((transform, index) => (
                        <div
                            key={index}
                            className="EezStudio_ZexAiLogo_Face"
                            style={{ transform }}
                        >
                            <LogoFace />
                        </div>
                    ))}
                </div>
            </div>
        );
    }
}
