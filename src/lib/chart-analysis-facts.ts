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

export function roundChartNumber(value: number): number {
  if (!Number.isFinite(value)) return value;
  return Math.round(value * 100) / 100;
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
    open: roundChartNumber(candle.open),
    high: roundChartNumber(candle.high),
    low: roundChartNumber(candle.low),
    close: roundChartNumber(candle.close),
    volume: Math.round(candle.volume),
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
      priceTop: roundChartNumber(zone.priceTop),
      priceBottom: roundChartNumber(zone.priceBottom),
      invalidated: zone.invalidated,
      touched: zone.touched,
      stopPrice: zone.stopPrice == null ? null : roundChartNumber(zone.stopPrice),
      fibLevels: (zone.fibLevels ?? []).map((level) => ({
        ratio: roundChartNumber(level.ratio),
        price: roundChartNumber(level.price),
      })),
    })),
    signals: input.signals.slice(-SIGNAL_LIMIT).map((signal) => ({
      label: signal.label,
      price: roundChartNumber(signal.price),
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
  return roundFacts(value as ChartAnalysisFacts);
}

function roundFacts(facts: ChartAnalysisFacts): ChartAnalysisFacts {
  return {
    ...facts,
    lastClose: facts.lastClose == null ? null : roundChartNumber(facts.lastClose),
    candles: facts.candles.map((candle) => ({
      ...candle,
      open: roundChartNumber(candle.open),
      high: roundChartNumber(candle.high),
      low: roundChartNumber(candle.low),
      close: roundChartNumber(candle.close),
      volume: Math.round(candle.volume),
    })),
    zones: (facts.zones ?? []).map((zone) => ({
      ...zone,
      priceTop: roundChartNumber(zone.priceTop),
      priceBottom: roundChartNumber(zone.priceBottom),
      stopPrice: zone.stopPrice == null ? null : roundChartNumber(zone.stopPrice),
      fibLevels: (zone.fibLevels ?? []).map((level) => ({
        ratio: roundChartNumber(level.ratio),
        price: roundChartNumber(level.price),
      })),
    })),
    signals: (facts.signals ?? []).map((signal) => ({
      ...signal,
      price: roundChartNumber(signal.price),
    })),
  };
}
