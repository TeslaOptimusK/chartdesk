import type { EasyZone } from "@/lib/easychart";
import type { EntrySignal } from "@/lib/entry-signals";
import type { Candle } from "@/lib/types";

export interface ChartAnalyzeEvent {
  stage: string;
  message?: string;
  text?: string;
  error?: string;
}

export interface ChartAnalysisFacts {
  ticker: string;
  timeframe: string;
  lastClose: number | null;
  candles: Array<{
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }>;
  zones: Array<{
    kind: string;
    bias: string;
    priceTop: number;
    priceBottom: number;
    invalidated: boolean;
    touched: boolean;
    stopPrice: number | null;
    fibLevels: Array<{ ratio: number; price: number }>;
  }>;
  signals: Array<{ label: string; price: number; time: number; rule: string }>;
}

const CANDLE_LIMIT = 80;
const ZONE_LIMIT = 40;
const SIGNAL_LIMIT = 12;

export function buildChartAnalysisFacts(input: {
  ticker: string;
  timeframe: string;
  candles: Candle[];
  zones: EasyZone[];
  signals: EntrySignal[];
}): ChartAnalysisFacts {
  const candles = input.candles.slice(-CANDLE_LIMIT).map((candle) => ({
    time: candle.time,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
    volume: candle.volume,
  }));
  const last = candles[candles.length - 1];
  return {
    ticker: input.ticker,
    timeframe: input.timeframe,
    lastClose: last ? last.close : null,
    candles,
    zones: input.zones.slice(-ZONE_LIMIT).map((zone) => ({
      kind: zone.kind,
      bias: zone.bias,
      priceTop: zone.priceTop,
      priceBottom: zone.priceBottom,
      invalidated: zone.invalidated,
      touched: zone.touched,
      stopPrice: zone.stopPrice ?? null,
      fibLevels: (zone.fibLevels ?? []).map((level) => ({
        ratio: level.ratio,
        price: level.price,
      })),
    })),
    signals: input.signals.slice(-SIGNAL_LIMIT).map((signal) => ({
      label: signal.label,
      price: signal.price,
      time: signal.time,
      rule: signal.rule,
    })),
  };
}

export function parseChartAnalysisFacts(value: unknown): ChartAnalysisFacts | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const ticker = typeof row.ticker === "string" ? row.ticker.trim() : "";
  const timeframe = typeof row.timeframe === "string" ? row.timeframe.trim() : "";
  if (!ticker || !timeframe || !Array.isArray(row.candles) || row.candles.length === 0) return null;
  if (row.candles.length > 200) return null;
  return value as ChartAnalysisFacts;
}
