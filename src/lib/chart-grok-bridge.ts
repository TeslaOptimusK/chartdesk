import type { IncomingMessage, ServerResponse } from "node:http";
import { parseChartAnalysisFacts } from "@/lib/chart-analysis-facts";
import { analyzeChartWithGrok } from "@/lib/chart-grok";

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
  let payload: { facts?: unknown } | null = null;
  try {
    payload = JSON.parse(await readBody(req, 2 * 1024 * 1024)) as { facts?: unknown };
  } catch {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "차트 분석 요청이 올바르지 않습니다" }));
    return;
  }
  const facts = parseChartAnalysisFacts(payload?.facts);
  if (!facts) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "차트 분석 요청이 올바르지 않습니다" }));
    return;
  }
  try {
    const text = await analyzeChartWithGrok(facts);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ text }));
  } catch (err) {
    const message = err instanceof Error && err.name === "ChartGrokError" ? err.message : "차트 분석에 실패했습니다";
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: message }));
  }
}
