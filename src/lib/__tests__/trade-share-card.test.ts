import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pnlBackdrop, pnlBackdropSrc } from "../../components/workspace/trade-share-card";

describe("pnl backdrop", () => {
  it("uses the loss scene below zero", () => {
    assert.equal(pnlBackdrop(-0.01), "loss");
    assert.equal(pnlBackdropSrc("loss"), "/assets/pnl-bg/loss.webp");
  });

  it("uses the ordinary profit scene under 20 percent", () => {
    assert.equal(pnlBackdrop(0), "profit");
    assert.equal(pnlBackdrop(12.89), "profit");
    assert.equal(pnlBackdrop(19.99), "profit");
    assert.equal(pnlBackdrop(null), "profit");
  });

  it("uses the high-profit scene from 20 percent", () => {
    assert.equal(pnlBackdrop(20), "big-profit");
    assert.equal(pnlBackdrop(48.2), "big-profit");
    assert.equal(pnlBackdropSrc("big-profit"), "/assets/pnl-bg/big-profit.webp");
  });
});
