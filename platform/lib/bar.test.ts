import { test } from "node:test";
import assert from "node:assert/strict";
import { barOrder } from "./bar.ts";

test("default inputs match the brief's formulas", () => {
  // 240 guests, 5 hours, 75% drinkers: drinks = round(240 * .75 * 4.2) = 756
  const r = barOrder(240, 5, 75, "מגוון");
  assert.equal(r.drinks, 756);
  assert.equal(r.wine, Math.ceil((756 * 0.36) / 5));
  assert.equal(r.beer, Math.ceil(756 * 0.34));
  assert.equal(r.spirits, Math.ceil((756 * 0.3) / 16));
  assert.equal(r.soft, 132);
  assert.equal(r.bottles, r.wine + Math.ceil(r.beer / 6) + r.spirits);
  assert.equal(r.cost, r.wine * 68 + r.beer * 11 + r.spirits * 145 + r.soft * 7);
});

test("cocktail mix shifts the order towards spirits", () => {
  const a = barOrder(240, 5, 75, "מגוון");
  const c = barOrder(240, 5, 75, "קוקטיילים");
  assert.ok(c.spirits > a.spirits);
  assert.ok(c.wine < a.wine);
});
