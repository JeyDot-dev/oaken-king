import "./styles.css";

import {
  CATEGORIES,
  countForCategory,
  generateBuildName,
  getCategory,
  rankCategory,
  safeImageUrl,
} from "./domain.js";

const API_PATH = "/api/builds";
const LOCAL_STORAGE_KEY = "oaken-archive-local-builds-v2";
const NICKNAME_KEY = "oaken-archive-nickname";
const WIKI_API = "https://oakentower.wiki.gg/api.php";

const state = {
  builds: [],
  activeCategory: "day-10",
  localMode: false,
  apiError: false,
  selectedItem: null,
  searchResults: [],
  searchController: null,
};

const elements = {
  archiveStatus: document.querySelector("#archive-status"),
  statusCopy: document.querySelector("#status-copy"),
  totalBuilds: document.querySelector("#total-builds"),
  categoryTabs: document.querySelector("#category-tabs"),
  categoryContent: document.querySelector("#category-content"),
  dialog: document.querySelector("#submit-dialog"),
  closeDialog: document.querySelector("#close-dialog"),
  cancelDialog: document.querySelector("#cancel-dialog"),
  form: document.querySelector("#build-form"),
  category: document.querySelector("#build-category"),
  author: document.querySelector("#build-author"),
  name: document.querySelector("#build-name"),
  code: document.querySelector("#build-code"),
  champion: document.querySelector("#build-champion"),
  rerollName: document.querySelector("#reroll-name"),
  itemSearch: document.querySelector("#item-search"),
  itemResults: document.querySelector("#item-results"),
  selectedItemName: document.querySelector("#selected-item-name"),
  selectedItemImage: document.querySelector("#selected-item-image"),
  formError: document.querySelector("#form-error"),
  submitBuild: document.querySelector("#submit-build"),
  formStartedAt: document.querySelector("#form-started-at"),
  toastRegion: document.querySelector("#toast-region"),
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

let searchTimer;

init();

async function init() {
  renderCategoryControls();
  bindEvents();
  await loadBuilds();
  if (window.location.hash === "#add") openSubmitDialog();
}

function bindEvents() {
  document.addEventListener("click", handleDocumentClick);
  elements.closeDialog.addEventListener("click", closeSubmitDialog);
  elements.cancelDialog.addEventListener("click", closeSubmitDialog);
  elements.rerollName.addEventListener("click", () => {
    elements.name.value = generateBuildName();
    elements.name.focus();
    elements.name.select();
  });
  elements.form.addEventListener("submit", submitBuild);
  elements.itemSearch.addEventListener("input", handleItemSearch);
  elements.itemResults.addEventListener("click", selectSearchResult);
  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) closeSubmitDialog();
  });
  elements.dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeSubmitDialog();
  });
  elements.categoryContent.addEventListener("error", handleImageError, true);
}

async function loadBuilds() {
  setStatus("Opening the archive…", "loading");

  try {
    const response = await fetch(API_PATH, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) throw new Error(`Archive returned ${response.status}`);
    const payload = await response.json();
    state.builds = Array.isArray(payload.builds) ? payload.builds : [];
    setStatus("Shared archive online", "online");
  } catch (error) {
    if (isLocalPreview()) {
      state.localMode = true;
      state.builds = loadLocalBuilds();
      setStatus("Local preview mode", "preview");
    } else {
      state.apiError = true;
      state.builds = [];
      setStatus("Archive temporarily unavailable", "error");
      showToast("We couldn't reach the archive. Please refresh in a moment.", "error");
      console.error(error);
    }
  }

  renderArchive();
}

function loadLocalBuilds() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) ?? "null");
    if (Array.isArray(saved)) return saved;
  } catch {
    // A malformed local preview should simply fall back to the sample archive.
  }
  return [];
}

function renderCategoryControls() {
  elements.category.innerHTML = CATEGORIES.map(
    (category) => `<option value="${category.id}">${escapeHtml(category.label)}</option>`,
  ).join("");

  elements.categoryTabs.innerHTML = CATEGORIES.map((category) => {
    const isActive = category.id === state.activeCategory;
    return `
      <button
        class="category-tab${isActive ? " is-active" : ""}"
        type="button"
        data-category="${category.id}"
        aria-pressed="${isActive}"
      >
        <span class="tab-day">${category.id === "endless" ? "Mode" : "Day"}</span>
        <strong>${category.short}</strong>
        <span class="tab-count" data-count-for="${category.id}">0</span>
      </button>
    `;
  }).join("");
}

function renderArchive() {
  elements.totalBuilds.textContent = String(state.builds.length);

  for (const category of CATEGORIES) {
    const count = countForCategory(state.builds, category.id);
    const counter = elements.categoryTabs.querySelector(`[data-count-for="${category.id}"]`);
    if (counter) counter.textContent = String(count);
  }

  for (const tab of elements.categoryTabs.querySelectorAll("[data-category]")) {
    const active = tab.dataset.category === state.activeCategory;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-pressed", String(active));
  }

  renderActiveCategory();
}

function renderActiveCategory() {
  const category = getCategory(state.activeCategory);
  const { champion, history } = rankCategory(state.builds, state.activeCategory);

  if (!champion) {
    elements.categoryContent.innerHTML = renderEmptyCategory(category);
    return;
  }

  elements.categoryContent.innerHTML = `
    ${renderChampion(champion, category)}
    ${renderHistory(history, category)}
  `;
}

function renderChampion(build, category) {
  const imageUrl = safeImageUrl(build.imageUrl);
  const date = formatDate(build.createdAt);
  const codePreview = shortenCode(build.code);

  return `
    <article class="champion-card">
      <div class="champion-art">
        <div class="art-orbit orbit-one"></div>
        <div class="art-orbit orbit-two"></div>
        <span class="leaf leaf-one">◆</span>
        <span class="leaf leaf-two">◆</span>
        <span class="leaf leaf-three">◆</span>
        <div class="champion-item-image${imageUrl ? "" : " image-missing"}">
          ${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(build.itemName)}" referrerpolicy="no-referrer" />` : itemPlaceholder()}
        </div>
        <div class="item-plaque">
          <small>Main item</small>
          <strong>${escapeHtml(build.itemName)}</strong>
        </div>
      </div>

      <div class="champion-details">
        <div class="crown-label">
          <svg viewBox="0 0 26 22" aria-hidden="true"><path d="m2 6 5 5 6-9 6 9 5-5-3 13H5L2 6Z" /></svg>
          <span>Reigning champion · ${escapeHtml(category.label)}</span>
        </div>
        <p class="champion-eyebrow">${escapeHtml(category.eyebrow)}</p>
        <h3>${escapeHtml(build.name)}</h3>
        <div class="build-byline">
          <span class="author-rune">${escapeHtml(initials(build.author))}</span>
          <span>Forged by <strong>${escapeHtml(build.author)}</strong></span>
          <i></i>
          <span>${date}</span>
        </div>

        <div class="code-vault">
          <div>
            <small>Build code</small>
            <code>${escapeHtml(codePreview)}</code>
          </div>
          <button class="copy-button" type="button" data-copy-id="${escapeHtml(build.id)}">
            <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/></svg>
            <span>Copy code</span>
          </button>
        </div>

        <button class="challenge-link" type="button" data-open-submit>
          Think you can beat it? Add your challenger
          <span>→</span>
        </button>
      </div>
    </article>
  `;
}

function renderHistory(history, category) {
  const cards = history.length
    ? history.map(renderHistoryCard).join("")
    : `
      <div class="history-empty">
        <span>✦</span>
        <div><strong>No challengers—yet.</strong><p>Will you be the first to test this crown?</p></div>
        <button type="button" data-open-submit>Enter a build →</button>
      </div>
    `;

  return `
    <section class="history-section" aria-labelledby="history-title">
      <div class="history-heading">
        <div>
          <p class="section-kicker">Every attempt remembered</p>
          <h3 id="history-title">${escapeHtml(category.label)} history</h3>
        </div>
        <span>${history.length} ${history.length === 1 ? "challenger" : "challengers"}</span>
      </div>
      <div class="history-list">${cards}</div>
    </section>
  `;
}

function renderHistoryCard(build, index) {
  const imageUrl = safeImageUrl(build.imageUrl);
  return `
    <article class="history-card">
      <div class="history-rank">${String(index + 2).padStart(2, "0")}</div>
      <div class="history-image${imageUrl ? "" : " image-missing"}">
        ${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="" referrerpolicy="no-referrer" />` : itemPlaceholder()}
      </div>
      <div class="history-title">
        <small>${escapeHtml(build.itemName)}</small>
        <strong>${escapeHtml(build.name)}</strong>
      </div>
      <div class="history-author">
        <small>Built by</small>
        <span>${escapeHtml(build.author)}</span>
      </div>
      <div class="history-date">
        <small>Entered</small>
        <span>${formatDate(build.createdAt)}</span>
      </div>
      <button class="history-copy" type="button" data-copy-id="${escapeHtml(build.id)}" aria-label="Copy code for ${escapeHtml(build.name)}">
        <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/></svg>
        <span>Copy</span>
      </button>
    </article>
  `;
}

function renderEmptyCategory(category) {
  return `
    <section class="empty-category">
      <div class="empty-art" aria-hidden="true">
        <svg viewBox="0 0 120 120"><path d="M60 13v94M60 30C44 15 28 23 22 37c14-2 27 8 32 23M60 51c17-17 34-9 41 5-16-2-29 11-34 28M60 76c-14-12-27-3-32 9 13-2 23 6 28 17" /></svg>
        <span>?</span>
      </div>
      <div>
        <p class="section-kicker">${escapeHtml(category.eyebrow)}</p>
        <h3>The ${escapeHtml(category.label)} throne is empty.</h3>
        <p>No build has been preserved in this record book. The first challenger becomes its founding champion.</p>
        <button class="button button-primary" type="button" data-open-submit>Claim the first crown</button>
      </div>
    </section>
    ${state.apiError ? `<p class="archive-error">The shared archive could not be reached, so submissions are paused.</p>` : ""}
  `;
}

function handleDocumentClick(event) {
  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton) {
    state.activeCategory = categoryButton.dataset.category;
    renderArchive();
    document.querySelector(".archive")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const copyButton = event.target.closest("[data-copy-id]");
  if (copyButton) {
    copyBuildCode(copyButton.dataset.copyId, copyButton);
    return;
  }

  if (event.target.closest("[data-open-submit]")) openSubmitDialog();
}

async function copyBuildCode(buildId, button) {
  const build = state.builds.find((entry) => entry.id === buildId);
  if (!build) return;

  try {
    await navigator.clipboard.writeText(build.code);
    const label = button.querySelector("span");
    const previous = label?.textContent;
    button.classList.add("is-copied");
    if (label) label.textContent = "Copied!";
    showToast(`${build.name} is ready to paste.`, "success");
    window.setTimeout(() => {
      button.classList.remove("is-copied");
      if (label && previous) label.textContent = previous;
    }, 1800);
  } catch {
    showToast("Your browser blocked the clipboard. Select and copy the code manually.", "error");
  }
}

function openSubmitDialog() {
  elements.form.reset();
  elements.category.value = state.activeCategory;
  elements.author.value = localStorage.getItem(NICKNAME_KEY) ?? "";
  elements.name.value = generateBuildName();
  elements.champion.checked = true;
  elements.formStartedAt.value = String(Date.now());
  elements.formError.hidden = true;
  state.selectedItem = null;
  state.searchResults = [];
  elements.selectedItemName.value = "";
  elements.selectedItemImage.value = "";
  renderPickerPrompt();
  elements.dialog.showModal();
  document.body.classList.add("dialog-open");
  window.setTimeout(() => (elements.author.value ? elements.code.focus() : elements.author.focus()), 50);
}

function closeSubmitDialog() {
  if (elements.dialog.open) elements.dialog.close();
  document.body.classList.remove("dialog-open");
  state.searchController?.abort();
  clearTimeout(searchTimer);
}

function handleItemSearch() {
  clearTimeout(searchTimer);
  state.searchController?.abort();
  const query = elements.itemSearch.value.trim();

  if (query.length < 2) {
    renderPickerPrompt();
    return;
  }

  elements.itemResults.innerHTML = `
    <div class="picker-loading" aria-label="Searching item images">
      <span></span><span></span><span></span>
      <small>Searching the wiki…</small>
    </div>
  `;

  searchTimer = window.setTimeout(() => searchWikiItems(query), 320);
}

async function searchWikiItems(query) {
  state.searchController = new AbortController();
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: "6",
    gsrlimit: "12",
    prop: "imageinfo",
    iiprop: "url",
    iiurlwidth: "180",
  });

  try {
    const response = await fetch(`${WIKI_API}?${params}`, {
      signal: state.searchController.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("Wiki search failed");
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.info || "Wiki search failed");
    const pages = Object.values(payload.query?.pages ?? {});

    state.searchResults = pages
      .map((page) => {
        const info = page.imageinfo?.[0];
        const imageUrl = safeImageUrl(info?.url);
        const thumbnailUrl = safeImageUrl(info?.thumburl ?? info?.url);
        return {
          name: cleanFileName(page.title),
          imageUrl,
          thumbnailUrl,
        };
      })
      .filter((item) => item.imageUrl && item.thumbnailUrl)
      .sort((a, b) => relevanceScore(a.name, query) - relevanceScore(b.name, query));

    renderSearchResults(query);
  } catch (error) {
    if (error.name === "AbortError") return;
    elements.itemResults.innerHTML = `
      <div class="picker-message">
        <strong>The wiki didn't answer.</strong>
        <span>Check your connection, then try the search again.</span>
      </div>
    `;
  }
}

function renderSearchResults(query) {
  if (!state.searchResults.length) {
    elements.itemResults.innerHTML = `
      <div class="picker-message">
        <strong>No item images for “${escapeHtml(query)}”</strong>
        <span>Try a shorter name or check the spelling.</span>
      </div>
    `;
    return;
  }

  elements.itemResults.innerHTML = `
    <div class="item-grid">
      ${state.searchResults.map((item, index) => `
        <button class="item-option${state.selectedItem?.imageUrl === item.imageUrl ? " is-selected" : ""}" type="button" data-item-index="${index}">
          <span class="item-option-image"><img src="${escapeHtml(item.thumbnailUrl)}" alt="" referrerpolicy="no-referrer" /></span>
          <span>${escapeHtml(item.name)}</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 10 3 3 7-7" /></svg>
        </button>
      `).join("")}
    </div>
  `;
}

function selectSearchResult(event) {
  const option = event.target.closest("[data-item-index]");
  if (!option) return;
  const item = state.searchResults[Number(option.dataset.itemIndex)];
  if (!item) return;

  state.selectedItem = item;
  elements.selectedItemName.value = item.name;
  elements.selectedItemImage.value = item.imageUrl;
  for (const result of elements.itemResults.querySelectorAll(".item-option")) {
    result.classList.toggle("is-selected", result === option);
  }
  showToast(`${item.name} selected.`, "success");
}

function renderPickerPrompt() {
  elements.itemResults.innerHTML = `
    <div class="picker-prompt">
      <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8v48M32 18C21 8 12 14 9 22c9-1 17 5 19 14M32 29c11-10 20-5 24 3-10-1-17 6-20 16" /></svg>
      <strong>Find the build's defining item</strong>
      <span>Type at least two letters to search 160+ item images.</span>
    </div>
  `;
}

async function submitBuild(event) {
  event.preventDefault();
  elements.formError.hidden = true;

  if (!state.selectedItem) {
    showFormError("Choose the build's main item from the wiki results.");
    elements.itemSearch.focus();
    return;
  }

  const submission = {
    category: elements.category.value,
    author: elements.author.value.trim(),
    name: elements.name.value.trim(),
    code: elements.code.value.trim(),
    itemName: state.selectedItem.name,
    imageUrl: state.selectedItem.imageUrl,
    claimedChampion: elements.champion.checked,
    website: document.querySelector("#website").value,
    startedAt: Number(elements.formStartedAt.value),
  };

  if (!submission.author || !submission.name || !submission.code) {
    showFormError("Add your nickname, a build name, and the game build code.");
    return;
  }

  setSubmitting(true);

  try {
    const build = state.localMode ? saveLocalSubmission(submission) : await saveRemoteSubmission(submission);
    state.builds = [build, ...state.builds.filter((entry) => entry.id !== build.id)];
    state.activeCategory = build.category;
    localStorage.setItem(NICKNAME_KEY, build.author);
    renderArchive();
    closeSubmitDialog();
    showToast(build.claimedChampion ? `${build.name} has taken the crown.` : `${build.name} entered the record book.`, "success");
  } catch (error) {
    showFormError(error.message || "The build could not be preserved. Please try again.");
  } finally {
    setSubmitting(false);
  }
}

async function saveRemoteSubmission(submission) {
  const response = await fetch(API_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(submission),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "The archive refused this build.");
  return payload.build;
}

function saveLocalSubmission(submission) {
  const now = new Date().toISOString();
  const build = {
    id: crypto.randomUUID(),
    ...submission,
    website: undefined,
    startedAt: undefined,
    createdAt: now,
    crownedAt: submission.claimedChampion ? now : null,
  };
  const nextBuilds = [build, ...state.builds];
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextBuilds));
  return build;
}

function setSubmitting(submitting) {
  elements.submitBuild.disabled = submitting;
  elements.submitBuild.classList.toggle("is-loading", submitting);
  const label = elements.submitBuild.querySelector("span");
  if (label) label.textContent = submitting ? "Preserving…" : "Preserve this build";
}

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
  elements.formError.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function handleImageError(event) {
  if (!(event.target instanceof HTMLImageElement)) return;
  const container = event.target.parentElement;
  if (!container) return;
  container.classList.add("image-missing");
  event.target.replaceWith(createPlaceholderNode());
}

function createPlaceholderNode() {
  const template = document.createElement("template");
  template.innerHTML = itemPlaceholder();
  return template.content.firstElementChild;
}

function itemPlaceholder() {
  return `<svg class="item-placeholder" viewBox="0 0 72 72" aria-hidden="true"><path d="M36 8v56M36 19C24 8 14 15 10 24c10-1 19 6 22 16M36 33c12-12 23-6 28 4-11-1-20 8-23 19" /></svg>`;
}

function setStatus(copy, mode) {
  elements.statusCopy.textContent = copy;
  elements.archiveStatus.dataset.status = mode;
}

function showToast(message, mode = "success") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${mode}`;
  toast.innerHTML = `
    <span>${mode === "success" ? "✓" : "!"}</span>
    <p>${escapeHtml(message)}</p>
  `;
  elements.toastRegion.append(toast);
  window.setTimeout(() => toast.classList.add("is-visible"), 10);
  window.setTimeout(() => {
    toast.classList.remove("is-visible");
    window.setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function cleanFileName(title) {
  return String(title ?? "")
    .replace(/^File:/i, "")
    .replace(/\.(png|jpe?g|webp|gif|svg)$/i, "")
    .replaceAll("_", " ");
}

function relevanceScore(name, query) {
  const normalizedName = name.toLowerCase();
  const normalizedQuery = query.toLowerCase();
  if (normalizedName === normalizedQuery) return 0;
  if (normalizedName.startsWith(normalizedQuery)) return 1;
  if (normalizedName.includes(normalizedQuery)) return 2;
  return 3;
}

function shortenCode(code) {
  const normalized = String(code ?? "").replace(/\s+/g, " ").trim();
  return normalized.length > 52 ? `${normalized.slice(0, 49)}…` : normalized;
}

function initials(name) {
  return String(name ?? "?")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown date" : dateFormatter.format(date);
}

function isLocalPreview() {
  return ["localhost", "127.0.0.1", "0.0.0.0"].includes(window.location.hostname);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
