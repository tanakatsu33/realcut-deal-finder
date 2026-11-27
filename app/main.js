// RealCut: rendering, routing, search, filters and sorting. No network, no framework.
import { deals, CHECKED_ON } from "./data.js";

/* ---------- Deal maths and the honesty signal ---------- */

export function percentOff(deal) {
  return Math.round(((deal.was - deal.price) / deal.was) * 100);
}

export function savingOf(deal) {
  return Math.round((deal.was - deal.price) * 100) / 100;
}

const SIGNALS = {
  real: { key: "real", label: "Real deal", short: "Record low or 30%+ off" },
  good: { key: "good", label: "Good deal", short: "15–29% off, or real extra value" },
  modest: { key: "modest", label: "Modest cut", short: "Under 15% off" },
};

export function signalFor(deal) {
  const pct = percentOff(deal);
  if (deal.recordLow || pct >= 30) return SIGNALS.real;
  if (deal.valuePick || pct >= 15) return SIGNALS.good;
  return SIGNALS.modest;
}

// The rule that produced the signal, in plain words, so a shopper sees why — not just a label.
export function signalReason(deal) {
  const pct = percentOff(deal);
  if (deal.recordLow) return "Record low reported";
  if (pct >= 30) return `${pct}% off · past the 30% line`;
  if (deal.valuePick) return `Only ${pct}% off · value pick`;
  if (pct >= 15) return `${pct}% off · in the 15–29% band`;
  return `Only ${pct}% off · under 15%`;
}

const SORT_LABELS = { saving: "biggest saving", percent: "biggest % off", price: "lowest price" };

/* ---------- Formatting ---------- */

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function formatPrice(value) {
  const text = usd.format(value);
  return text.endsWith(".00") ? text.slice(0, -3) : text;
}

function priceMarkup(value, className) {
  const [dollars, cents] = formatPrice(value).split(".");
  return `<span class="${className}">${dollars}${cents ? `<span class="cents">.${cents}</span>` : ""}</span>`;
}

function formatCheckedDate(iso, style = "short") {
  const date = new Date(`${iso}T12:00:00Z`);
  const options = style === "long"
    ? { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }
    : { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" };
  return date.toLocaleDateString("en-US", options);
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function storeHost(url) {
  return new URL(url).hostname.replace(/^www\./, "");
}

function categoryClass(category) {
  return `cat-${category.toLowerCase().replace(/[^a-z]+/g, "-")}`;
}

/* ---------- Inline SVG icons (no images are loaded) ---------- */

const CATEGORY_ICONS = {
  Audio: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.6"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.6"/>',
  Computers: '<rect x="4" y="5" width="16" height="11" rx="1.6"/><path d="M2 19.5h20"/><path d="M10 8.5h4" opacity=".5"/>',
  Phones: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.5h2"/><circle cx="14" cy="5.5" r=".7"/>',
  TVs: '<rect x="2.5" y="4" width="19" height="12.5" rx="1.6"/><path d="M8 21h8M12 16.5V21"/>',
  Gaming: '<path d="M6.5 8h11a4 4 0 0 1 3.9 4.8l-.8 4a2.4 2.4 0 0 1-4.2 1.1L14.5 16h-5l-1.9 1.9a2.4 2.4 0 0 1-4.2-1.1l-.8-4A4 4 0 0 1 6.5 8z"/><path d="M8 10.5v3.5M6.25 12.25h3.5"/><circle cx="15.5" cy="11.5" r=".8"/><circle cx="17.5" cy="13.5" r=".8"/>',
  Travel: '<rect x="5" y="7" width="14" height="13" rx="2.2"/><path d="M9.5 7V4.5h5V7M9.5 10.5v6M14.5 10.5v6M8 20v1.5M16 20v1.5"/>',
};

const UI_ICONS = {
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
};

function icon(paths, className = "icon") {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths}</svg>`;
}

/* ---------- URL state: filters live in the hash so every view can be linked ---------- */

const DEFAULT_STATE = { q: "", cat: "All", store: "All", min: 0, sort: "saving" };
const SORTS = ["saving", "percent", "price"];
const MIN_DISCOUNTS = [0, 20, 40];

function readStateFromQuery(query) {
  const params = new URLSearchParams(query);
  const min = Number(params.get("min"));
  const sort = params.get("sort");
  return {
    q: params.get("q") ?? "",
    cat: params.get("cat") ?? "All",
    store: params.get("store") ?? "All",
    min: MIN_DISCOUNTS.includes(min) ? min : 0,
    sort: SORTS.includes(sort) ? sort : DEFAULT_STATE.sort,
  };
}

function stateToHash(state) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) {
    if (value !== DEFAULT_STATE[key]) params.set(key, value);
  }
  const query = params.toString();
  return query ? `#/?${query}` : "#/";
}

/* ---------- Filtering and sorting ---------- */

function matchesSearch(deal, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = [deal.title, deal.store, deal.category, deal.blurb, deal.note, signalFor(deal).label].join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

export function filterDeals(list, state) {
  return list.filter((deal) =>
    (state.cat === "All" || deal.category === state.cat) &&
    (state.store === "All" || deal.store === state.store) &&
    percentOff(deal) >= state.min &&
    matchesSearch(deal, state.q));
}

export function sortDeals(list, sort) {
  const sorted = [...list];
  const comparators = {
    percent: (a, b) => percentOff(b) - percentOff(a) || savingOf(b) - savingOf(a),
    saving: (a, b) => savingOf(b) - savingOf(a) || percentOff(b) - percentOff(a),
    price: (a, b) => a.price - b.price,
  };
  return sorted.sort(comparators[sort] ?? comparators.saving);
}

/* ---------- Rendering: header stats and controls ---------- */

const $ = (selector) => document.querySelector(selector);
const unique = (values) => [...new Set(values)];
const CATEGORIES = unique(deals.map((d) => d.category));
const STORES = unique(deals.map((d) => d.store)).sort();

function renderHeroStats() {
  const deepest = Math.max(...deals.map(percentOff));
  const totalSaving = deals.reduce((sum, d) => sum + savingOf(d), 0);
  const realCount = deals.filter((d) => signalFor(d).key === "real").length;
  const stats = [
    [String(deals.length), "deals checked by hand"],
    [`${deepest}%`, "deepest verified cut"],
    [String(realCount), "earn a “Real deal”"],
    [formatPrice(Math.round(totalSaving)), "saved if you bought them all"],
  ];
  $("#hero-stats").innerHTML = stats
    .map(([value, label]) => `<div class="stat"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join("");
}

function renderControls() {
  const counts = (key, value) => deals.filter((d) => d[key] === value).length;
  $("#category-group").insertAdjacentHTML("beforeend", ["All", ...CATEGORIES]
    .map((cat) => `<label class="chip"><input type="radio" name="cat" value="${escapeHtml(cat)}"${cat === "All" ? " checked" : ""}><span>${escapeHtml(cat)}${cat === "All" ? "" : ` <small>${counts("category", cat)}</small>`}</span></label>`)
    .join(""));
  $("#store").innerHTML = ["All", ...STORES]
    .map((store) => `<option value="${escapeHtml(store)}">${store === "All" ? "All stores" : `${escapeHtml(store)} (${counts("store", store)})`}</option>`)
    .join("");
}

function syncControls(state) {
  const form = $("#filters");
  form.q.value = state.q;
  form.store.value = state.store;
  form.sort.value = state.sort;
  for (const input of form.querySelectorAll('input[name="cat"]')) input.checked = input.value === state.cat;
  for (const input of form.querySelectorAll('input[name="min"]')) input.checked = Number(input.value) === state.min;
}

function readControls() {
  const form = $("#filters");
  return {
    q: form.q.value.trim(),
    cat: form.querySelector('input[name="cat"]:checked')?.value ?? "All",
    store: form.store.value,
    min: Number(form.querySelector('input[name="min"]:checked')?.value ?? 0),
    sort: form.sort.value,
  };
}

/* ---------- Rendering: cards ---------- */

function signalMarkup(deal) {
  const signal = signalFor(deal);
  return `<span class="signal signal-${signal.key}"><span class="signal-dot" aria-hidden="true"></span><span class="visually-hidden">Signal: </span>${signal.label}</span>`;
}

function signalRowMarkup(deal) {
  return `<p class="signal-row">${signalMarkup(deal)}<span class="signal-why">${escapeHtml(signalReason(deal))}</span></p>`;
}

function tileMarkup(deal, size = "card") {
  const pct = percentOff(deal);
  return `
    <div class="tile ${size === "detail" ? "tile-detail" : ""}" aria-hidden="true">
      ${icon(CATEGORY_ICONS[deal.category] ?? CATEGORY_ICONS.Computers, "tile-icon")}
      <span class="badge">−${pct}%</span>
      ${deal.recordLow ? `<span class="ribbon">${icon(UI_ICONS.star, "icon")}Record low</span>` : ""}
      ${deal.valuePick ? `<span class="ribbon ribbon-value">${icon(UI_ICONS.star, "icon")}Value pick</span>` : ""}
      <span class="tile-cat">${escapeHtml(deal.category)}</span>
    </div>`;
}

function cardMarkup(deal) {
  const pct = percentOff(deal);
  return `
    <li class="card ${categoryClass(deal.category)}">
      <article aria-labelledby="t-${deal.slug}">
        ${tileMarkup(deal)}
        <div class="card-body">
          <p class="card-store">${escapeHtml(deal.store)}</p>
          <h3 class="card-title" id="t-${deal.slug}"><a class="card-link" href="#/deal/${deal.slug}">${escapeHtml(deal.title)}</a></h3>
          <div class="card-prices">
            ${priceMarkup(deal.price, "price")}
            <s class="was"><span class="visually-hidden">Usual price </span>${formatPrice(deal.was)}</s>
            <span class="pct">${pct}% off</span>
          </div>
          <p class="card-save">You save <strong>${formatPrice(savingOf(deal))}</strong></p>
          <div class="card-signal">${signalRowMarkup(deal)}<p class="card-note">${escapeHtml(deal.note)}</p></div>
          <div class="card-foot">
            <span class="checked">${icon(UI_ICONS.calendar)}Checked <time datetime="${deal.checked}">${formatCheckedDate(deal.checked)}</time></span>
            <a class="store-link" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(deal.store)}${icon(UI_ICONS.external)}<span class="visually-hidden"> — view ${escapeHtml(deal.title)} at the store (opens in a new tab)</span></a>
          </div>
        </div>
      </article>
    </li>`;
}

function renderGrid(state) {
  const results = sortDeals(filterDeals(deals, state), state.sort);
  $("#deal-grid").innerHTML = results.map(cardMarkup).join("");
  $("#empty").hidden = results.length > 0;
  const total = deals.length;
  const shown = results.length === total
    ? `Showing all <strong>${total}</strong> deals`
    : `Showing <strong>${results.length}</strong> of ${total} deals`;
  $("#result-count").innerHTML = results.length
    ? `${shown}<span class="sort-note"> · sorted by ${SORT_LABELS[state.sort]}</span>`
    : `No deals match — 0 of ${total}`;
  $("#reset").hidden = stateToHash(state) === stateToHash({ ...DEFAULT_STATE, sort: state.sort });
}

/* ---------- Rendering: detail view ---------- */

function relatedDeals(deal) {
  const sameCategory = deals.filter((d) => d !== deal && d.category === deal.category);
  const others = sortDeals(deals.filter((d) => d !== deal && d.category !== deal.category), "percent");
  return [...sameCategory, ...others].slice(0, 3);
}

function renderDetail(deal) {
  const pct = percentOff(deal);
  const signal = signalFor(deal);
  const host = storeHost(deal.url);
  $("#detail-view").innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb">
      <a class="back-link" href="${lastGridHash}">${icon(UI_ICONS.back)}All deals</a>
      <span aria-hidden="true">/</span><span>${escapeHtml(deal.category)}</span>
    </nav>
    <article class="detail ${categoryClass(deal.category)}" aria-labelledby="detail-title">
      ${tileMarkup(deal, "detail")}
      <div class="detail-body">
        <p class="card-store">${escapeHtml(deal.store)} · ${escapeHtml(deal.category)}</p>
        <h1 id="detail-title" class="detail-title" tabindex="-1">${escapeHtml(deal.title)}</h1>
        <p class="detail-blurb">${escapeHtml(deal.blurb)}</p>
        <div class="detail-prices">
          ${priceMarkup(deal.price, "price price-xl")}
          <div class="detail-was">
            <s class="was"><span class="visually-hidden">Usual price </span>${formatPrice(deal.was)}</s>
            <span class="pct">${pct}% off</span>
          </div>
        </div>
        <p class="detail-save">You save <strong>${formatPrice(savingOf(deal))}</strong> against the usual price ${escapeHtml(deal.store)} shows.</p>
        <section class="verdict verdict-${signal.key}" aria-labelledby="verdict-h">
          <h2 id="verdict-h" class="verdict-head">${signalMarkup(deal)}<span class="verdict-rule">${escapeHtml(signalReason(deal))}</span></h2>
          <p>${escapeHtml(deal.note)}</p>
        </section>
        <a class="button button-store" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">
          Get it at ${escapeHtml(deal.store)} — ${formatPrice(deal.price)}${icon(UI_ICONS.external)}
          <span class="visually-hidden">(opens ${escapeHtml(host)} in a new tab)</span>
        </a>
        <dl class="facts">
          <div><dt>Store</dt><dd>${escapeHtml(deal.store)} <span class="muted">(${escapeHtml(host)})</span></dd></div>
          <div><dt>Price checked</dt><dd>${icon(UI_ICONS.check)}<time datetime="${deal.checked}">${formatCheckedDate(deal.checked, "long")}</time></dd></div>
          <div><dt>Usual price</dt><dd>${formatPrice(deal.was)}, as shown by ${escapeHtml(deal.store)}</dd></div>
        </dl>
        <p class="fine">Prices can change at any time. Confirm the price at ${escapeHtml(deal.store)} before you buy.</p>
      </div>
    </article>
    <section class="related" aria-labelledby="related-h">
      <h2 id="related-h">More checked deals</h2>
      <ul class="deal-grid deal-grid-compact">${relatedDeals(deal).map(cardMarkup).join("")}</ul>
    </section>`;
}

/* ---------- Routing ---------- */

let lastGridHash = "#/";
let lastDealSlug = null;

function showGrid(state, { focusDeal } = {}) {
  $("#detail-view").hidden = true;
  $("#grid-view").hidden = false;
  $("#how-we-judge").hidden = false;
  syncControls(state);
  renderGrid(state);
  document.title = "RealCut — Black Friday deals, every price checked by hand";
  if (focusDeal) {
    const link = document.querySelector(`.card-link[href="#/deal/${focusDeal}"]`);
    if (link) { link.focus({ preventScroll: true }); link.closest(".card").scrollIntoView({ block: "center" }); }
  }
}

function showDetail(deal) {
  renderDetail(deal);
  $("#grid-view").hidden = true;
  $("#how-we-judge").hidden = true;
  $("#detail-view").hidden = false;
  document.title = `${deal.title} — ${formatPrice(deal.price)} at ${deal.store} · RealCut`;
  window.scrollTo(0, 0);
  $("#detail-title").focus({ preventScroll: true });
}

function route() {
  const hash = window.location.hash;
  const dealMatch = hash.match(/^#\/deal\/([\w-]+)/);
  if (dealMatch) {
    const deal = deals.find((d) => d.slug === dealMatch[1]);
    if (deal) { lastDealSlug = deal.slug; showDetail(deal); return; }
  }
  if (hash.startsWith("#/") || hash === "" || dealMatch) {
    const query = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "";
    lastGridHash = hash.startsWith("#/") && !dealMatch ? hash : "#/";
    const returning = lastDealSlug;
    lastDealSlug = null;
    showGrid(readStateFromQuery(query), { focusDeal: returning });
    return;
  }
  // An in-page anchor such as #how-we-judge: make sure the home view is showing, then scroll to it.
  const target = document.getElementById(hash.slice(1));
  if (!$("#detail-view").hidden) showGrid(readStateFromQuery(lastGridHash.split("?")[1] ?? ""));
  target?.scrollIntoView();
}

/* ---------- Wiring ---------- */

function onControlsChange() {
  const state = readControls();
  lastGridHash = stateToHash(state);
  history.replaceState(null, "", lastGridHash);
  renderGrid(state);
}

function resetFilters() {
  const state = { ...DEFAULT_STATE, sort: readControls().sort };
  syncControls(state);
  onControlsChange();
  $("#q").focus();
}

function init() {
  renderHeroStats();
  renderControls();
  const form = $("#filters");
  form.addEventListener("input", onControlsChange);
  form.addEventListener("change", onControlsChange);
  form.addEventListener("submit", (event) => event.preventDefault());
  $("#reset").addEventListener("click", resetFilters);
  $("#empty-reset").addEventListener("click", resetFilters);
  // The skip link moves focus without touching the hash, so it never leaves a deal page.
  $(".skip-link").addEventListener("click", (event) => { event.preventDefault(); $("#main").focus(); });
  window.addEventListener("hashchange", route);
  route();
}

init();
