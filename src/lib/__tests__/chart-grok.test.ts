import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chartAnalysisPrompt, pngFromBase64 } from "../chart-grok";

const PNG_1X1 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("chart grok analysis input", () => {
  it("asks for a situation reading and refuses trade instructions", () => {
    const prompt = chartAnalysisPrompt("TSLA", "D");
    assert.match(prompt, /TSLA/);
    assert.match(prompt, /매수와 매도 지시/);
    assert.match(prompt, /chart\.png/);
  });

  it("accepts a PNG and rejects other bytes", () => {
    const png = pngFromBase64(PNG_1X1);
    assert.equal(png.subarray(1, 4).toString("ascii"), "PNG");
    assert.throws(() => pngFromBase64(Buffer.from("not-a-png").toString("base64")));
  });
});
