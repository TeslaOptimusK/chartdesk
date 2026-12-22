import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chartCaptureFilename } from "../chart-capture";

describe("chart capture filename", () => {
  it("includes the ticker, timeframe, and local timestamp", () => {
    const name = chartCaptureFilename("TSLA", "D", new Date(2026, 11, 22, 17, 43, 5));
    assert.equal(name, "chartdesk-TSLA-D-20261222-174305.png");
  });

  it("strips characters that do not belong in a filename", () => {
    const name = chartCaptureFilename("BRK/B", "1분", new Date(2026, 0, 2, 3, 4, 5));
    assert.equal(name, "chartdesk-BRKB-1분-20260102-030405.png");
  });
});
