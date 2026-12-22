import type { IncomingMessage, ServerResponse } from "node:http";
import { analyzeChartWithGrok, pngFromBase64 } from "@/lib/chart-grok";

export async function serveChartAnalyze(
  req: IncomingMessage,
  res: ServerResponse,
  token: string,
  readBody: (req: IncomingMessage, maxBytes?: number) => Promise<string>,
  authorized: (header: string | null, token: string) => boolean
): Promise<void> {
  if (!authorized(req.headers.authorization ?? null, token)) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "unauthorized" }));
    return;
  }
  let payload: { ticker?: string; timeframe?: string; pngBase64?: string } | null = null;
  try {
    payload = JSON.parse(await readBody(req, 9 * 1024 * 1024)) as {
      ticker?: string;
      timeframe?: string;
      pngBase64?: string;
    };
  } catch {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "차트 분석 요청이 올바르지 않습니다" }));
    return;
  }
  const ticker = payload?.ticker?.trim() ?? "";
  const timeframe = payload?.timeframe?.trim() ?? "";
  if (!ticker || !timeframe || !payload?.pngBase64) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "차트 분석 요청이 올바르지 않습니다" }));
    return;
  }
  try {
    const text = await analyzeChartWithGrok(pngFromBase64(payload.pngBase64), ticker, timeframe);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ text }));
  } catch (err) {
    const message = err instanceof Error && err.name === "ChartGrokError" ? err.message : "차트 분석에 실패했습니다";
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: message }));
  }
}
