import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildChartAnalysisFacts, parseChartAnalysisFacts } from "../chart-analysis-facts";
import { chartAnalysisPrompt, chartFollowUpPrompt, isGrokProcessOnly, roundLongDecimals, stripGrokPreamble } from "../chart-grok";

describe("chart grok analysis input", () => {
  it("asks for a reading from chart numbers and refuses trade instructions", () => {
    const prompt = chartAnalysisPrompt("TSLA", "D");
    assert.match(prompt, /TSLA/);
    assert.match(prompt, /chart-data\.json/);
    assert.match(prompt, /매수와 매도 지시/);
    assert.match(prompt, /피보나치/);
    assert.match(prompt, /설명 문장만/);
    assert.match(prompt, /소수점 둘째 자리/);
    assert.match(prompt, /주식을 잘 모르는 사람/);
  });

  it("asks a follow-up from the previous explanation and the chart numbers", () => {
    const prompt = chartFollowUpPrompt("TSLA", "D");
    assert.match(prompt, /follow-up\.json/);
    assert.match(prompt, /chart-data\.json/);
    assert.match(prompt, /매수와 매도 지시/);
    assert.match(prompt, /소수점 둘째 자리/);
  });

  it("drops a leading note about reading the chart files", () => {
    const text = stripGrokPreamble(
      "I'll read the chart and follow-up files, then answer the question in plain language.\n\n지금 종가는 134.93입니다."
    );
    assert.equal(text, "지금 종가는 134.93입니다.");
    assert.equal(
      stripGrokPreamble("차트 숫자만 보고 설명하겠습니다.\n\nSPCX 종가는 150.35입니다."),
      "SPCX 종가는 150.35입니다."
    );
  });

  it("treats a leftover file-check sentence as an unfinished analysis", () => {
    assert.equal(isGrokProcessOnly("파일 구조와 차트 용어가 어떻게 쓰이는지 더 확인하겠습니다."), true);
    assert.equal(isGrokProcessOnly("JSON이 한 줄이라 잘렸을 수 있어, 같은 폴더의 다른 차트 파일도 확인합니다."), true);
    assert.equal(isGrokProcessOnly("NVDA 일봉 종가는 134.93입니다. 바로 위 저항은 139.11입니다."), false);
    assert.match(chartAnalysisPrompt("SPCX", "D"), /다른 파일은 찾지 마라/);
  });

  it("keeps zone prices and recent candles in the analysis facts", () => {
    const facts = buildChartAnalysisFacts({
      ticker: "TSLA",
      timeframe: "D",
      candles: [
        { time: 1, open: 10, high: 12, low: 9, close: 11, volume: 100 },
        { time: 2, open: 11.126, high: 13.004, low: 10.555, close: 12.567, volume: 140.4 },
      ],
      zones: [
        {
          id: "ob1",
          kind: "ob",
          bias: "bullish",
          priceTop: 221.97,
          priceBottom: 218.4,
          startTime: 1,
          endTime: 2,
          extendFrom: 2,
          invalidated: false,
          score: 1,
          stopPrice: 216.2,
          barIndex: 1,
          htfOverlap: false,
          touched: true,
        },
      ],
      signals: [],
    });
    assert.equal(facts.lastClose, 12.57);
    assert.equal(facts.candles[1]?.high, 13);
    assert.equal(roundLongDecimals("종가 391.5400085449219, 비율 0.618"), "종가 391.54, 비율 0.62");
    assert.equal(facts.zones[0]?.priceTop, 221.97);
    assert.equal(facts.zones[0]?.stopPrice, 216.2);
    assert.equal(parseChartAnalysisFacts(facts)?.ticker, "TSLA");
    assert.equal(parseChartAnalysisFacts({ ticker: "TSLA" }), null);
  });
});
