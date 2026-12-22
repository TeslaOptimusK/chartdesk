import { NextResponse } from "next/server";
import { analyzeChartWithGrok, ChartGrokError, pngFromBase64 } from "@/lib/chart-grok";
import { kiwoomBridgeClient } from "@/lib/kiwoom/bridge";

export const maxDuration = 120;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    ticker?: string;
    timeframe?: string;
    pngBase64?: string;
  } | null;
  const ticker = body?.ticker?.trim() ?? "";
  const timeframe = body?.timeframe?.trim() ?? "";
  if (!ticker || !timeframe || !body?.pngBase64) {
    return NextResponse.json({ error: "차트 분석 요청이 올바르지 않습니다" }, { status: 400 });
  }

  try {
    const png = pngFromBase64(body.pngBase64);
    const bridge = kiwoomBridgeClient();
    if (bridge) {
      const text = await forwardChartAnalysis(bridge.url, bridge.token, ticker, timeframe, body.pngBase64);
      return NextResponse.json({ text, via: "minipc" });
    }
    const text = await analyzeChartWithGrok(png, ticker, timeframe);
    return NextResponse.json({ text, via: "local" });
  } catch (err) {
    const message = err instanceof ChartGrokError ? err.message : "차트 분석에 실패했습니다";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

async function forwardChartAnalysis(
  base: string,
  token: string,
  ticker: string,
  timeframe: string,
  pngBase64: string
): Promise<string> {
  let endpoint: URL;
  try {
    endpoint = new URL(`${base.replace(/\/$/, "")}/v1/chart-analyze`);
  } catch {
    throw new ChartGrokError("미니PC 주소가 올바르지 않습니다");
  }
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ticker, timeframe, pngBase64 }),
      cache: "no-store",
      signal: AbortSignal.timeout(125_000),
    });
  } catch {
    throw new ChartGrokError("미니PC Grok에 연결하지 못했습니다. 미니PC에서 ChartDesk가 켜져 있는지 확인하세요");
  }
  const payload = (await res.json().catch(() => null)) as { text?: string; error?: string } | null;
  if (!res.ok || !payload?.text) {
    const raw = payload?.error?.trim() ?? "";
    if (res.status === 404 || raw === "not_found") {
      throw new ChartGrokError("미니PC ChartDesk가 아직 차트 분석을 받지 못합니다. 미니PC에서 ChartDesk를 다시 켜 주세요");
    }
    throw new ChartGrokError(raw || "미니PC Grok 분석에 실패했습니다");
  }
  return payload.text;
}
