import test from "node:test";
import assert from "node:assert/strict";

import {
  CATEGORIES,
  countForCategory,
  generateBuildName,
  rankCategory,
  safeImageUrl,
} from "../src/domain.js";

test("contains Days 10–15 and Endless", () => {
  assert.equal(CATEGORIES.length, 7);
  assert.deepEqual(
    CATEGORIES.map((category) => category.id),
    ["day-10", "day-11", "day-12", "day-13", "day-14", "day-15", "endless"],
  );
});

test("latest champion claim takes the banner regardless of newer history builds", () => {
  const builds = [
    { id: "old", category: "day-10", claimedChampion: true, createdAt: "2026-01-01T00:00:00Z" },
    { id: "new-history", category: "day-10", claimedChampion: false, createdAt: "2026-01-03T00:00:00Z" },
    { id: "new-crown", category: "day-10", claimedChampion: true, createdAt: "2026-01-02T00:00:00Z" },
  ];

  const result = rankCategory(builds, "day-10");
  assert.equal(result.champion.id, "new-crown");
  assert.deepEqual(result.history.map((build) => build.id), ["new-history", "old"]);
});

test("first uncrowned build becomes champion when a category is empty", () => {
  const result = rankCategory(
    [{ id: "only", category: "day-11", claimedChampion: false, createdAt: "2026-01-01T00:00:00Z" }],
    "day-11",
  );
  assert.equal(result.champion.id, "only");
  assert.equal(result.history.length, 0);
});

test("counts only builds in the requested record book", () => {
  const builds = [{ category: "day-10" }, { category: "day-10" }, { category: "endless" }];
  assert.equal(countForCategory(builds, "day-10"), 2);
});

test("generated names use the expected format", () => {
  assert.equal(generateBuildName(() => 0), "The Ancient Avalanche");
});

test("image URL helper rejects unsafe protocols", () => {
  assert.equal(safeImageUrl("javascript:alert(1)"), "");
  assert.equal(safeImageUrl("http://example.com/item.png"), "");
  assert.equal(safeImageUrl("/items/fallback.png"), "/items/fallback.png");
  assert.equal(safeImageUrl("https://oakentower.wiki.gg/image.png"), "https://oakentower.wiki.gg/image.png");
});
