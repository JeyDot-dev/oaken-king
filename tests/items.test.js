import test from "node:test";
import assert from "node:assert/strict";

import { ITEMS, filterItems } from "../src/items.js";

test("catalog contains all 160 builder items", () => {
  assert.equal(ITEMS.length, 160);
  assert.equal(new Set(ITEMS.map((item) => item.name)).size, 160);
});

test("an empty query returns the complete catalog", () => {
  assert.equal(filterItems("").length, 160);
  assert.equal(filterItems("   ").length, 160);
});

test("partial filtering finds Cauldron without the complete word", () => {
  assert.deepEqual(filterItems("cau").map((item) => item.name), ["Cauldron"]);
  assert.ok(filterItems("caul").some((item) => item.name === "Cauldron"));
});

test("prefix matches are prioritized over loose matches", () => {
  const results = filterItems("c");
  assert.ok(results.length > 1);
  assert.ok(results[0].name.toLowerCase().startsWith("c"));
});

test("every catalog image remains hosted by the wiki", () => {
  for (const item of ITEMS) {
    const url = new URL(item.imageUrl);
    assert.equal(url.hostname, "oakentower.wiki.gg");
    assert.match(url.pathname, /^\/images\/.+\.png$/);
  }
});

test("catalog uses direct image paths without wiki redirect chains", () => {
  const doomGuide = ITEMS.find((item) => item.name === "Doom Guide");
  assert.equal(doomGuide.imageUrl, "https://oakentower.wiki.gg/images/Doom_Guide.png");
  assert.ok(ITEMS.every((item) => !item.imageUrl.includes("Special:Redirect")));
});
