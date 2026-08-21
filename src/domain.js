export const CATEGORIES = Object.freeze([
  { id: "day-10", short: "10", label: "Day 10", eyebrow: "The first trial" },
  { id: "day-11", short: "11", label: "Day 11", eyebrow: "The climb continues" },
  { id: "day-12", short: "12", label: "Day 12", eyebrow: "The middle crown" },
  { id: "day-13", short: "13", label: "Day 13", eyebrow: "No room for luck" },
  { id: "day-14", short: "14", label: "Day 14", eyebrow: "Near the summit" },
  { id: "day-15", short: "15", label: "Day 15", eyebrow: "The final day" },
  { id: "endless", short: "∞", label: "Endless", eyebrow: "Beyond the canopy" },
]);

const ADJECTIVES = Object.freeze([
  "Ancient",
  "Bramblebound",
  "Canopy",
  "Cinder",
  "Gilded",
  "Hollow",
  "Moonlit",
  "Mossy",
  "Runic",
  "Silver",
  "Stormborn",
  "Thorned",
  "Twilight",
  "Verdant",
  "Wild",
]);

const NOUNS = Object.freeze([
  "Avalanche",
  "Bloom",
  "Bulwark",
  "Conspiracy",
  "Crown",
  "Engine",
  "Gambit",
  "Harvest",
  "Lantern",
  "Menace",
  "Oath",
  "Onslaught",
  "Ritual",
  "Tempest",
  "Thicket",
]);

export function generateBuildName(random = Math.random) {
  const adjective = ADJECTIVES[Math.floor(random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(random() * NOUNS.length)];
  return `The ${adjective} ${noun}`;
}

export function getCategory(categoryId) {
  return CATEGORIES.find((category) => category.id === categoryId) ?? CATEGORIES[0];
}

export function rankCategory(builds, categoryId) {
  const categoryBuilds = builds
    .filter((build) => build.category === categoryId)
    .sort((a, b) => dateValue(b.createdAt) - dateValue(a.createdAt));

  if (categoryBuilds.length === 0) {
    return { champion: null, history: [] };
  }

  const crowned = categoryBuilds
    .filter((build) => build.claimedChampion)
    .sort((a, b) => dateValue(b.crownedAt ?? b.createdAt) - dateValue(a.crownedAt ?? a.createdAt));

  const champion = crowned[0] ?? categoryBuilds[0];
  return {
    champion,
    history: categoryBuilds.filter((build) => build.id !== champion.id),
  };
}

export function countForCategory(builds, categoryId) {
  return builds.filter((build) => build.category === categoryId).length;
}

export function safeImageUrl(value) {
  if (typeof value !== "string" || value.length > 1000) return "";
  if (value.startsWith("/")) return value;

  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function dateValue(value) {
  const parsed = Date.parse(value ?? "");
  return Number.isNaN(parsed) ? 0 : parsed;
}
