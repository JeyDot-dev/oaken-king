import { getStore } from "@netlify/blobs";

const BUILD_STORE = "oaken-archive-builds";
const RATE_STORE = "oaken-archive-rate-limits";
const CATEGORIES = new Set([
  "day-10",
  "day-11",
  "day-12",
  "day-13",
  "day-14",
  "day-15",
  "endless",
]);
const WIKI_IMAGE_HOST = "oakentower.wiki.gg";
const MAX_BODY_BYTES = 18_000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_WINDOW_LIMIT = 8;

export const config = {
  path: "/api/builds",
};

export default async function handler(request, context) {
  try {
    if (request.method === "GET") return listBuilds();
    if (request.method === "POST") return createBuild(request, context);
    return json({ error: "Method not allowed." }, 405, { Allow: "GET, POST" });
  } catch (error) {
    console.error("Oaken Archive API error", error);
    return json({ error: "The archive could not be opened. Please try again." }, 500);
  }
}

async function listBuilds() {
  const store = getStore({ name: BUILD_STORE, consistency: "strong" });
  const { blobs } = await store.list({ prefix: "builds/" });
  const builds = await Promise.all(
    blobs.map(({ key }) => store.get(key, { type: "json", consistency: "strong" })),
  );

  return json(
    {
      builds: builds
        .filter(Boolean)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    },
    200,
    { "Cache-Control": "no-store" },
  );
}

async function createBuild(request, context) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return json({ error: "That build code is too large." }, 413);
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "The submission was not valid JSON." }, 400);
  }

  if (input.website) {
    return json({ error: "The submission could not be accepted." }, 400);
  }

  const validation = validateSubmission(input);
  if (validation.error) return json({ error: validation.error }, 400);

  const ip = getClientIp(request, context);
  if (ip) {
    const allowed = await consumeRateLimit(ip);
    if (!allowed) {
      return json({ error: "Too many builds were added from this connection. Try again in ten minutes." }, 429);
    }
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const build = {
    id,
    ...validation.value,
    createdAt: now,
    crownedAt: validation.value.claimedChampion ? now : null,
  };

  const store = getStore({ name: BUILD_STORE, consistency: "strong" });
  await store.setJSON(`builds/${now}-${id}`, build, { onlyIfNew: true });

  return json({ build }, 201, { "Cache-Control": "no-store" });
}

function validateSubmission(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "The submission is missing." };
  }

  if (!CATEGORIES.has(input.category)) {
    return { error: "Choose one of the seven record books." };
  }

  const author = cleanText(input.author, 40);
  const name = cleanText(input.name, 80);
  const itemName = cleanText(input.itemName, 80);
  const code = cleanCode(input.code, 12_000);

  if (!author || author.length < 2) return { error: "Add a nickname with at least two characters." };
  if (!name || name.length < 3) return { error: "Add a build name with at least three characters." };
  if (!itemName || itemName.length < 2) return { error: "Choose a main item from the wiki." };
  if (!code || code.length < 3) return { error: "Paste the build code copied from the game." };

  const imageUrl = validateImageUrl(input.imageUrl);
  if (!imageUrl) return { error: "Choose a valid item image from the Oaken Tower Wiki." };

  return {
    value: {
      category: input.category,
      author,
      name,
      code,
      itemName,
      imageUrl,
      claimedChampion: input.claimedChampion === true,
    },
  };
}

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function cleanCode(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.replace(/\u0000/g, "").trim().slice(0, maxLength);
}

function validateImageUrl(value) {
  if (typeof value !== "string" || value.length > 1000) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== WIKI_IMAGE_HOST) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function getClientIp(request, context) {
  const candidate =
    context?.ip ??
    request.headers.get("x-nf-client-connection-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return typeof candidate === "string" && candidate.length <= 64 ? candidate : "";
}

async function consumeRateLimit(ip) {
  const store = getStore({ name: RATE_STORE, consistency: "strong" });
  const key = `rate/${await anonymousIpKey(ip)}`;
  const now = Date.now();
  const existing = await store.get(key, { type: "json", consistency: "strong" });

  if (!existing || typeof existing.startedAt !== "number" || now - existing.startedAt >= RATE_WINDOW_MS) {
    await store.setJSON(key, { startedAt: now, count: 1 });
    return true;
  }

  if (existing.count >= RATE_WINDOW_LIMIT) return false;
  await store.setJSON(key, { startedAt: existing.startedAt, count: existing.count + 1 });
  return true;
}

async function anonymousIpKey(ip) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}
