import { parseCSV, toCSV } from "./csv.js";
import { chatJSON, loadSettings, saveSettings } from "./llm.js";
import { buildPrompt } from "./prompt.js";
import { FLAG_TEXT, decideBucket, demoClassify, findFlags, redact } from "./rules.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let settings = loadSettings();
let products = [];
let posts = [];
let items = []; // posts med klassifikation

const BUCKETS = [
  ["brug", "Brug i marketing", "Positivt og handler om et produkt. Spørg om lov før brug."],
  ["vurder", "Vurder selv", "Neutralt, blandet eller uden produkt."],
  ["kundeservice", "Til kundeservice", "Utilfredse kunder eller persondata."],
  ["kasser", "Kassér", "Spam og reklame."],
];

function info() {
  $("#data-info").textContent = `${products.length} produkter · ${posts.length} opslag`;
  $("#btn-run").disabled = !(products.length && posts.length);
}

function providerLabel() {
  if (settings.provider === "openrouter") return `OpenRouter · ${settings.openrouterModel}`;
  if (settings.provider === "ollama") return `Ollama · ${settings.ollamaModel}`;
  return "Demo-tilstand";
}

function productName(sku) {
  return products.find((p) => p.sku === sku)?.navn || "";
}

function render() {
  $("#provider-badge").textContent = providerLabel();
  $("#btn-export").disabled = items.length === 0;
  if (!items.length) {
    $("#board").innerHTML = "";
    return;
  }
  $("#board").innerHTML = BUCKETS.map(([key, title, hint]) => {
    const list = items.filter((it) => it.bucket === key);
    return `<div class="col"><h3>${title}<span class="muted">${list.length}</span></h3><p class="hint">${hint}</p>
      ${list.map(card).join("")}</div>`;
  }).join("");
}

function card(it) {
  const flags = it.flags.map((f) => `<span class="tag flag" title="${esc(FLAG_TEXT[f])}">${esc(f)}</span>`).join("");
  const options = BUCKETS.map(([k, t]) => `<option value="${k}" ${k === it.bucket ? "selected" : ""}>${t}</option>`).join("");
  return `<div class="post">
    <div class="meta"><span>${esc(it.kilde)} · ${esc(it.bruger)}</span><span>#${esc(it.id)}</span></div>
    <div class="text">${esc(it.visTekst)}</div>
    ${it.citat ? `<div class="quote">"${esc(it.citat)}"</div>` : ""}
    <div class="why">${esc(it.grund || it.error || "")}</div>
    <div class="tags">
      <span class="tag ${esc(it.stemning)}">${esc(it.stemning || "?")}</span>
      ${it.produkt ? `<span class="tag">${esc(productName(it.produkt))}</span>` : ""}
      ${flags}
    </div>
    <select data-id="${esc(it.id)}" aria-label="Flyt opslag">${options}</select>
  </div>`;
}

async function classify(post) {
  const konkurrenter = $("#competitors").value.split(",").map((s) => s.trim()).filter(Boolean);
  const flags = findFlags(post.tekst, konkurrenter);
  const tekst = $("#redact").checked ? redact(post.tekst) : post.tekst;
  const base = { ...post, visTekst: tekst, flags };
  try {
    const { system, user } = buildPrompt({ ...post, tekst }, products);
    const ai = await chatJSON(settings, { system, user, demoFn: () => demoClassify({ ...post, tekst }, products) });
    const produkt = products.some((p) => p.sku === String(ai.produkt)) ? String(ai.produkt) : "";
    const item = { ...base, ...ai, produkt, brugbar: ai.brugbar === true || ai.brugbar === "true" };
    if (item.citat && $("#redact").checked) item.citat = redact(item.citat);
    item.bucket = decideBucket(item);
    return item;
  } catch (err) {
    return { ...base, error: err.message, bucket: "vurder", stemning: "" };
  }
}

async function run() {
  $("#btn-run").disabled = true;
  items = [];
  render();
  const queue = [...posts];
  let done = 0;
  const workers = Array.from({ length: settings.provider === "ollama" ? 1 : 3 }, async () => {
    while (queue.length) {
      const post = queue.shift();
      items.push(await classify(post));
      done++;
      $("#progress").textContent = `${done} af ${posts.length} opslag sorteret`;
      items.sort((a, b) => Number(a.id) - Number(b.id));
      render();
    }
  });
  await Promise.all(workers);
  $("#btn-run").disabled = false;
}

// Hændelser
$("#file-products").addEventListener("change", async (e) => {
  if (e.target.files[0]) products = parseCSV(await e.target.files[0].text());
  info();
});
$("#file-ugc").addEventListener("change", async (e) => {
  if (e.target.files[0]) posts = parseCSV(await e.target.files[0].text()).filter((p) => p.tekst);
  info();
});
$("#btn-sample").addEventListener("click", async () => {
  products = parseCSV(await (await fetch("eksempel-produkter.csv")).text());
  posts = parseCSV(await (await fetch("eksempel-ugc.csv")).text());
  info();
});
$("#btn-run").addEventListener("click", run);
$("#board").addEventListener("change", (e) => {
  const sel = e.target.closest("select[data-id]");
  if (!sel) return;
  items.find((it) => it.id === sel.dataset.id).bucket = sel.value;
  render();
});
$("#btn-export").addEventListener("click", () => {
  const rows = items.map((it) => ({ ...it, tekst: it.visTekst, produktnavn: productName(it.produkt), flags: it.flags.join(", ") }));
  const csv = toCSV(rows, ["id", "kilde", "bruger", "tekst", "bucket", "stemning", "produkt", "produktnavn", "citat", "grund", "flags"]);
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })),
    download: "ugc-sorteret.csv",
  });
  a.click();
});

// Indstillinger
const dlg = $("#settings");
const showFor = () => dlg.querySelectorAll("[data-for]").forEach((d) => (d.hidden = d.dataset.for !== $("#provider").value));
$("#btn-settings").addEventListener("click", () => {
  $("#provider").value = settings.provider;
  $("#or-key").value = settings.openrouterKey;
  $("#or-model").value = settings.openrouterModel;
  $("#ol-url").value = settings.ollamaUrl;
  $("#ol-model").value = settings.ollamaModel;
  showFor();
  dlg.showModal();
});
$("#provider").addEventListener("change", showFor);
dlg.addEventListener("close", () => {
  settings = {
    provider: $("#provider").value,
    openrouterKey: $("#or-key").value.trim(),
    openrouterModel: $("#or-model").value.trim() || settings.openrouterModel,
    ollamaUrl: $("#ol-url").value.trim() || settings.ollamaUrl,
    ollamaModel: $("#ol-model").value.trim() || settings.ollamaModel,
  };
  saveSettings(settings);
  render();
});

render();
