import { parseChartAnalysisFacts, type ChartAnalyzeEvent } from "@/lib/chart-analysis-facts";
import { analyzeChartWithGrok, ChartGrokError } from "@/lib/chart-grok";
import { kiwoomBridgeClient } from "@/lib/kiwoom/bridge";

export const maxDuration = 120;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    facts?: unknown;
    question?: string;
    previous?: string;
  } | null;
  const facts = parseChartAnalysisFacts(body?.facts);
  if (!facts) {
    return Response.json({ error: "차트 분석 요청이 올바르지 않습니다" }, { status: 400 });
  }
  const question = body?.question?.trim() ?? "";
  const previous = body?.previous?.trim() ?? "";
  const followUp = question && previous ? { question: question.slice(0, 500), previous: previous.slice(0, 4000) } : undefined;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: ChartAnalyzeEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const bridge = kiwoomBridgeClient();
        if (bridge) {
          send({ stage: "sending", message: "차트 내용을 미니PC에 전송 중입니다" });
          await forwardChartAnalysis(bridge.url, bridge.token, facts, send, followUp);
        } else {
          send({ stage: "received", message: "차트 숫자를 받았습니다" });
          const text = await analyzeChartWithGrok(facts, send, followUp);
          send({ stage: "returning", message: "분석 내용을 정리해서 보내는 중입니다" });
          send({ stage: "done", message: "분석 내용을 차트에 표시합니다", text });
        }
      } catch (err) {
        const message = err instanceof ChartGrokError ? err.message : "차트 분석에 실패했습니다";
        send({ stage: "error", error: message, message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function forwardChartAnalysis(
  base: string,
  token: string,
  facts: NonNullable<ReturnType<typeof parseChartAnalysisFacts>>,
  send: (event: ChartAnalyzeEvent) => void,
  followUp?: { question: string; previous: string }
): Promise<void> {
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
      body: JSON.stringify({ facts, question: followUp?.question, previous: followUp?.previous }),
      cache: "no-store",
      signal: AbortSignal.timeout(125_000),
    });
  } catch {
    throw new ChartGrokError("미니PC Grok에 연결하지 못했습니다. 미니PC에서 ChartDesk가 켜져 있는지 확인하세요");
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("ndjson")) {
    const payload = (await res.json().catch(() => null)) as { text?: string; error?: string } | null;
    const raw = payload?.error?.trim() ?? "";
    if (res.status === 404 || raw === "not_found") {
      throw new ChartGrokError("미니PC ChartDesk가 아직 차트 분석을 받지 못합니다. 미니PC에서 ChartDesk를 다시 켜 주세요");
    }
    if (!res.ok || !payload?.text) {
      throw new ChartGrokError(raw || "미니PC Grok 분석에 실패했습니다");
    }
    send({ stage: "returning", message: "미니PC가 분석 내용을 보냈습니다" });
    send({ stage: "done", message: "분석 내용을 차트에 표시합니다", text: payload.text });
    return;
  }

  if (!res.body) throw new ChartGrokError("미니PC Grok 분석에 실패했습니다");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as ChartAnalyzeEvent;
      if (event.stage === "done" || event.stage === "error") finished = true;
      send(event);
    }
  }
  if (!finished) throw new ChartGrokError("미니PC Grok 분석에 실패했습니다");
}
