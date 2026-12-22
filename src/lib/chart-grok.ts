import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const CHART_PNG_MAX_BYTES = 6 * 1024 * 1024;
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
    `chart.png 는 ChartDesk 차트 화면 캡처다. 종목 ${safeTicker}, 봉 ${safeTf}.`,
    "이미지에 보이는 것만 근거로 지금 차트 상황을 한국어로 설명하라.",
    "순서는 추세, 지지와 저항, 거래량, 보조지표, 눈에 띄는 신호다.",
    "매수와 매도 지시, 목표가, 투자 권유는 쓰지 마라.",
    "이미지에 없는 가격이나 뉴스는 만들지 마라.",
    "8문장 이내로 답하라.",
  ].join("\n");
}

export function pngFromBase64(value: string): Buffer {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > Math.ceil(CHART_PNG_MAX_BYTES * 1.4)) {
    throw new ChartGrokError("차트 이미지가 너무 큽니다");
  }
  let png: Buffer;
  try {
    png = Buffer.from(trimmed, "base64");
  } catch {
    throw new ChartGrokError("차트 이미지를 읽지 못했습니다");
  }
  if (png.length < 24 || png.length > CHART_PNG_MAX_BYTES || !png.subarray(0, 8).equals(PNG_SIG)) {
    throw new ChartGrokError("차트 이미지가 PNG가 아닙니다");
  }
  return png;
}

export function grokCliPath(): string {
  const configured = process.env.CHART_GROK_BIN?.trim();
  if (configured) return configured;
  return path.join(process.env.USERPROFILE || process.env.HOME || "", ".grok", "bin", "grok.exe");
}

function grokModel(): string {
  return process.env.CHART_GROK_MODEL?.trim() || "grok-4.6";
}

function cleanGrokText(stdout: string, stderr: string): string {
  const text = stdout.replace(/\u001b\[[0-9;]*m/g, "").trim();
  if (text) return text.slice(0, 4000);
  const err = stderr.replace(/\u001b\[[0-9;]*m/g, "").trim();
  if (/not signed in|not authenticated/i.test(err)) {
    throw new ChartGrokError("미니PC Grok에 로그인되어 있지 않습니다. 미니PC에서 grok login 을 실행하세요");
  }
  throw new ChartGrokError(err.slice(0, 240) || "미니PC Grok이 분석 결과를 돌려주지 않았습니다");
}

export async function analyzeChartWithGrok(png: Buffer, ticker: string, timeframe: string): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "chartdesk-chart-"));
  const promptPath = path.join(dir, "prompt.txt");
  try {
    await writeFile(path.join(dir, "chart.png"), png);
    await writeFile(promptPath, chartAnalysisPrompt(ticker, timeframe), "utf8");
    const { stdout, stderr, code } = await runGrok(dir, promptPath);
    if (code !== 0 && !stdout.trim()) cleanGrokText(stdout, stderr);
    return cleanGrokText(stdout, stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function runGrok(cwd: string, promptPath: string): Promise<{ stdout: string; stderr: string; code: number | null }> {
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
    const timer = setTimeout(() => {
      child.kill();
      reject(new ChartGrokError("미니PC Grok 분석이 시간 안에 끝나지 않았습니다"));
    }, GROK_TIMEOUT_MS);
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      if (stdout.length > 20_000) stdout = stdout.slice(0, 20_000);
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
