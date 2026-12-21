"use client";

export interface TradeShareArtProps {
  title: string;
  meta: string;
  pctLabel: string;
  pnlLabel: string;
  wonLabel: string | null;
  rows: Array<[string, string]>;
  positive: boolean;
  negative: boolean;
}

function wrapTitle(title: string): string[] {
  const max = 18;
  const words = title.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Night launch behind the card. The vehicle stays in the right sky, above the price rows. */
function launchScene(accent: string): string {
  return `
    <g>
      <circle cx="92" cy="150" r="1.4" fill="#e2e8f0" opacity="0.7"/>
      <circle cx="168" cy="96" r="1.1" fill="#e2e8f0" opacity="0.55"/>
      <circle cx="248" cy="188" r="1.6" fill="#f8fafc" opacity="0.45"/>
      <circle cx="318" cy="74" r="1.2" fill="#e2e8f0" opacity="0.6"/>
      <circle cx="404" cy="132" r="1.3" fill="#e2e8f0" opacity="0.4"/>
      <circle cx="612" cy="88" r="1.5" fill="#f8fafc" opacity="0.65"/>
      <circle cx="668" cy="168" r="1.1" fill="#e2e8f0" opacity="0.5"/>
      <circle cx="548" cy="214" r="1.2" fill="#e2e8f0" opacity="0.35"/>
      <circle cx="140" cy="268" r="1" fill="#e2e8f0" opacity="0.4"/>
      <circle cx="286" cy="312" r="1.3" fill="#e2e8f0" opacity="0.3"/>
      <circle cx="640" cy="292" r="1.1" fill="#e2e8f0" opacity="0.45"/>
      <ellipse cx="360" cy="1040" rx="420" ry="90" fill="#1d4e89" opacity="0.35"/>
      <ellipse cx="548" cy="980" rx="180" ry="46" fill="${accent}" opacity="0.16"/>
    </g>
    <g transform="translate(608 64) rotate(12)">
      <path d="M-10 248 C-16 292 -8 328 0 352 C8 328 16 292 10 248 Z" fill="#fb923c" opacity="0.55"/>
      <path d="M-5 248 C-8 280 -4 304 0 322 C4 304 8 280 5 248 Z" fill="#ffedd5" opacity="0.8"/>
      <path d="M-15 58 L-34 92 L-13 86 Z" fill="#9aa8b8"/>
      <path d="M15 58 L34 92 L13 86 Z" fill="#9aa8b8"/>
      <path d="M-15 168 L-36 206 L-13 198 Z" fill="#6b7c8d"/>
      <path d="M15 168 L36 206 L13 198 Z" fill="#6b7c8d"/>
      <path d="M-15 52 C-15 18 -9 4 0 -14 C9 4 15 18 15 52 L15 232 C15 244 9 250 0 250 C-9 250 -15 244 -15 232 Z" fill="#e6edf4"/>
      <path d="M2 -12 C10 6 15 20 15 52 L15 232 C15 244 9 250 2 250 Z" fill="#7d8b9a"/>
      <path d="M-15 52 C-15 18 -9 4 0 -14 L0 250 C-9 250 -15 244 -15 232 Z" fill="#f8fafc" opacity="0.35"/>
      <path d="M-15 168 L15 168 L15 232 C15 244 9 250 0 250 C-9 250 -15 244 -15 232 Z" fill="#111827" opacity="0.72"/>
      <rect x="-15" y="96" width="30" height="2" fill="#64748b" opacity="0.65"/>
      <rect x="-15" y="132" width="30" height="2" fill="#64748b" opacity="0.5"/>
      <rect x="-15" y="168" width="30" height="2" fill="#64748b" opacity="0.45"/>
    </g>`;
}

export function tradeShareSvg(props: TradeShareArtProps): string {
  const accent = props.positive ? "#34d399" : props.negative ? "#fb7185" : "#e2e8f0";
  const lines = wrapTitle(props.title);
  const title = lines
    .map((line, index) => `<tspan x="56" dy="${index === 0 ? 0 : 50}">${xml(line)}</tspan>`)
    .join("");
  const rows = props.rows
    .map(
      ([label, value], index) => `
        <text x="56" y="${820 + index * 58}" fill="#94a3b8" font-size="28" font-family="Segoe UI, Malgun Gothic, sans-serif">${xml(label)}</text>
        <text x="664" y="${820 + index * 58}" fill="#f8fafc" font-size="30" text-anchor="end" font-family="Segoe UI, Malgun Gothic, sans-serif">${xml(value)}</text>`
    )
    .join("");
  const won = props.wonLabel
    ? `<text x="360" y="690" text-anchor="middle" fill="#cbd5e1" font-size="26" font-family="Segoe UI, Malgun Gothic, sans-serif">${xml(props.wonLabel)}</text>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1080" viewBox="0 0 720 1080">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#020617"/>
      <stop offset="0.42" stop-color="#071525"/>
      <stop offset="0.78" stop-color="#0b1c33"/>
      <stop offset="1" stop-color="#16324f"/>
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="28%" r="42%">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="readout" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#020617" stop-opacity="0"/>
      <stop offset="0.35" stop-color="#020617" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#020617" stop-opacity="0.82"/>
    </linearGradient>
  </defs>
  <rect width="720" height="1080" rx="36" fill="url(#sky)"/>
  <rect width="720" height="1080" fill="url(#glow)"/>
  ${launchScene(accent)}
  <rect x="0" y="730" width="720" height="350" fill="url(#readout)"/>
  <text x="56" y="78" fill="#94a3b8" font-size="22" letter-spacing="6" font-family="Segoe UI, sans-serif">CHARTDESK</text>
  <text x="56" y="168" fill="#f8fafc" font-size="42" font-weight="700" font-family="Segoe UI, Malgun Gothic, sans-serif">${title}</text>
  <text x="56" y="${168 + lines.length * 50 + 18}" fill="#94a3b8" font-size="24" font-family="Segoe UI, Malgun Gothic, sans-serif">${xml(props.meta)}</text>
  <text x="360" y="500" text-anchor="middle" fill="#cbd5e1" font-size="26" font-family="Segoe UI, Malgun Gothic, sans-serif">수익률</text>
  <text x="360" y="590" text-anchor="middle" fill="${accent}" font-size="92" font-weight="700" font-family="Segoe UI, Malgun Gothic, sans-serif">${xml(props.pctLabel)}</text>
  <text x="360" y="656" text-anchor="middle" fill="${accent}" font-size="34" font-family="Segoe UI, Malgun Gothic, sans-serif">${xml(props.pnlLabel)}</text>
  ${won}
  <line x1="56" y1="760" x2="664" y2="760" stroke="#ffffff" stroke-opacity="0.16"/>
  ${rows}
</svg>`;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("card image"));
    img.src = url;
  });
}

export async function copyTradeShareImage(props: TradeShareArtProps): Promise<void> {
  const svg = tradeShareSvg(props);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = 1440;
    canvas.height = 2160;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(img, 0, 0, 1440, 2160);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error("png");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function TradeShareArt(props: TradeShareArtProps) {
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tradeShareSvg(props))}`;
  return <img src={src} alt="" className="block w-full rounded-[28px] shadow-2xl" />;
}
