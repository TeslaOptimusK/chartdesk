"use client";

import { useEffect, useRef, useState } from "react";

export const PNL_CARD_WIDTH = 1200;
export const PNL_CARD_HEIGHT = 675;
const EXPORT_SCALE = 2;

export type PnlBackdrop = "profit" | "big-profit" | "loss";

export interface TradeShareArtProps {
  title: string;
  ticker: string;
  timestamp: string;
  marketLabel: string;
  sideLabel: string;
  pctLabel: string;
  pnlLabel: string;
  wonLabel: string | null;
  rows: Array<[string, string]>;
  returnPct: number | null;
  positive: boolean;
  negative: boolean;
}

export function pnlBackdrop(returnPct: number | null | undefined): PnlBackdrop {
  if (returnPct != null && Number.isFinite(returnPct) && returnPct < 0) return "loss";
  if (returnPct != null && Number.isFinite(returnPct) && returnPct >= 20) return "big-profit";
  return "profit";
}

export function pnlBackdropSrc(kind: PnlBackdrop): string {
  return `/assets/pnl-bg/${kind}.webp`;
}

function accentOf(props: TradeShareArtProps): string {
  if (props.positive) return "#34d399";
  if (props.negative) return "#fb7185";
  return "#e2e8f0";
}

function pnlLine(props: TradeShareArtProps): string {
  return props.wonLabel ? `${props.pnlLabel} · ${props.wonLabel}` : props.pnlLabel;
}

const SCRIM =
  "linear-gradient(90deg, rgba(7,11,20,0.94) 0%, rgba(7,11,20,0.72) 52%, rgba(7,11,20,0.18) 100%)";
const VIGNETTE =
  "radial-gradient(ellipse at center, rgba(7,11,20,0) 42%, rgba(7,11,20,0.42) 100%)";

function TradeShareFace(props: TradeShareArtProps) {
  const accent = accentOf(props);
  const kind = pnlBackdrop(props.returnPct);
  return (
    <div
      className="relative overflow-hidden"
      style={{
        width: PNL_CARD_WIDTH,
        height: PNL_CARD_HEIGHT,
        background: "#070b14",
        color: "#f8fafc",
        fontFamily: 'var(--font-plex-sans), "IBM Plex Sans", "Malgun Gothic", sans-serif',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={pnlBackdropSrc(kind)}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0" style={{ background: SCRIM }} />
      <div className="absolute inset-0" style={{ background: VIGNETTE }} />
      <div
        className="relative z-10 flex h-full flex-col"
        style={{ width: "58%", padding: "42px 36px 32px 52px" }}
      >
        <div className="flex items-center gap-3">
          <span
            className="text-[13px] font-medium tracking-[0.28em]"
            style={{ color: "rgba(226,232,240,0.72)" }}
          >
            CHARTDESK
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] tracking-[0.08em]"
            style={{
              color: "rgba(248,250,252,0.82)",
              border: "1px solid rgba(255,255,255,0.16)",
              background: "rgba(255,255,255,0.06)",
            }}
          >
            {props.marketLabel}
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] tracking-[0.08em]"
            style={{
              color: "rgba(248,250,252,0.82)",
              border: "1px solid rgba(255,255,255,0.16)",
              background: "rgba(255,255,255,0.06)",
            }}
          >
            {props.sideLabel}
          </span>
        </div>

        <div className="mt-7 flex items-baseline gap-3">
          <span className="truncate text-[34px] font-bold leading-none">{props.title}</span>
          <span className="shrink-0 text-[18px] font-medium" style={{ color: "rgba(148,163,184,0.95)" }}>
            {props.ticker}
          </span>
        </div>

        <div
          className="mt-8 font-bold leading-none tabular-nums"
          style={{
            color: accent,
            fontSize: 92,
            letterSpacing: "-0.03em",
            fontVariantNumeric: "tabular-nums",
            textShadow: `0 0 28px ${accent}55`,
          }}
        >
          {props.pctLabel}
        </div>
        <div className="mt-3 text-[20px] tabular-nums" style={{ color: "rgba(226,232,240,0.88)" }}>
          {pnlLine(props)}
        </div>

        <div className="mt-auto">
          <div
            className="grid grid-cols-3 gap-4 rounded-2xl px-5 py-4"
            style={{
              background: "rgba(7,11,20,0.46)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {props.rows.slice(0, 3).map(([label, value]) => (
              <div key={label} className="min-w-0">
                <div className="text-[13px]" style={{ color: "rgba(148,163,184,0.92)" }}>
                  {label}
                </div>
                <div className="mt-1 truncate text-[22px] font-semibold tabular-nums">{value}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 text-[13px]" style={{ color: "rgba(148,163,184,0.7)" }}>
            {props.timestamp}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TradeShareArt(props: TradeShareArtProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const update = () => setScale(host.clientWidth / PNL_CARD_WIDTH);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      className="relative w-full overflow-hidden rounded-2xl shadow-2xl"
      style={{ aspectRatio: `${PNL_CARD_WIDTH} / ${PNL_CARD_HEIGHT}` }}
    >
      <div
        style={{
          width: PNL_CARD_WIDTH,
          height: PNL_CARD_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <TradeShareFace {...props} />
      </div>
    </div>
  );
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("card image"));
    img.src = url;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number
) {
  const imageRatio = img.width / img.height;
  const frameRatio = width / height;
  let drawWidth = width;
  let drawHeight = height;
  let dx = 0;
  let dy = 0;
  if (imageRatio > frameRatio) {
    drawHeight = height;
    drawWidth = height * imageRatio;
    dx = (width - drawWidth) / 2;
  } else {
    drawWidth = width;
    drawHeight = width / imageRatio;
    dy = (height - drawHeight) / 2;
  }
  ctx.drawImage(img, dx, dy, drawWidth, drawHeight);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawBadge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): number {
  ctx.font = '500 11px "IBM Plex Sans", "Malgun Gothic", sans-serif';
  const width = ctx.measureText(text).width + 20;
  roundRect(ctx, x, y, width, 22, 11);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(248,250,252,0.82)";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 10, y + 11);
  return width;
}

async function paintTradeShareCard(
  ctx: CanvasRenderingContext2D,
  props: TradeShareArtProps,
  image: HTMLImageElement | null
) {
  const width = PNL_CARD_WIDTH;
  const height = PNL_CARD_HEIGHT;
  const accent = accentOf(props);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#070b14";
  ctx.fillRect(0, 0, width, height);
  if (image) drawCover(ctx, image, width, height);

  const scrim = ctx.createLinearGradient(0, 0, width, 0);
  scrim.addColorStop(0, "rgba(7,11,20,0.94)");
  scrim.addColorStop(0.52, "rgba(7,11,20,0.72)");
  scrim.addColorStop(1, "rgba(7,11,20,0.18)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  const vignette = ctx.createRadialGradient(width / 2, height / 2, 180, width / 2, height / 2, 760);
  vignette.addColorStop(0, "rgba(7,11,20,0)");
  vignette.addColorStop(1, "rgba(7,11,20,0.42)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  const left = 52;
  ctx.textBaseline = "alphabetic";
  ctx.font = '500 13px "IBM Plex Sans", "Malgun Gothic", sans-serif';
  ctx.fillStyle = "rgba(226,232,240,0.72)";
  ctx.fillText("CHARTDESK", left, 58);
  const brandWidth = ctx.measureText("CHARTDESK").width;
  let badgeX = left + brandWidth + 16;
  badgeX += drawBadge(ctx, props.marketLabel, badgeX, 40) + 8;
  drawBadge(ctx, props.sideLabel, badgeX, 40);

  ctx.textBaseline = "alphabetic";
  ctx.font = '700 34px "IBM Plex Sans", "Malgun Gothic", sans-serif';
  ctx.fillStyle = "#f8fafc";
  const title = props.title.length > 16 ? `${props.title.slice(0, 16)}…` : props.title;
  ctx.fillText(title, left, 118);
  const titleWidth = ctx.measureText(title).width;
  ctx.font = '500 18px "IBM Plex Sans", "Malgun Gothic", sans-serif';
  ctx.fillStyle = "rgba(148,163,184,0.95)";
  ctx.fillText(props.ticker, left + titleWidth + 12, 116);

  ctx.font = '700 92px "IBM Plex Sans", "Malgun Gothic", sans-serif';
  ctx.letterSpacing = "-0.03em";
  ctx.fillStyle = accent;
  ctx.shadowColor = `${accent}88`;
  ctx.shadowBlur = 28;
  ctx.fillText(props.pctLabel, left, 230);
  ctx.shadowBlur = 0;
  ctx.letterSpacing = "0px";

  ctx.font = '400 20px "IBM Plex Sans", "Malgun Gothic", sans-serif';
  ctx.fillStyle = "rgba(226,232,240,0.88)";
  ctx.fillText(pnlLine(props), left, 268);

  const barX = left;
  const barY = 500;
  const barW = width * 0.58 - left - 36;
  const barH = 92;
  roundRect(ctx, barX, barY, barW, barH, 16);
  ctx.fillStyle = "rgba(7,11,20,0.46)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const cols = props.rows.slice(0, 3);
  const colW = (barW - 40) / 3;
  cols.forEach(([label, value], index) => {
    const x = barX + 20 + index * colW;
    ctx.font = '400 13px "IBM Plex Sans", "Malgun Gothic", sans-serif';
    ctx.fillStyle = "rgba(148,163,184,0.92)";
    ctx.fillText(label, x, barY + 32);
    ctx.font = '600 22px "IBM Plex Sans", "Malgun Gothic", sans-serif';
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(value, x, barY + 64);
  });

  ctx.font = '400 13px "IBM Plex Sans", "Malgun Gothic", sans-serif';
  ctx.fillStyle = "rgba(148,163,184,0.7)";
  ctx.fillText(props.timestamp, left, 632);
}

export async function renderTradeShareCanvas(
  props: TradeShareArtProps,
  scale = EXPORT_SCALE
): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  let image: HTMLImageElement | null = null;
  try {
    image = await loadImage(pnlBackdropSrc(pnlBackdrop(props.returnPct)));
  } catch {
    image = null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = PNL_CARD_WIDTH * scale;
  canvas.height = PNL_CARD_HEIGHT * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.scale(scale, scale);
  ctx.save();
  roundRect(ctx, 0, 0, PNL_CARD_WIDTH, PNL_CARD_HEIGHT, 24);
  ctx.clip();
  await paintTradeShareCard(ctx, props, image);
  ctx.restore();
  return canvas;
}

export async function copyTradeShareImage(props: TradeShareArtProps): Promise<void> {
  const canvas = await renderTradeShareCanvas(props, EXPORT_SCALE);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("png");
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
