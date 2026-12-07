export interface CanvasThumbnailOptions {
  templateIndex: 0 | 1 | 2;
  headline: string;
  subheadline: string;
  kicker: string;
  palette: [string, string, string];
  frameDataUrl?: string | null;
  seedOffset?: number;
}

export const PRESET_PALETTES: Array<{ name: string; colors: [string, string, string] }> = [
  { name: 'Cobalt Violet', colors: ['#070914', '#6d28d9', '#2563eb'] },
  { name: 'Indigo Cyan', colors: ['#060a14', '#4f46e5', '#0284c7'] },
  { name: 'Obsidian Gold', colors: ['#0a090d', '#9333ea', '#d97706'] },
  { name: 'Midnight Crimson', colors: ['#0b070e', '#be123c', '#6366f1'] },
  { name: 'Deep Emerald', colors: ['#060d0e', '#0f766e', '#3b82f6'] },
];

const CANVAS_W = 1080;
const CANVAS_H = 1920;

function isRtlText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        current = remaining;
        break;
      }
    }
  }
  lines.push(current);

  // Trim trailing line with ellipsis if still overflowing
  const lastIdx = lines.length - 1;
  while (lines[lastIdx] && ctx.measureText(lines[lastIdx]).width > maxWidth && lines[lastIdx].length > 4) {
    lines[lastIdx] = `${lines[lastIdx].slice(0, -2)}…`;
  }
  return lines.slice(0, maxLines);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const imgRatio = img.width / img.height;
  const targetRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > targetRatio) {
    sw = img.height * targetRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / targetRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderThumbnailCanvas(
  canvas: HTMLCanvasElement,
  options: CanvasThumbnailOptions,
): Promise<void> {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const [bgDark, primaryAccent, secondaryAccent] = options.palette;
  const seed = options.seedOffset ?? 0;
  const img = options.frameDataUrl ? await loadImage(options.frameDataUrl) : null;
  const rtl = isRtlText(options.headline) || isRtlText(options.subheadline);

  ctx.save();
  ctx.direction = rtl ? 'rtl' : 'ltr';

  // Base Obsidian Background
  ctx.fillStyle = bgDark;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle architectural lighting gradients
  const glowX1 = ((seed * 173 + 220) % 700) + 180;
  const glowY1 = ((seed * 251 + 260) % 500) + 150;
  const rad1 = ctx.createRadialGradient(glowX1, glowY1, 40, glowX1, glowY1, 780);
  rad1.addColorStop(0, `${primaryAccent}90`);
  rad1.addColorStop(0.55, `${primaryAccent}22`);
  rad1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad1;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const glowX2 = CANVAS_W - glowX1 * 0.7;
  const glowY2 = CANVAS_H - 360;
  const rad2 = ctx.createRadialGradient(glowX2, glowY2, 30, glowX2, glowY2, 720);
  rad2.addColorStop(0, `${secondaryAccent}88`);
  rad2.addColorStop(0.55, `${secondaryAccent}1e`);
  rad2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad2;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle geometric grid lines for studio depth
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let x = 90; x < CANVAS_W; x += 180) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_H);
    ctx.stroke();
  }
  for (let y = 120; y < CANVAS_H; y += 180) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_W, y);
    ctx.stroke();
  }

  if (options.templateIndex === 0) {
    // TEMPLATE 0: Cinematic Rim Spotlight (Full-bleed + heavy editorial lower scrim)
    if (img) {
      drawCoverImage(ctx, img, 0, 0, CANVAS_W, CANVAS_H);
      const topScrim = ctx.createLinearGradient(0, 0, 0, 520);
      topScrim.addColorStop(0, 'rgba(5,6,12,0.82)');
      topScrim.addColorStop(1, 'rgba(5,6,12,0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, CANVAS_W, 520);

      const bottomScrim = ctx.createLinearGradient(0, 860, 0, CANVAS_H);
      bottomScrim.addColorStop(0, 'rgba(5,6,12,0)');
      bottomScrim.addColorStop(0.38, 'rgba(5,6,12,0.78)');
      bottomScrim.addColorStop(0.75, 'rgba(5,6,12,0.94)');
      bottomScrim.addColorStop(1, 'rgba(5,6,12,0.98)');
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, 860, CANVAS_W, CANVAS_H - 860);
    } else {
      // Abstract cinematic studio lens rings
      ctx.strokeStyle = `${secondaryAccent}55`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CANVAS_W / 2, 680, 320, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `${primaryAccent}66`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(CANVAS_W / 2, 680, 220, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Top-left/right editorial kicker & horizontal hairline
    const padX = 88;
    const align = rtl ? 'right' : 'left';
    const anchorX = rtl ? CANVAS_W - padX : padX;

    ctx.textAlign = align;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 34px "Outfit", "Noto Sans Devanagari", sans-serif';
    ctx.fillText(options.kicker.slice(0, 32), anchorX, 148);

    const barGrad = ctx.createLinearGradient(padX, 0, padX + 260, 0);
    barGrad.addColorStop(0, primaryAccent);
    barGrad.addColorStop(1, secondaryAccent);
    ctx.fillStyle = barGrad;
    ctx.fillRect(rtl ? CANVAS_W - padX - 240 : padX, 174, 240, 7);

    // Main Headline in lower third
    ctx.font = '800 96px "Outfit", "Noto Sans Devanagari", sans-serif';
    const lines = wrapLines(ctx, options.headline, CANVAS_W - padX * 2, 4);
    const lineHeight = 114;
    const startY = 1280 - (lines.length > 3 ? 60 : 0);

    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#ffffff';
    lines.forEach((line, i) => {
      ctx.fillText(line, anchorX, startY + i * lineHeight);
    });

    // Subheadline
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.font = '500 40px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const subLines = wrapLines(ctx, options.subheadline, CANVAS_W - padX * 2, 2);
    const subStartY = startY + lines.length * lineHeight + 28;
    subLines.forEach((line, i) => {
      ctx.fillText(line, anchorX, subStartY + i * 54);
    });
  } else if (options.templateIndex === 1) {
    // TEMPLATE 1: Split Frame Contrast (Upper subject frame + crisp lower editorial slab)
    const splitY = 1090;
    if (img) {
      drawCoverImage(ctx, img, 0, 0, CANVAS_W, splitY);
      const blend = ctx.createLinearGradient(0, splitY - 260, 0, splitY);
      blend.addColorStop(0, 'rgba(7,9,18,0)');
      blend.addColorStop(1, bgDark);
      ctx.fillStyle = blend;
      ctx.fillRect(0, splitY - 260, CANVAS_W, 260);
    } else {
      // Studio diagonal light planes
      const diag = ctx.createLinearGradient(0, 0, CANVAS_W, splitY);
      diag.addColorStop(0, `${primaryAccent}55`);
      diag.addColorStop(0.5, 'rgba(15,23,42,0.4)');
      diag.addColorStop(1, `${secondaryAccent}55`);
      ctx.fillStyle = diag;
      ctx.fillRect(64, 96, CANVAS_W - 128, splitY - 140);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 3;
      ctx.strokeRect(64, 96, CANVAS_W - 128, splitY - 140);
    }

    // Lower solid editorial canvas
    ctx.fillStyle = bgDark;
    ctx.fillRect(0, splitY, CANVAS_W, CANVAS_H - splitY);

    // Accent gradient rule across split seam
    const seamGrad = ctx.createLinearGradient(84, 0, CANVAS_W - 84, 0);
    seamGrad.addColorStop(0, primaryAccent);
    seamGrad.addColorStop(1, secondaryAccent);
    ctx.fillStyle = seamGrad;
    ctx.fillRect(84, splitY, CANVAS_W - 168, 8);

    const padX = 84;
    const align = rtl ? 'right' : 'left';
    const anchorX = rtl ? CANVAS_W - padX : padX;
    ctx.textAlign = align;

    // Kicker text
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 32px "Outfit", "Noto Sans Devanagari", sans-serif';
    ctx.fillText(options.kicker.slice(0, 36), anchorX, splitY + 92);

    // Headline
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 88px "Outfit", "Noto Sans Devanagari", sans-serif';
    const lines = wrapLines(ctx, options.headline, CANVAS_W - padX * 2, 4);
    lines.forEach((line, i) => {
      ctx.fillText(line, anchorX, splitY + 210 + i * 106);
    });

    // Subheadline
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 38px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    const subLines = wrapLines(ctx, options.subheadline, CANVAS_W - padX * 2, 2);
    const subY = splitY + 210 + lines.length * 106 + 24;
    subLines.forEach((line, i) => {
      ctx.fillText(line, anchorX, subY + i * 52);
    });
  } else {
    // TEMPLATE 2: Center Stage Bold (Centered frame + high-contrast cinematic centerpiece)
    if (img) {
      drawCoverImage(ctx, img, 0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = 'rgba(5, 7, 15, 0.56)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    // Crisp outer studio border frame
    const frameGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    frameGrad.addColorStop(0, primaryAccent);
    frameGrad.addColorStop(1, secondaryAccent);
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 6;
    ctx.strokeRect(52, 52, CANVAS_W - 104, CANVAS_H - 104);

    // Subtle dark backing scrim behind centered headline for guaranteed 4.5:1+ legibility
    const centerScrim = ctx.createRadialGradient(
      CANVAS_W / 2,
      CANVAS_H / 2,
      80,
      CANVAS_W / 2,
      CANVAS_H / 2,
      680,
    );
    centerScrim.addColorStop(0, 'rgba(5, 6, 12, 0.88)');
    centerScrim.addColorStop(0.7, 'rgba(5, 6, 12, 0.55)');
    centerScrim.addColorStop(1, 'rgba(5, 6, 12, 0)');
    ctx.fillStyle = centerScrim;
    ctx.fillRect(0, 320, CANVAS_W, 1280);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c4b5fd';
    ctx.font = '600 34px "Outfit", "Noto Sans Devanagari", sans-serif';
    ctx.fillText(options.kicker.slice(0, 32), CANVAS_W / 2, 680);

    // Centered accent bar
    ctx.fillStyle = frameGrad;
    ctx.fillRect(CANVAS_W / 2 - 90, 712, 180, 6);

    ctx.font = '800 100px "Outfit", "Noto Sans Devanagari", sans-serif';
    const lines = wrapLines(ctx, options.headline, CANVAS_W - 180, 4);
    const totalH = lines.length * 118;
    const startY = 890 + (340 - totalH) / 2;

    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#ffffff';
    lines.forEach((line, i) => {
      ctx.fillText(line, CANVAS_W / 2, startY + i * 118);
    });

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.font = '500 40px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    ctx.fillStyle = '#e2e8f0';
    const subLines = wrapLines(ctx, options.subheadline, CANVAS_W - 200, 2);
    subLines.forEach((line, i) => {
      ctx.fillText(line, CANVAS_W / 2, startY + lines.length * 118 + 38 + i * 54);
    });
  }

  ctx.restore();
}

export function downloadCanvasImage(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpeg',
  filenameBase: string,
): void {
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  const dataUrl = canvas.toDataURL(mime, format === 'jpeg' ? 0.94 : undefined);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${filenameBase}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
