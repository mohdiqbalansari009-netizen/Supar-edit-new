/**
 * Generates a crisp, high-resolution transparent PNG watermark for "deenwithiqbal".
 * Rendered at full internal opacity so CSS opacity (live preview) and FFmpeg
 * colorchannelmixer=aa=<opacity> (MP4 export) produce an identical visual result.
 */
export const WATERMARK_BRAND_NAME = 'deenwithiqbal';

let cachedDataUrl: string | null = null;

export function renderDeenwithiqbalWatermarkPng(): string {
  if (cachedDataUrl) {
    return cachedDataUrl;
  }

  const width = 640;
  const height = 144;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }

  ctx.clearRect(0, 0, width, height);

  // Subtle dark ambient shadow behind both mark and typography for legibility on bright/dark footage
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;

  // Minimalist geometric emblem on the left: subtle ring + crescent/play highlight
  const cx = 64;
  const cy = height / 2;
  const r = 34;

  const ringGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  ringGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  ringGrad.addColorStop(0.55, 'rgba(224, 242, 254, 0.94)');
  ringGrad.addColorStop(1, 'rgba(196, 181, 253, 0.92)');

  // Outer fine geometric ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = ringGrad;
  ctx.stroke();

  // Inner crescent arc (drawn cleanly without clipping bugs across Android browsers)
  ctx.beginPath();
  ctx.arc(cx - 2, cy, 17, 0.42 * Math.PI, 1.58 * Math.PI, false);
  ctx.arc(cx + 7, cy, 14, 1.46 * Math.PI, 0.54 * Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = ringGrad;
  ctx.fill();

  // Small four-point star accent next to crescent
  const sx = cx + 12;
  const sy = cy - 7;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 6.5);
  ctx.quadraticCurveTo(sx, sy, sx + 6.5, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy + 6.5);
  ctx.quadraticCurveTo(sx, sy, sx - 6.5, sy);
  ctx.quadraticCurveTo(sx, sy, sx, sy - 6.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();

  // Crisp professional wordmark: "deenwithiqbal"
  const textX = 118;
  const textY = height / 2 + 2;

  ctx.font = '600 58px "Outfit", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Hairline dark stroke for crispness over bright sky/white clothing
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(5, 6, 11, 0.58)';
  ctx.strokeText(WATERMARK_BRAND_NAME, textX, textY);

  const textGrad = ctx.createLinearGradient(textX, textY - 26, textX + 440, textY + 26);
  textGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  textGrad.addColorStop(0.7, 'rgba(241, 245, 249, 0.96)');
  textGrad.addColorStop(1, 'rgba(224, 242, 254, 0.95)');

  ctx.fillStyle = textGrad;
  ctx.fillText(WATERMARK_BRAND_NAME, textX, textY);

  // Subtle thin underline accent for polish
  const metrics = ctx.measureText(WATERMARK_BRAND_NAME);
  const lineWidth = Math.min(metrics.width, width - textX - 24);
  const accentGrad = ctx.createLinearGradient(textX, 0, textX + lineWidth, 0);
  accentGrad.addColorStop(0, 'rgba(139, 92, 246, 0.85)');
  accentGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.85)');
  accentGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

  ctx.shadowBlur = 0;
  ctx.fillStyle = accentGrad;
  ctx.fillRect(textX, textY + 33, lineWidth * 0.62, 3.5);

  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  cachedDataUrl = dataUrl;
  return dataUrl;
}
