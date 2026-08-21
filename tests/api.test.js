import test from "node:test";
import assert from "node:assert/strict";

import handler from "../netlify/functions/builds.mjs";

test("API rejects unsupported methods", async () => {
  const response = await handler(new Request("http://localhost/api/builds", { method: "DELETE" }), {});
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, POST");
});

test("API validates categories before touching storage", async () => {
  const response = await submit({
    category: "day-99",
    author: "Fern",
    name: "The Verdant Crown",
    code: "example-code",
    itemName: "Petal Staff",
    imageUrl: "https://oakentower.wiki.gg/images/Petal_Staff.png",
    claimedChampion: true,
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /seven record books/i);
});

test("API only accepts item art from the Oaken Tower wiki", async () => {
  const response = await submit({
    category: "day-14",
    author: "Fern",
    name: "The Verdant Crown",
    code: "example-code",
    itemName: "Petal Staff",
    imageUrl: "https://example.com/not-the-item.png",
    claimedChampion: false,
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /valid item image/i);
});

function submit(body) {
  return handler(
    new Request("http://localhost/api/builds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    {},
  );
}
