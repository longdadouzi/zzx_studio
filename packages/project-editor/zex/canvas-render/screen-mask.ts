import { zexModelById } from "project-editor/zex/model-catalog";

////////////////////////////////////////////////////////////////////////////////
// 圆屏遮罩：画布上把屏外、圆外和底部被裁掉的那一截盖掉，提示这部分屏上看不到
////////////////////////////////////////////////////////////////////////////////

const MASK_FILL = "rgba(0, 0, 0, 0.55)";
const MASK_EDGE = "rgba(255, 96, 96, 0.9)";

export function drawScreenMask(
    ctx: CanvasRenderingContext2D,
    pageRect: { x: number; y: number; w: number; h: number },
    modelId: string | undefined,
    circularDisplay: boolean
) {
    if (!modelId) {
        return;
    }

    const model = zexModelById(modelId);
    if (!model) {
        return;
    }

    const { x, y } = pageRect;

    // 屏的画布尺寸以型号为准；页面比它大时，屏外那一片也要盖掉
    const w = Math.min(model.width, pageRect.w);
    const h = Math.min(model.height, pageRect.h);
    const visibleH = Math.min(model.visibleHeight, h);
    const hasCrop = visibleH < h;
    const outside = pageRect.w > w || pageRect.h > h;
    // 画布自己已经按圆形裁剪（圆形屏幕开关）时不再叠一层圆，否则边缘会出锯齿
    const roundMask = model.round && !circularDisplay;

    if (!roundMask && !hasCrop && !outside) {
        return;
    }

    ctx.save();

    if (outside) {
        ctx.beginPath();
        ctx.rect(x, y, pageRect.w, pageRect.h);
        ctx.rect(x, y, w, h);
        ctx.fillStyle = MASK_FILL;
        ctx.fill("evenodd");
    }

    if (roundMask) {
        // 圆内接在整块画布上，底部被裁的那一截由下面的裁剪线盖掉
        const r = Math.min(w, h) / 2;
        const cx = x + w / 2;
        const cy = y + h / 2;

        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, visibleH);
        ctx.clip();

        ctx.beginPath();
        ctx.rect(x, y, w, visibleH);
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = MASK_FILL;
        ctx.fill("evenodd");
        ctx.restore();
    }

    if (hasCrop) {
        // 底部被裁掉的那一截：整条盖掉，并在裁剪线上画一道提示线
        ctx.fillStyle = MASK_FILL;
        ctx.fillRect(x, y + visibleH, w, h - visibleH);

        ctx.beginPath();
        ctx.moveTo(x, y + visibleH);
        ctx.lineTo(x + w, y + visibleH);
        ctx.strokeStyle = MASK_EDGE;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
    }

    ctx.restore();
}
