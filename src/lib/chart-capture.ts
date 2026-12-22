/** Capture the visible chart pane, including canvases and on-chart labels. */

export function chartCaptureFilename(ticker: string, timeframe: string, at = new Date()): string {
  const stamp = [
    at.getFullYear(),
    String(at.getMonth() + 1).padStart(2, "0"),
    String(at.getDate()).padStart(2, "0"),
    "-",
    String(at.getHours()).padStart(2, "0"),
    String(at.getMinutes()).padStart(2, "0"),
    String(at.getSeconds()).padStart(2, "0"),
  ].join("");
  const safeTicker = ticker.replace(/[^\p{L}\p{N}._-]+/gu, "") || "chart";
  const safeTf = timeframe.replace(/[^\p{L}\p{N}._-]+/gu, "") || "tf";
  return `chartdesk-${safeTicker}-${safeTf}-${stamp}.png`;
}

function px(value: string): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

function visible(el: Element): boolean {
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  if (Number(style.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0.5 && rect.height > 0.5;
}

function paintBackground(
  ctx: CanvasRenderingContext2D,
  style: CSSStyleDeclaration,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const color = style.backgroundColor;
  if (!color || color === "transparent" || color === "rgba(0, 0, 0, 0)") return;
  const radius = Math.min(px(style.borderTopLeftRadius), w / 2, h / 2);
  ctx.fillStyle = color;
  if (radius > 0.5) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

function paintBorders(
  ctx: CanvasRenderingContext2D,
  style: CSSStyleDeclaration,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const top = px(style.borderTopWidth);
  const right = px(style.borderRightWidth);
  const bottom = px(style.borderBottomWidth);
  const left = px(style.borderLeftWidth);
  if (top > 0 && style.borderTopStyle !== "none") {
    ctx.strokeStyle = style.borderTopColor;
    ctx.lineWidth = top;
    ctx.setLineDash(style.borderTopStyle === "dashed" ? [6, 4] : []);
    ctx.beginPath();
    ctx.moveTo(x, y + top / 2);
    ctx.lineTo(x + w, y + top / 2);
    ctx.stroke();
  }
  if (bottom > 0 && style.borderBottomStyle !== "none") {
    ctx.strokeStyle = style.borderBottomColor;
    ctx.lineWidth = bottom;
    ctx.setLineDash(style.borderBottomStyle === "dashed" ? [6, 4] : []);
    ctx.beginPath();
    ctx.moveTo(x, y + h - bottom / 2);
    ctx.lineTo(x + w, y + h - bottom / 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (left > 0 && style.borderLeftStyle !== "none") {
    ctx.fillStyle = style.borderLeftColor;
    ctx.fillRect(x, y, left, h);
  }
  if (right > 0 && style.borderRightStyle !== "none") {
    ctx.fillStyle = style.borderRightColor;
    ctx.fillRect(x + w - right, y, right, h);
  }
}

function paintText(
  ctx: CanvasRenderingContext2D,
  node: Text,
  rootRect: DOMRect,
  scale: number
) {
  const text = node.textContent ?? "";
  if (!text.trim()) return;
  const parent = node.parentElement;
  if (!parent) return;
  const style = getComputedStyle(parent);
  const range = document.createRange();
  range.selectNodeContents(node);
  const rect = range.getBoundingClientRect();
  if (rect.width < 0.5 || rect.height < 0.5) return;
  const size = px(style.fontSize) * scale;
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
  ctx.fillStyle = style.color;
  ctx.textBaseline = "alphabetic";
  const x = (rect.left - rootRect.left) * scale;
  const y = (rect.top - rootRect.top) * scale + size * 0.8;
  ctx.fillText(text.replace(/\s+/g, " "), x, y);
}

function paintNode(
  ctx: CanvasRenderingContext2D,
  node: Node,
  root: HTMLElement,
  rootRect: DOMRect,
  scale: number
) {
  if (node.nodeType === Node.TEXT_NODE) {
    paintText(ctx, node as Text, rootRect, scale);
    return;
  }
  if (!(node instanceof Element)) return;
  if (node !== root && !visible(node)) return;
  if (node instanceof HTMLElement && node.dataset.captureIgnore === "1") return;

  const style = getComputedStyle(node);
  const rect = node.getBoundingClientRect();
  const x = (rect.left - rootRect.left) * scale;
  const y = (rect.top - rootRect.top) * scale;
  const w = rect.width * scale;
  const h = rect.height * scale;
  const clip = style.overflowX !== "visible" || style.overflowY !== "visible";
  const opacity = Number(style.opacity);

  ctx.save();
  if (Number.isFinite(opacity) && opacity < 1) ctx.globalAlpha *= opacity;
  if (clip) {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }

  paintBackground(ctx, style, x, y, w, h);
  paintBorders(ctx, style, x, y, w, h);

  if (node instanceof HTMLCanvasElement) {
    if (node.width > 0 && node.height > 0) ctx.drawImage(node, x, y, w, h);
  } else if (!(node instanceof SVGElement)) {
    for (const child of node.childNodes) paintNode(ctx, child, root, rootRect, scale);
  }

  ctx.restore();
}

export async function captureChartScreen(root: HTMLElement): Promise<HTMLCanvasElement> {
  const rect = root.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) throw new Error("chart capture empty");
  const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(rect.width * scale);
  canvas.height = Math.round(rect.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const bg = getComputedStyle(root).backgroundColor;
  ctx.fillStyle = bg && bg !== "rgba(0, 0, 0, 0)" ? bg : "#0b1220";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  paintNode(ctx, root, root, rect, scale);
  return canvas;
}

export async function chartScreenBlob(root: HTMLElement): Promise<Blob> {
  const canvas = await captureChartScreen(root);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("png");
  return blob;
}

export async function saveChartScreen(root: HTMLElement, filename: string, blob?: Blob): Promise<"copied" | "saved"> {
  const png = blob ?? (await chartScreenBlob(root));
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
  } catch {
    /* download still happens */
  }
  const url = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return "saved";
}
