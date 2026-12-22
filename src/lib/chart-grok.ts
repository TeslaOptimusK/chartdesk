import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ChartAnalysisFacts, ChartAnalyzeEvent } from "@/lib/chart-analysis-facts";

export type ChartAnalyzeProgress = (event: ChartAnalyzeEvent) => void;

const GROK_TIMEOUT_MS = 120_000;

export class ChartGrokError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChartGrokError";
  }
}

export function chartAnalysisPrompt(ticker: string, timeframe: string): string {
  const safeTicker = ticker.replace(/[^\p{L}\p{N}._-]+/gu, "").slice(0, 24) || "종목";
  const safeTf = timeframe.replace(/[^\p{L}\p{N}._-]+/gu, "").slice(0, 12) || "봉";
  return [
    `chart-data.json 은 ChartDesk가 계산한 차트 숫자다. 종목 ${safeTicker}, 봉 ${safeTf}.`,
    "파일에 있는 봉, 지지와 저항, 오버랩, 피보나치, 오더블록, 신호만 근거로 지금 차트 상황을 한국어로 설명하라.",
    "주식을 잘 모르는 사람에게 말하듯, 쉬운 말로 짧게 설명하라.",
    "지지, 저항, 피보나치, 오더블록 같은 말은 처음 나올 때 한 줄로 뜻을 풀어라.",
    "가격과 비율은 소수점 둘째 자리까지만 써라. 예: 391.54.",
    "순서는 요즘 가격이 어느 쪽으로 움직이는지, 버티거나 막히는 가격, 거래량, 눈에 띄는 신호다.",
    "매수와 매도 지시, 목표가, 투자 권유는 쓰지 마라.",
    "파일에 없는 가격이나 뉴스는 만들지 마라.",
    "파일을 읽는 과정은 쓰지 말고, 설명 문장만 답하라.",
    "6문장 이내로 답하라.",
  ].join("\n");
}

export function grokCliPath(): string {
  const configured = process.env.CHART_GROK_BIN?.trim();
  if (configured) return configured;
  return path.join(process.env.USERPROFILE || process.env.HOME || "", ".grok", "bin", "grok.exe");
}

export function roundLongDecimals(text: string): string {
  return text.replace(/\d+\.\d{3,}/g, (match) => Number(match).toFixed(2));
}

function grokModel(): string {
  return process.env.CHART_GROK_MODEL?.trim() || "grok-4.6";
}

export function stripGrokPreamble(text: string): string {
  const parts = text.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  while (
    parts.length > 1 &&
    /파일|I'll read|I will read|읽겠|정리하겠|follow-up\.json|chart-data\.json/i.test(parts[0] ?? "")
  ) {
    parts.shift();
  }
  return parts.join("\n\n");
}

function cleanGrokText(stdout: string, stderr: string): string {
  const text = stripGrokPreamble(stdout.replace(/\u001b\[[0-9;]*m/g, "").trim());
  if (text) return roundLongDecimals(text).slice(0, 4000);
  const err = stderr.replace(/\u001b\[[0-9;]*m/g, "").trim();
  if (/not signed in|not authenticated/i.test(err)) {
    throw new ChartGrokError("미니PC Grok에 로그인되어 있지 않습니다. 미니PC에서 grok login 을 실행하세요");
  }
  throw new ChartGrokError(err.slice(0, 240) || "미니PC Grok이 분석 결과를 돌려주지 않았습니다");
}

export function chartFollowUpPrompt(ticker: string, timeframe: string): string {
  const safeTicker = ticker.replace(/[^\p{L}\p{N}._-]+/gu, "").slice(0, 24) || "종목";
  const safeTf = timeframe.replace(/[^\p{L}\p{N}._-]+/gu, "").slice(0, 12) || "봉";
  return [
    `chart-data.json 은 ChartDesk 차트 숫자다. follow-up.json 에는 이전 설명과 질문이 있다. 종목 ${safeTicker}, 봉 ${safeTf}.`,
    "질문에 쉬운 말로 답하라. 주식을 잘 모르는 사람도 이해할 수 있게 설명하라.",
    "가격은 소수점 둘째 자리까지만 써라.",
    "매수와 매도 지시, 목표가, 투자 권유는 쓰지 마라.",
    "파일에 없는 가격이나 뉴스는 만들지 마라.",
    "파일을 읽는 과정은 쓰지 말고, 답만 하라.",
    "6문장 이내로 답하라.",
  ].join("\n");
}

export async function analyzeChartWithGrok(
  facts: ChartAnalysisFacts,
  onProgress?: ChartAnalyzeProgress,
  followUp?: { previous: string; question: string }
): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "chartdesk-chart-"));
  const promptPath = path.join(dir, "prompt.txt");
  try {
    await writeFile(path.join(dir, "chart-data.json"), JSON.stringify(facts), "utf8");
    if (followUp) {
      await writeFile(path.join(dir, "follow-up.json"), JSON.stringify(followUp), "utf8");
      await writeFile(promptPath, chartFollowUpPrompt(facts.ticker, facts.timeframe), "utf8");
    } else {
      await writeFile(promptPath, chartAnalysisPrompt(facts.ticker, facts.timeframe), "utf8");
    }
    onProgress?.({
      stage: "files_ready",
      message: "차트 숫자 파일을 준비했습니다. Grok이 읽을 수 있게 두었습니다",
    });
    const { stdout, stderr, code } = await runGrok(dir, promptPath, onProgress);
    if (code !== 0 && !stdout.trim()) cleanGrokText(stdout, stderr);
    const text = cleanGrokText(stdout, stderr);
    onProgress?.({ stage: "grok_done", message: "분석이 끝났습니다" });
    return text;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function runGrok(
  cwd: string,
  promptPath: string,
  onProgress?: ChartAnalyzeProgress
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      grokCliPath(),
      [
        "-m",
        grokModel(),
        "--always-approve",
        "--disable-web-search",
        "--max-turns",
        "4",
        "--tools",
        "read_file",
        "--output-format",
        "plain",
        "--prompt-file",
        promptPath,
      ],
      { cwd, windowsHide: true }
    );
    let stdout = "";
    let stderr = "";
    let sawOutput = false;
    onProgress?.({
      stage: "grok_start",
      message: "미니PC Grok이 차트 숫자를 받아 분석을 시작했습니다",
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new ChartGrokError("미니PC Grok 분석이 시간 안에 끝나지 않았습니다"));
    }, GROK_TIMEOUT_MS);
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      if (stdout.length > 20_000) stdout = stdout.slice(0, 20_000);
      if (!sawOutput && stdout.trim()) {
        sawOutput = true;
        onProgress?.({
          stage: "grok_writing",
          message: "Grok이 분석 문장을 작성하고 있습니다",
        });
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > 8_000) stderr = stderr.slice(0, 8_000);
    });
    child.on("error", () => {
      clearTimeout(timer);
      reject(new ChartGrokError("미니PC에서 Grok CLI를 실행하지 못했습니다"));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, code });
    });
  });
}
