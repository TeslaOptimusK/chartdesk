import type { IncomingMessage, ServerResponse } from "node:http";
import { parseChartAnalysisFacts, type ChartAnalyzeEvent } from "@/lib/chart-analysis-facts";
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
  let payload: { facts?: unknown; question?: string; previous?: string } | null = null;
  try {
    payload = JSON.parse(await readBody(req, 2 * 1024 * 1024)) as {
      facts?: unknown;
      question?: string;
      previous?: string;
    };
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

  res.writeHead(200, {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-store",
  });
  const send = (event: ChartAnalyzeEvent) => {
    res.write(`${JSON.stringify(event)}\n`);
  };
  try {
    send({ stage: "received", message: "미니PC가 차트 숫자를 받았습니다" });
    const question = payload?.question?.trim() ?? "";
    const previous = payload?.previous?.trim() ?? "";
    const followUp = question && previous ? { question: question.slice(0, 500), previous: previous.slice(0, 4000) } : undefined;
    const text = await analyzeChartWithGrok(facts, send, followUp);
    send({ stage: "returning", message: "분석 내용을 정리해서 보내는 중입니다" });
    send({ stage: "done", message: "분석 내용을 차트로 보냅니다", text });
  } catch (err) {
    const message = err instanceof Error && err.name === "ChartGrokError" ? err.message : "차트 분석에 실패했습니다";
    send({ stage: "error", error: message, message });
  }
  res.end();
}
