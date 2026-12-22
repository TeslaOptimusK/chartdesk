export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.KIWOOM_BRIDGE_LISTEN !== "1") return;
  const { listenKiwoomBridge, setChartAnalyzeHandler } = await import("@/lib/kiwoom/bridge");
  const { serveChartAnalyze } = await import("@/lib/chart-grok-bridge");
  setChartAnalyzeHandler(serveChartAnalyze);
  listenKiwoomBridge();
}
