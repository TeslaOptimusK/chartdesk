"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Time } from "lightweight-charts";
import type { ChartApiBundle } from "@/components/chart/DrawingOverlay";
import type { EasyOverlayToggles, EasyZone } from "@/lib/easychart";
import { chartLabelFont, fillChartLabel, fillRightPriceTag, formatLinePrice, placeTagYs } from "@/components/chart/chart-label";
import { cn } from "@/lib/utils";

interface PatternOverlayProps {
  chartApi: ChartApiBundle | null;
  zones: EasyZone[];
  toggles: EasyOverlayToggles;
  showStopLines?: boolean;
  className?: string;
}

/**
 * Separate easychart pattern overlay canvas — does not touch user drawings API.
 */
export function PatternOverlay({
  chartApi,
  zones,
  toggles,
  showStopLines = true,
  className,
}: PatternOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hits, setHits] = useState<TagHit[]>([]);
  const [explain, setExplain] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ text: string; x: number; y: number } | null>(null);
  const [tipPos, setTipPos] = useState<{ left: number; top: number } | null>(null);

  const anyOn =
    toggles.ob ||
    toggles.fvg ||
    toggles.trend ||
    toggles.channel ||
    toggles.fakeout ||
    toggles.srFlip ||
    toggles.fib ||
    toggles.sma365;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !chartApi) return;

    const paint = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth ?? canvas.clientWidth;
      const h = parent?.clientHeight ?? canvas.clientHeight;
      if (w <= 0 || h <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const visible = zones.filter((z) => kindEnabled(z.kind, toggles));
      const scaleW = Math.max(56, chartApi.chart.priceScale("right").width() || 64);
      const plotRight = w - scaleW - 10;
      const shapeEnd = Math.max(48, plotRight - 8);
      const tags: PriceTag[] = [];
      if (selectedId) {
        ctx.fillStyle = "rgba(7,11,18,0.66)";
        ctx.fillRect(0, 0, w, h);
      }
      const ordered = selectedId
        ? [...visible.filter((z) => z.id !== selectedId), ...visible.filter((z) => z.id === selectedId)]
        : visible;
      for (const z of ordered) {
        const muted = selectedId != null && z.id !== selectedId;
        ctx.save();
        if (muted) ctx.globalAlpha = 0.18;
        drawShape(ctx, chartApi, z, shapeEnd, toggles, showStopLines, tags);
        ctx.restore();
      }
      const nextHits = paintPriceTags(ctx, tags, plotRight, shapeEnd, h, selectedId);
      setHits((prev) => (sameHits(prev, nextHits) ? prev : nextHits));
    };

    paint();
    const ts = chartApi.chart.timeScale();
    const bump = () => paint();
    ts.subscribeVisibleLogicalRangeChange(bump);
    chartApi.chart.subscribeCrosshairMove(bump);
    const ro = new ResizeObserver(bump);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    return () => {
      ts.unsubscribeVisibleLogicalRangeChange(bump);
      chartApi.chart.unsubscribeCrosshairMove(bump);
      ro.disconnect();
    };
  }, [chartApi, zones, toggles, showStopLines, selectedId]);

  const clearSelection = () => {
    setSelectedId(null);
    setExplain(null);
    setSelectedLabel(null);
    setAnchor(null);
    setTipPos(null);
  };

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      clearSelection();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  const tipAnchor = explain && anchor ? anchor : hover;
  const tipKey = explain ? `${selectedLabel ?? ""}:${explain}` : hover?.text ?? "";

  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!tipAnchor || !tip) {
      setTipPos(null);
      return;
    }
    const box = tip.getBoundingClientRect();
    const host = overlayRef.current?.getBoundingClientRect();
    const gap = 18;
    let left = tipAnchor.x - box.width / 2;
    let top = tipAnchor.y - box.height - gap;
    if (top < 4) top = tipAnchor.y + 22;
    const minLeft = (host?.left ?? 0) + 4;
    const maxLeft = (host?.right ?? window.innerWidth) - box.width - 4;
    left = Math.min(Math.max(left, minLeft), Math.max(minLeft, maxLeft));
    top = Math.min(Math.max(top, 4), Math.max(4, window.innerHeight - box.height - 4));
    setTipPos((prev) => (prev && prev.left === left && prev.top === top ? prev : { left, top }));
  }, [tipAnchor, tipKey]);

  if (!anyOn) return null;

  return (
    <div ref={overlayRef} className={cn("pointer-events-none absolute inset-0 z-[11]", className)}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        data-feature="easychart.pattern_overlay"
        data-testid="pattern-overlay"
      />
      {hits.map((hit) => (
        <button
          key={`${hit.zoneId}-${hit.text}-${hit.top}`}
          type="button"
          data-capture-ignore="1"
          aria-label={hit.text}
          className="pointer-events-auto absolute cursor-pointer rounded"
          style={{ left: hit.left, top: hit.top, width: hit.width, height: hit.height }}
          onMouseEnter={(ev) => setHover({ text: hit.text, x: ev.clientX, y: ev.clientY })}
          onMouseMove={(ev) => setHover({ text: hit.text, x: ev.clientX, y: ev.clientY })}
          onMouseLeave={() => setHover(null)}
          onClick={(ev) => {
            ev.stopPropagation();
            if (selectedId === hit.zoneId) {
              clearSelection();
              return;
            }
            setSelectedId(hit.zoneId);
            setSelectedLabel(hit.text);
            setExplain(hit.explain);
            setAnchor({ x: ev.clientX, y: ev.clientY });
            setTipPos(null);
          }}
        />
      ))}
      {(explain || hover) && (
        <div
          ref={tipRef}
          data-capture-ignore="1"
          data-testid="pattern-tag-tip"
          className={cn(
            "fixed z-[60] max-w-[280px] rounded-lg border border-white/10 bg-[#0b1220]/95 px-3 py-2 text-xs leading-relaxed text-white shadow-xl",
            explain ? "pointer-events-auto" : "pointer-events-none"
          )}
          style={{
            left: tipPos?.left ?? -9999,
            top: tipPos?.top ?? -9999,
            visibility: tipPos ? "visible" : "hidden",
          }}
        >
          {explain ? (
            <>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-semibold text-white/70">{selectedLabel ?? "이 표시의 뜻"}</span>
                <button
                  type="button"
                  className="text-white/55"
                  onClick={clearSelection}
                >
                  닫기
                </button>
              </div>
              {explain}
            </>
          ) : (
            <span className="font-semibold">{hover?.text}</span>
          )}
        </div>
      )}
    </div>
  );
}

function kindEnabled(
  kind: EasyZone["kind"],
  t: EasyOverlayToggles
): boolean {
  switch (kind) {
    case "ob":
      return t.ob;
    case "fvg":
      return t.fvg;
    case "trend":
      return t.trend;
    case "channel":
      return t.channel;
    case "fakeout":
    case "trap":
      return t.fakeout;
    case "sr_flip":
      return t.srFlip;
    case "fib":
    case "fib_ext":
    case "overlap":
      return t.fib;
    case "sma365":
      return t.sma365;
    default:
      return false;
  }
}

interface PriceTag {
  y: number;
  text: string;
  bg: string;
  fg: string;
  zoneId: string;
  explain: string;
}

interface TagHit {
  zoneId: string;
  text: string;
  explain: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

function sameHits(a: TagHit[], b: TagHit[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((hit, index) => {
    const other = b[index];
    return (
      other != null &&
      hit.zoneId === other.zoneId &&
      hit.text === other.text &&
      hit.left === other.left &&
      hit.top === other.top
    );
  });
}

function explainZone(zone: EasyZone, text: string): string {
  if (text.startsWith("저항") || (zone.kind === "sr_flip" && zone.meta?.role !== "support")) {
    return "저항은 가격이 올라가다 막히기 쉬운 자리입니다. 이 선만 남겨 두었습니다.";
  }
  if (text.startsWith("지지") || zone.kind === "sr_flip") {
    return "지지는 가격이 내려오다 버티기 쉬운 자리입니다. 이 선만 남겨 두었습니다.";
  }
  if (text.startsWith("TL") || zone.kind === "trend") return "TL은 추세선입니다. 최근 고점이나 저점을 이은 선으로, 가격이 그 방향을 따라가는지 봅니다.";
  if (text.startsWith("CH") || zone.kind === "channel") return "CH는 채널입니다. 가격이 움직이는 위아래 통로를 두 줄로 표시합니다.";
  if (text.startsWith("Ext") || zone.kind === "fib_ext") return "Ext는 피보나치 확장입니다. 움직임이 더 이어질 때 참고하는 바깥쪽 가격입니다.";
  if (text.startsWith("Fib") || zone.kind === "fib") return "Fib는 피보나치 되돌림입니다. 이전 움직임을 비율로 나눈 자리로, 가격이 쉬어 가기 쉬운 곳입니다.";
  if (text.startsWith("OB") || zone.kind === "ob") return "OB는 오더블록입니다. 큰 움직임이 시작되기 직전의 가격 구간입니다.";
  if (text.startsWith("FVG") || zone.kind === "fvg") return "FVG는 가격이 빠르게 지나가 비어 있는 구간입니다.";
  if (text.startsWith("OVERLAP") || zone.kind === "overlap") return "OVERLAP은 여러 기준이 한곳에 겹친 가격대입니다.";
  if (zone.kind === "sma365") return "긴 이동평균입니다. 오랜 기간의 평균 가격이 어디인지 보여 줍니다.";
  return "이 표시와 이어진 선만 컬러로 남겨 두었습니다.";
}

function addTag(
  tags: PriceTag[],
  zone: EasyZone,
  tag: Omit<PriceTag, "zoneId" | "explain">
) {
  tags.push({ ...tag, zoneId: zone.id, explain: explainZone(zone, tag.text) });
}

function paintPriceTags(
  ctx: CanvasRenderingContext2D,
  tags: PriceTag[],
  right: number,
  plotRight: number,
  height: number,
  selectedId: string | null
): TagHit[] {
  const visible = tags.filter((tag) => tag.y >= 0 && tag.y <= height);
  const ys = placeTagYs(
    visible.map((tag) => tag.y),
    height
  );
  const hits: TagHit[] = [];
  const order = visible
    .map((tag, index) => ({ tag, index }))
    .sort((a, b) => {
      if (!selectedId) return a.index - b.index;
      const aSel = a.tag.zoneId === selectedId ? 1 : 0;
      const bSel = b.tag.zoneId === selectedId ? 1 : 0;
      return aSel - bSel || a.index - b.index;
    });
  order.forEach(({ tag, index }) => {
    const y = ys[index] ?? tag.y;
    const muted = selectedId != null && tag.zoneId !== selectedId;
    ctx.save();
    if (muted) ctx.globalAlpha = 0.28;
    if (Math.abs(y - tag.y) > 1) {
      ctx.strokeStyle = tag.bg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotRight, tag.y);
      ctx.lineTo(plotRight, y);
      ctx.stroke();
    }
    const left = fillRightPriceTag(ctx, tag.text, right, y, tag.bg, tag.fg);
    ctx.restore();
    ctx.save();
    ctx.font = chartLabelFont(12, 600);
    const width = Math.ceil(ctx.measureText(tag.text).width) + 12;
    ctx.restore();
    hits.push({
      zoneId: tag.zoneId,
      text: tag.text,
      explain: tag.explain,
      left,
      top: Math.round(y - 9),
      width,
      height: 18,
    });
  });
  return hits;
}

function xy(
  api: ChartApiBundle,
  time: number,
  price: number
): { x: number; y: number } | null {
  const x = api.chart.timeScale().timeToCoordinate(time as Time);
  const y = api.series.priceToCoordinate(price);
  if (x == null || y == null) return null;
  return { x, y };
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  canvasW: number,
  toggles: EasyOverlayToggles,
  showStop: boolean,
  tags: PriceTag[]
) {
  const emphasize = toggles.confluence;
  const strong = z.htfOverlap || z.score >= 3 || z.kind === "overlap";
  const fade = emphasize && !strong && z.score < 2 && (z.kind === "ob" || z.kind === "fvg");

  if (z.kind === "ob" || z.kind === "fvg" || z.kind === "overlap") {
    drawBox(ctx, api, z, canvasW, strong, fade, toggles.halfTpLabel, showStop, tags);
    return;
  }
  if (z.kind === "trend") {
    drawTrend(ctx, api, z, canvasW, strong, tags);
    return;
  }
  if (z.kind === "channel") {
    drawChannel(ctx, api, z, canvasW, strong, tags);
    return;
  }
  if (z.kind === "sr_flip") {
    drawRay(ctx, api, z, canvasW, strong, tags);
    return;
  }
  if (z.kind === "fib" || z.kind === "fib_ext") {
    drawFib(ctx, api, z, canvasW, strong, tags);
    return;
  }
  if (z.kind === "fakeout" || z.kind === "trap") {
    drawMarker(ctx, api, z, strong);
    return;
  }
  if (z.kind === "sma365") {
    drawSma(ctx, api, z, canvasW, tags);
  }
}

function drawBox(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  canvasW: number,
  strong: boolean,
  fade: boolean,
  halfTp: boolean,
  showStop: boolean,
  tags: PriceTag[]
) {
  const x0 =
    api.chart.timeScale().timeToCoordinate(z.extendFrom as Time) ??
    api.chart.timeScale().timeToCoordinate(z.startTime as Time);
  const yTop = api.series.priceToCoordinate(z.priceTop);
  const yBot = api.series.priceToCoordinate(z.priceBottom);
  if (x0 == null || yTop == null || yBot == null) return;
  const x1 = canvasW;
  if (x1 <= x0) return;

  const alpha = fade ? 0.08 : strong ? 0.32 : 0.16;
  const strokeA = fade ? 0.25 : strong ? 0.95 : 0.55;
  const bull = z.bias === "bullish";
  let fill = `rgba(148,163,184,${alpha})`;
  let stroke = `rgba(148,163,184,${strokeA})`;
  if (z.kind === "ob") {
    fill = bull ? `rgba(56,189,248,${alpha})` : `rgba(251,113,133,${alpha})`;
    stroke = bull ? `rgba(56,189,248,${strokeA})` : `rgba(251,113,133,${strokeA})`;
  } else if (z.kind === "fvg") {
    fill = bull ? `rgba(52,211,153,${alpha})` : `rgba(192,132,252,${alpha})`;
    stroke = bull ? `rgba(52,211,153,${strokeA})` : `rgba(192,132,252,${strokeA})`;
  } else if (z.kind === "overlap") {
    fill = `rgba(250,204,21,${Math.max(alpha, 0.22)})`;
    stroke = `rgba(250,204,21,${strokeA})`;
  }

  const top = Math.min(yTop, yBot);
  const height = Math.max(Math.abs(yBot - yTop), 1);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = strong ? 2 : 1;
  ctx.beginPath();
  ctx.rect(x0, top, x1 - x0, height);
  ctx.fill();
  ctx.stroke();
  const name = z.kind === "fvg" ? "FVG" : z.kind === "ob" ? "OB" : "OVERLAP";
  const mark = bull ? "↑" : z.bias === "bearish" ? "↓" : "";
  addTag(tags, z, {
    y: top,
    text: `${name}${mark} ${formatLinePrice(Math.max(z.priceTop, z.priceBottom))}`,
    bg: stroke.replace(/[\d.]+\)$/, "1)"),
    fg: "#0b1220",
  });
  addTag(tags, z, {
    y: top + height,
    text: formatLinePrice(Math.min(z.priceTop, z.priceBottom)),
    bg: stroke.replace(/[\d.]+\)$/, "1)"),
    fg: "#0b1220",
  });
  if (halfTp && z.touched) {
    addTag(tags, z, {
      y: top + height / 2,
      text: "½TP",
      bg: "#facc15",
      fg: "#1c1404",
    });
  }
  if (showStop && z.stopPrice != null) {
    const ys = api.series.priceToCoordinate(z.stopPrice);
    if (ys != null) {
      ctx.strokeStyle = `rgba(248,250,252,0.45)`;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x0, ys);
      ctx.lineTo(x1, ys);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawTrend(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  canvasW: number,
  strong: boolean,
  tags: PriceTag[]
) {
  if (!z.points || z.points.length < 2) return;
  const [a, b] = z.points;
  const p0 = xy(api, a.time, a.price);
  const p1 = xy(api, b.time, b.price);
  if (!p0 || !p1) return;
  const dt = b.time - a.time;
  const slope = dt !== 0 ? (b.price - a.price) / dt : 0;
  const xEnd = canvasW;
  // Extend by projecting price at a far time using x ratio approx via last known
  const lastT = b.time + (b.time - a.time);
  const extPrice = b.price + slope * (lastT - b.time);
  const pExt = xy(api, lastT, extPrice) ?? { x: xEnd, y: p1.y };
  const color =
    z.bias === "bullish" ? "rgba(56,189,248,0.9)" : "rgba(251,113,133,0.9)";
  ctx.strokeStyle = color;
  ctx.lineWidth = strong ? 2 : 1.25;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(Math.max(pExt.x, xEnd), pExt.y);
  ctx.stroke();
  addTag(tags, z, {
    y: p1.y,
    text: `TL ${formatLinePrice(b.price)}`,
    bg: z.bias === "bullish" ? "#38bdf8" : "#fb7185",
    fg: "#0b1220",
  });
}

function drawChannel(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  canvasW: number,
  strong: boolean,
  tags: PriceTag[]
) {
  if (!z.points || z.points.length < 2 || !z.parallelPoints) return;
  const [a, b] = z.points;
  const [c, d] = z.parallelPoints;
  const p0 = xy(api, a.time, a.price);
  const p1 = xy(api, b.time, b.price);
  const q0 = xy(api, c.time, c.price);
  const q1 = xy(api, d.time, d.price);
  if (!p0 || !p1 || !q0 || !q1) return;
  const xEnd = canvasW;
  const dt = b.time - a.time;
  const slope = dt !== 0 ? (b.price - a.price) / dt : 0;
  const tFar = b.time + (b.time - a.time);
  const pExt = xy(api, tFar, b.price + slope * (tFar - b.time));
  const qExt = xy(api, tFar, d.price + slope * (tFar - d.time));
  const color = "rgba(167,139,250,0.85)";
  ctx.strokeStyle = color;
  ctx.lineWidth = strong ? 2 : 1.25;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  if (pExt) ctx.lineTo(Math.max(pExt.x, xEnd), pExt.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(q0.x, q0.y);
  ctx.lineTo(q1.x, q1.y);
  if (qExt) ctx.lineTo(Math.max(qExt.x, xEnd), qExt.y);
  ctx.stroke();
  // Mid dashed
  const mid0 = xy(api, a.time, (a.price + c.price) / 2);
  const mid1 = xy(api, b.time, (b.price + d.price) / 2);
  const midExt = xy(
    api,
    tFar,
    (b.price + d.price) / 2 + slope * (tFar - b.time)
  );
  if (mid0 && mid1) {
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "rgba(226,232,240,0.55)";
    ctx.beginPath();
    ctx.moveTo(mid0.x, mid0.y);
    ctx.lineTo(mid1.x, mid1.y);
    if (midExt) ctx.lineTo(Math.max(midExt.x, xEnd), midExt.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  addTag(tags, z, {
    y: p1.y,
    text: `CH ${formatLinePrice(b.price)}`,
    bg: "#a78bfa",
    fg: "#1a1030",
  });
  addTag(tags, z, {
    y: q1.y,
    text: formatLinePrice(d.price),
    bg: "#a78bfa",
    fg: "#1a1030",
  });
}

function drawRay(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  canvasW: number,
  strong: boolean,
  tags: PriceTag[]
) {
  const y = api.series.priceToCoordinate(z.priceTop);
  const x0 =
    api.chart.timeScale().timeToCoordinate(z.extendFrom as Time) ??
    api.chart.timeScale().timeToCoordinate(z.startTime as Time);
  if (y == null || x0 == null) return;
  const color =
    z.bias === "bullish" ? "rgba(52,211,153,0.85)" : "rgba(251,113,133,0.85)";
  ctx.strokeStyle = color;
  ctx.lineWidth = strong ? 1.75 : 1;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(canvasW, y);
  ctx.stroke();
  const support = z.meta?.role === "support";
  addTag(tags, z, {
    y,
    text: `${support ? "지지" : "저항"} ${formatLinePrice(z.priceTop)}`,
    bg: support ? "#34d399" : "#fb7185",
    fg: "#0b1220",
  });
}

function drawFib(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  canvasW: number,
  strong: boolean,
  tags: PriceTag[]
) {
  if (!z.fibLevels?.length) return;
  const x0 =
    api.chart.timeScale().timeToCoordinate(z.extendFrom as Time) ??
    api.chart.timeScale().timeToCoordinate(z.startTime as Time);
  if (x0 == null) return;
  for (const lv of z.fibLevels) {
    const y = api.series.priceToCoordinate(lv.price);
    if (y == null) continue;
    const emphasis =
      lv.ratio === 0.618 || lv.ratio === 1 || lv.ratio === 1.618;
    ctx.strokeStyle = emphasis
      ? "rgba(250,204,21,0.85)"
      : "rgba(148,163,184,0.45)";
    ctx.lineWidth = emphasis || strong ? 1.5 : 1;
    ctx.setLineDash(emphasis ? [] : [3, 3]);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(canvasW, y);
    ctx.stroke();
    ctx.setLineDash([]);
    const name = z.kind === "fib_ext" ? "Ext" : "Fib";
    addTag(tags, z, {
      y,
      text: `${name} ${lv.ratio}  ${formatLinePrice(lv.price)}`,
      bg: emphasis ? "#facc15" : "#334155",
      fg: emphasis ? "#1c1404" : "#f8fafc",
    });
  }
}

function drawMarker(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  strong: boolean
) {
  if (z.markerTime == null || z.markerPrice == null) return;
  const p = xy(api, z.markerTime, z.markerPrice);
  if (!p) return;
  const trap = z.kind === "trap";
  ctx.fillStyle = trap ? "rgba(251,146,60,0.95)" : "rgba(244,114,182,0.95)";
  ctx.beginPath();
  ctx.arc(p.x, p.y, strong ? 5 : 4, 0, Math.PI * 2);
  ctx.fill();
  fillChartLabel(ctx, trap ? "TRAP" : "FAKE", p.x + 8, p.y + 4, "#fff");
}

function drawSma(
  ctx: CanvasRenderingContext2D,
  api: ChartApiBundle,
  z: EasyZone,
  canvasW: number,
  tags: PriceTag[]
) {
  const pts = z.points ?? [];
  if (pts.length < 2) {
    const y = api.series.priceToCoordinate(z.priceTop);
    if (y == null) return;
    ctx.strokeStyle = "rgba(251,191,36,0.75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvasW, y);
    ctx.stroke();
  } else {
    ctx.strokeStyle =
      z.bias === "bullish"
        ? "rgba(52,211,153,0.8)"
        : "rgba(251,191,36,0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let started = false;
    for (const pt of pts) {
      const p = xy(api, pt.time, pt.price);
      if (!p) continue;
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  const label = String(z.meta?.label ?? "365 SMA");
  const y = api.series.priceToCoordinate(z.priceTop);
  if (y != null) {
    addTag(tags, z, {
      y,
      text: `${label} ${formatLinePrice(z.priceTop)}`,
      bg: "#fbbf24",
      fg: "#1c1404",
    });
  }
}
