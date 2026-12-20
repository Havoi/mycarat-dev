import {hasDiamonds, quoteFor} from './pricing.js'
import {previewRequestAction,startTracking} from './requests.js'
import {briefs, saveBrief} from './account.js'
import {linkConsultation} from './services.js'
import {normalisePreferences, recallPreferences, preferenceSummary, rememberPreferences, savedPieces} from './preferences.js'
import { href, icon, pieceTypes, breadcrumbs, escapeHTML as escapeHtml } from "./view.js";
import { merchantEmail, mailDraft, whatsappDraft } from "./contact.js";

const occasions = { anniversary: "Anniversary", engagement: "Engagement", wedding: "Wedding", festive: "Festive", gift: "A gift", everyday: "Everyday wear", special: "A celebration", self: "For myself", exploring: "Just exploring" };
const tastes = { everyday: "Minimal", classic: "Classic", bold: "Bold", modern: "Modern", vintage: "Vintage" };
const budgets = [
  { id: "open", label: "Open to ideas" },
  { id: "50", label: "Up to ₹50,000", max: 50000 },
  { id: "75", label: "Up to ₹75,000", max: 75000 },
  { id: "100", label: "Up to ₹1 lakh", max: 100000 },
  { id: "300", label: "Up to ₹3 lakh", max: 300000 },
  { id: "above", label: "Above ₹3 lakh", min: 300000 },
];
const types = { rings: "Ring", pendants: "Pendant", earrings: "Earrings", bracelets: "Bracelet", necklaces: "Necklace", bangles: "Bangle", chains: "Chain", mangalsutras: "Mangalsutra", "pendant-sets": "Pendant set", children: "Children’s jewellery enquiry", watches: "Watch enquiry" };
const golds = { yellow: "Yellow gold", rose: "Rose gold", white: "White gold" };
const origins = { natural: "Natural diamond", lab: "Lab-grown diamond" };
const materials = { gold: "Gold", diamonds: "Diamonds", silver: "Silver", gemstones: "Gemstones", other: "Other materials", "gold-coins": "Gold coins", "gold-bars": "Gold bars" };
const inspirations = { heirloom: "A keepsake", sketch: "A sketch", occasion: "An occasion" };
const jewelleryTopics = { choosing: "Choosing a piece", materials: "Metals & stones", price: "Pricing", fit:"Size & fit", delivery: "Delivery date" };
const bullionTopics = { weight: "Weight & purity", gift: "Gifting", price: "Pricing" };
const consultationReasons = {
  quote: {topic: "price", notes: "Please confirm today’s price and the cost of my selected options."},
  fit: {topic: "fit", notes: "My ring size is pending. Can you help me measure and confirm my size before this ring is made?"},
  delivery: {topic: "delivery", notes: "Can this arrive before my gift date?"},
};
const drafts = new Map();
// A product's spec changes as it is edited. Link only the history entries
// opened from this brief, never every visit to the same catalogue piece.
const linkedDrafts = new Map();
const editKey = "my-carat:studio-piece-edit:v1";
const selectionKeys = ["metal", "origin", "spec"];
let editingPiece;

// Keep one temporary text copy while the product editor is open. A mobile
// reload can recover it, but a file and its unsaved name stay in memory only.
function enterEditor(link, params, work) {
  editingPiece = {link, params};
  const draft = work.draft || work.resume;
  const {file, fileName, stage, detailsOpen, ...fields} = draft || {};
  const resume = draft ? {...fields, fileName:file ? "" : fileName} : null;
  const initial = selectionKeys.filter(key => params.has(key)).map(key => [key,params.get(key)]);
  try {
    sessionStorage.setItem(editKey, JSON.stringify({
      id:link.id, page:work.page, savedId:work.savedId, resume, initial, reattach:Boolean(file || work.reattach),
    }));
  } catch {}
}

function recoverEditor(link) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(editKey));
    if (saved?.id !== link.id || !["custom","consult"].includes(saved.page)) return;
    const {id, page, savedId, resume, initial, reattach} = saved;
    editingPiece = {link, params:new URLSearchParams(initial)};
    linkedDrafts.set(id, {id, page, savedId, resume, reattach});
  } catch {}
}

// Read the outgoing editor's final selection before the router remounts the
// studio. Back uses the editor URL, while an explicit return carries a spec.
function followPieceEdit({oldURL}) {
  const previous = editingPiece;
  editingPiece = null;
  if (previous?.link) {
    try { sessionStorage.removeItem(editKey); } catch {}
  }
  const restored = history.state?.studioEdit;
  const link = previous?.opening || restored || previous?.link;
  const work = linkedDrafts.get(link?.id);
  if (!work) return;
  const [path, query] = location.hash.split("?");
  const params = new URLSearchParams(query);
  const samePiece = params.get("piece") === link.piece;
  if (path === "#/piece/" + link.piece || (samePiece && ["#/customise-design", "#/customise-price"].includes(path))) {
    enterEditor(link, params, work);
  } else if (previous?.link?.id === link.id && path === "#/" + work.page && (restored || samePiece)) {
    const final = restored ? new URLSearchParams(new URL(oldURL).hash.split("?")[1]) : params;
    // Passing back through an unchanged, older editor must not undo later work.
    if (!restored || selectionKeys.some(key => previous.params.get(key) !== final.get(key))) {
      work.selection = {piece:previous.link.piece, params:final};
    }
    if (work.draft) work.draft.stage = "form";
  } else return;
  if (link !== restored) history.replaceState({...history.state, studioEdit:link}, "");
}

if (typeof window !== "undefined") {
  if (history.state?.studioEdit) recoverEditor(history.state.studioEdit);
  window.addEventListener("hashchange", followPieceEdit, true);
}

const referenceFormats = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

function referenceType(file) {
  if (file.type && file.type !== "application/octet-stream") {
    return Object.values(referenceFormats).includes(file.type) ? file.type : "";
  }
  const extension = file.name.split(".").pop().toLowerCase();
  return Object.hasOwn(referenceFormats, extension) ? referenceFormats[extension] : "";
}

function photoPreview(file) {
  const type = referenceType(file);
  return URL.createObjectURL(file.type === type ? file : new Blob([file], { type }));
}

async function matchesPhotoFormat(file, type) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...bytes);
  if (type === "image/webp") return signature.startsWith("RIFF") && signature.slice(8) === "WEBP";
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  return signature.startsWith("\x89PNG\r\n\x1a\n");
}

async function matchesPdfFormat(file) {
  const header = await file.slice(0, 16).text();
  if (!/^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(header)) return false;
  const tail = await file.slice(-4096).text();
  const end = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail);
  if (!end) return false;
  const offset = Number(end[1]);
  if (!Number.isSafeInteger(offset) || offset < 8 || offset >= file.size) return false;
  const ref = await file.slice(offset, offset + 4096).text();
  return /^xref\b/.test(ref) || (/^\d+\s+\d+\s+obj\b/.test(ref) && /\/Type\s*\/XRef\b/.test(ref));
}

function choiceGroup(key, legend, choices, selected) {
  return `<fieldset class="studio-field studio-source studio-source--${key}">
    <legend>${escapeHtml(legend)}</legend>
    <div class="studio-source-options">${Object.entries(choices).map(([id, label]) =>
      `<label><input type="radio" name="${key}" value="${escapeHtml(id)}"${id === selected ? " checked" : ""}><span>${escapeHtml(label)}</span></label>`
    ).join("")}</div></fieldset>`;
}

function option(value, label, selected) {
  return `<option value="${escapeHtml(value)}"${value === selected ? " selected" : ""}>${escapeHtml(label)}</option>`;
}

function selectField(key, label, options, selected, placeholder, required = false) {
  const choices = options.map(([value, name]) => option(value, name, selected)).join("");
  return `<div class="studio-field">
    <label for="studio-${key}">${escapeHtml(label)}</label>
    <div class="studio-select"><select id="studio-${key}" name="${key}"${required ? " required" : ""}>${placeholder ? option("", placeholder, selected) : ""}${choices}</select></div>
    <span class="studio-error" id="studio-error-${key}" hidden></span>
  </div>`;
}

function imageFor(product, metal) {
  const finish = product?.finishes?.find(item => item.id === metal) || product?.finishes?.[0];
  return finish?.images?.[0]?.src || "";
}

function productPath(product) {
  return `#/piece/${encodeURIComponent(product.id)}`;
}

const choice = (options, value) => Object.hasOwn(options, value) ? value : "";

function pieceSelection(piece, selection = {}) {
  const preferences = normalisePreferences(selection.preferences);
  const metal = piece?.finishes?.find(f => f.id === selection.metal)?.id || piece?.finishes?.[0]?.id;
  return {
    id: piece?.id || "", preferences,
    metal: metal || choice(golds, selection.metal),
    origin: piece && !hasDiamonds(piece, preferences) ? "" : choice(origins, selection.origin),
  };
}

export function mountStudio(container, { route, products, media = {}, money, catalogueDate, notify }) {
  const isConsult = route.page === "consult";
  const page = isConsult ? "consult" : "custom";
  const linked = linkedDrafts.get(history.state?.studioEdit?.id);
  const briefId = linked?.savedId || history.state?.studioBrief || route.params?.get("brief");
  const saved = briefId && briefs().find(row => row.id === Number(briefId) && row.page === page && row.draft);
  let savedId = saved?.id;
  const start = linked?.resume || saved?.draft;
  const params = start ? new URLSearchParams() : route.params || new URLSearchParams();
  const catalogue = Array.isArray(products) ? products : [];
  const getPiece = id => id ? catalogue.find(product => product.id === id) : undefined;
  const fromPiece = getPiece(start?.piece || params.get("piece"));
  const second = isConsult && fromPiece && getPiece(start?.compare?.id || params.get("compare"));
  const compare = second && second !== fromPiece ? pieceSelection(second, start?.compare || savedPieces(second)[0]) : null;
  const spec = params.get("spec");
  const first = compare && !start ? savedPieces(fromPiece)[0] : null;
  const requestedPrefs = recallPreferences(spec);
  const initial = pieceSelection(fromPiece, {
    metal: start?.metal ?? (choice(golds, params.get("metal")) || first?.metal),
    origin: start?.origin ?? (choice(origins, params.get("origin")) || first?.origin),
    preferences: start?.selectedPrefs || (Object.keys(requestedPrefs).length ? requestedPrefs : first?.preferences),
  });
  const material = choice(materials, start?.material || params.get("material"));
  const inspiration = !isConsult ? choice(inspirations, start?.inspiration || params.get("inspiration")) : "";
  const requestedType = !isConsult ? choice(types, start?.type || params.get("type")) : "";
  const occasion = choice(occasions, start?.occasion || params.get("occasion"));
  const taste = choice(tastes, start?.taste || params.get("taste"));
  const cap = normalisePreferences({budget:start?.cap || params.get("cap")}).budget || "";
  const reason = isConsult ? choice(consultationReasons, params.get("reason")) : "";
  const prompt = consultationReasons[reason];
  const referenceHandle=params.get("reference")||""
  const reference=/^[a-z0-9-]{1,200}$/.test(referenceHandle) ? new URL("/products/"+referenceHandle,location.origin).href : ""
  // Keep unsaved work separate for each product selection or gift search.
  const signature = linked?.signature || JSON.stringify([page, reference, reason, spec, initial, compare, material, inspiration, requestedType, occasion, taste, cap, briefId]);
  const work = linked || (!start && drafts.get(signature)) || {page, signature, savedId};
  const draft = work.draft ||= {
    stage: "form", source: start?.source === "idea" || !fromPiece ? "idea" : "collection", piece: initial.id,
    type: requestedType || fromPiece?.type || "", metal: start?.metal === "" ? "" : initial.metal,
    origin: initial.origin, selectedPrefs: initial.preferences, compare,
    material, inspiration, occasion, taste, cap,
    topic: start ? choice({...jewelleryTopics, ...bullionTopics}, start.topic) : compare ? "choosing" : prompt?.topic || "",
    budget: budgets.some(b => b.id === start?.budget) ? start.budget : cap || initial.preferences.budget ? "exact" : "open",
    reference: typeof start?.reference === "string" ? start.reference : reference,
    notes: typeof start?.notes === "string" ? start.notes : reference ? "Please advise me about "+reference : prompt?.notes || "",
    file: null, fileName: typeof start?.fileName === "string" ? start.fileName : "",
    detailsOpen: Boolean(fromPiece || initial.origin || initial.metal || reference || occasion || taste || cap),
  };
  delete work.resume;
  if (!start) drafts.set(signature, work);
  if (work.selection) {
    const {piece, params} = work.selection;
    delete work.selection;
    const product = getPiece(piece);
    if (product && (piece === draft.piece || piece === draft.compare?.id)) {
      const selection = pieceSelection(product, {
        metal: params.get("metal"), origin: params.get("origin"), preferences: recallPreferences(params.get("spec")),
      });
      // The studio's spending limit is sent to the editor for guidance. It
      // should not become a second budget or replace a saved piece's own limit.
      if (Number(selection.preferences.budget) === selectedBudget().max) {
        const original = selectionFor(product).preferences.budget;
        if (original) selection.preferences.budget = original;
        else delete selection.preferences.budget;
      }
      if (piece === draft.compare?.id) draft.compare = selection;
      else applyPiece(selection);
    }
  }
  let photoUrl = draft.file && referenceType(draft.file) !== "application/pdf" ? photoPreview(draft.file) : "";
  let downloadUrl = "";
  let checkingPhoto = "";
  let mounted = true;
  const root = document.createElement("section");
  root.className = `studio studio--${page} shell`;
  root.setAttribute("aria-labelledby", "studio-title");
  const hero = (isConsult ? media.consult : media.custom) || media.solitaire || imageFor(fromPiece, draft.metal);
  root.innerHTML = `
    ${breadcrumbs([["Home", "#/"], [isConsult ? "Consult" : "Design your own"]])}
    <div class="studio-layout">
      <div class="studio-hero">
        ${hero ? `<div class="studio-portrait"><img class="studio-hero-image" src="${escapeHtml(hero)}" alt="" decoding="async" fetchpriority="high"></div>` : ""}
        <div class="studio-hero-copy">
          <h1 id="studio-title" tabindex="-1">${isConsult ? "Consult a <em>jeweller</em>" : "Make your <em>own</em>"}</h1>
          <p>${isConsult ? "Ask about a piece, a price or a stone." : "Start with a sketch, a keepsake or a piece you love."}</p>
        </div>
      </div>
      <div class="studio-panel"></div>
    </div>`;
  container.replaceChildren(root);
  const heroImage = root.querySelector(".studio-hero-image");
  heroImage?.addEventListener("error", () => heroImage.remove(), { once: true });
  const panel = root.querySelector(".studio-panel");

  function isBullion() {
    return draft.material === "gold-coins" || draft.material === "gold-bars";
  }

  function offersCatalogue() {
    return !draft.material || ["gold", "diamonds", "gemstones"].includes(draft.material);
  }

  function syncHero() {
    if (!heroImage) return;
    const useDesk = !isConsult && !isBullion() && draft.source === "idea" && draft.inspiration && media.designDesk;
    const picture = useDesk ? media.designDesk : hero;
    if (heroImage.getAttribute("src") !== picture) heroImage.src = picture;
    root.dataset.inspiration = useDesk ? draft.inspiration : "";
    const captions = {
      sketch: "Tell the jeweller which lines and details from your drawing you want to keep.",
      heirloom: "Choose a detail from a piece you treasure and imagine its next form.",
      occasion: "Begin with the person, the occasion and how the piece will be worn.",
    };
    if (!isConsult) root.querySelector(".studio-hero-copy p").textContent = (useDesk && captions[draft.inspiration])
      || "Start with a sketch, a keepsake or a piece you love.";
  }

  function selectedPiece() {
    if (isBullion() || (isConsult && !offersCatalogue() && !fromPiece)) return undefined;
    return isConsult || draft.source === "collection" ? getPiece(draft.piece) : undefined;
  }

  function comparisonPiece() {
    return draft.compare && selectedPiece() && getPiece(draft.compare.id);
  }

  function selectionFor(piece) {
    return piece.id === draft.compare?.id ? draft.compare : {metal:draft.metal, origin:draft.origin, preferences:draft.selectedPrefs};
  }

  function attributesFor(piece) {
    const {metal, origin, preferences} = selectionFor(piece);
    const finish = piece.finishes?.find(item => item.id === metal);
    const {purity, grade, manual, size, measurement, engraving, script, shape, stone, budget} = preferences;
    return [
      [purity,finish?.label].filter(Boolean).join(" "),
      hasDiamonds(piece, preferences) && origins[origin], grade, manual, shape,
      stone === "None" ? "No stones" : stone, size && "Size " + size, measurement,
      engraving && `“${engraving}”`, script,
      budget && budget !== draft.cap && "Budget " + money(budget),
    ].filter(Boolean).join(" · ");
  }

  function pieceDestination(piece, selection = {}) {
    const budget = selectedBudget();
    const gift = draft.cap || draft.taste || draft.occasion === 'gift'
      ? {occasion:draft.occasion, taste:draft.taste, cap:budget.max || ''} : {};
    const preferences = {...selection.preferences};
    if (budget.max) preferences.budget = String(budget.max);
    const path = productPath(piece);
    const original = history.state?.fromPiece;
    if (selection.preferences && original?.split('?')[0] === path && fromPiece === piece &&
        draft.metal === initial.metal && draft.origin === initial.origin &&
        draft.occasion === occasion && draft.taste === taste && draft.cap === cap &&
        String(budget.max || '') === String(cap || initial.preferences.budget || '')) return original;
    return href(path, {
      origin:hasDiamonds(piece,preferences) ? selection.origin || draft.origin || 'lab' : '',
      metal:piece.finishes.find(f => f.id === (selection.metal || draft.metal))?.id,
      from:Object.keys(gift).length ? href('#/gifts',gift) : '',
      ...gift, spec:rememberPreferences(preferences)
    });
  }

  function pieceBlock(piece, showSelections = true) {
    if (!piece) return "";
    const src = imageFor(piece, selectionFor(piece).metal);
    const attributes = attributesFor(piece);
    const other = comparisonPiece();
    const label = other ? (piece === other ? "Second piece" : "First piece") : isConsult ? "Piece to discuss" : "Starting piece";
    return `<div class="studio-piece">
      ${src ? `<img src="${escapeHtml(src)}" alt="" decoding="async">` : ""}
      <div><span>${label}</span>
      <strong><a class="studio-return" data-studio-piece="${escapeHtml(piece.id)}" href="${escapeHtml(pieceDestination(piece,selectionFor(piece)))}">${escapeHtml(pieceLabel(piece))} ${icon('right',14)}</a></strong>
      ${showSelections && attributes ? `<p>${escapeHtml(attributes)}</p>` : ""}
      </div></div>`;
  }

  function pieceSelect() {
    const piece = selectedPiece();
    return `<div class="studio-field studio-chooser">
      <button id="studio-piece" type="button" name="piece" data-action="choose-piece" aria-haspopup="dialog">
        ${icon('search',18)} ${comparisonPiece() ? "Change first piece" : piece ? "Change piece" : isConsult ? "Choose a piece to discuss" : "Choose a starting piece"}
      </button>
      ${isConsult && piece ? `<button type="button" class="studio-link" data-action="clear-piece">${comparisonPiece() ? "Remove first piece" : "Remove piece"}</button>` : ""}
      ${comparisonPiece() ? '<button type="button" class="studio-link" data-action="clear-compare">Remove second piece</button>' : ""}
      <span class="studio-error" id="studio-error-piece" hidden></span>
    </div>`;
  }

  function applyPiece(selection) {
    draft.piece = selection.id;
    draft.type = getPiece(selection.id)?.type || "";
    draft.metal = selection.metal;
    draft.origin = selection.origin;
    draft.selectedPrefs = selection.preferences;
    if (draft.compare?.id === draft.piece || !draft.piece) draft.compare = null;
    if (!draft.cap && ["open","exact"].includes(draft.budget)) draft.budget = selection.preferences.budget ? "exact" : "open";
  }

  function choosePiece(piece, saved) {
    if (piece?.id !== draft.piece) {
      // Try another starting piece without moving the inscription onto it.
      // Only the current selection is ever included in the saved brief.
      if (!isConsult && selectedPiece()) {
        work.options ||= new Map();
        work.options.set(draft.piece, selectionFor(selectedPiece()));
      }
      const selection = pieceSelection(piece, work.options?.get(piece?.id) || saved || (piece === fromPiece ? initial : undefined));
      if (piece && !draft.compare && !draft.cap && draft.budget === "exact" && !selection.preferences.budget) {
        selection.preferences.budget = draft.selectedPrefs.budget;
      }
      applyPiece(selection);
    }
    draft.detailsOpen = panel.querySelector(".studio-fold")?.open ?? draft.detailsOpen;
    renderForm("#studio-piece");
    panel.querySelector(".studio-status").textContent = piece ? piece.name + " selected." : "Piece removed.";
  }

  function openPicker() {
    const saved = savedPieces();
    const picker = document.createElement("dialog");
    picker.className = "sheet piece-picker";
    picker.setAttribute("aria-labelledby","picker-title");
    picker.innerHTML = `<div class="sheet-title"><h2 id="picker-title">Choose a piece</h2>
      <button type="button" data-close aria-label="Close picker">${icon("close")}</button></div>
      <div class="picker-find">
        <label>${icon('search',18)}<input id="studio-piece-query" type="search" placeholder="Name, style or reference" maxlength="90" aria-label="Find a catalogue piece" autocomplete="off"></label>
        <select aria-label="Choose a category">
          <option value="">All jewellery</option>
          ${saved.length ? '<option value="saved">Your shortlist</option>' : ''}
          ${pieceTypes.map(item => `<option value="${item.id}">${item.title}</option>`).join("")}
        </select>
      </div>
      <p role="status" id="studio-piece-count"></p>
      <div class="picker-results"></div>
      <button class="link-button" type="button" data-more>Show more pieces</button>`;
    root.append(picker);
    const field = picker.querySelector("input");
    const filter = picker.querySelector("select");
    const results = picker.querySelector(".picker-results");
    const more = picker.querySelector("[data-more]");
    let limit = 12;
    const savedById = new Map(saved.map(entry => [entry.id, entry]));
    function render(reset = true) {
      if (reset) limit = 12;
      const words = field.value.toLowerCase().trim().split(/\s+/);
      const list = filter.value === "saved" ? saved.map(entry => getPiece(entry.id)).filter(Boolean) : catalogue;
      const matches = list.filter(piece => {
        if (piece.id === draft.compare?.id) return false;
        if (filter.value && filter.value !== "saved" && piece.type !== filter.value) return false;
        const terms = [piece.name,piece.sourceId,piece.style,piece.type,...piece.tags].join(" ").toLowerCase();
        return words.every(word => terms.includes(word));
      });
      picker.querySelector("#studio-piece-count").textContent = matches.length
        ? `${matches.length} ${matches.length === 1 ? "piece" : "pieces"}`
        : "No matches. Try a shorter name or another category.";
      results.innerHTML = matches.slice(0,limit).map(piece => {
        const entry = savedById.get(piece.id);
        const img = imageFor(piece,entry?.metal);
        return `<button type="button" data-pick="${piece.id}">
          <img src="${img}" width="84" height="84" loading="lazy" alt="">
          <span>${escapeHtml(pieceLabel(piece))}<small>${estimateLabel(quoteFor(piece,entry||{}))}${entry ? ' / Saved' : ''}</small></span>${icon('right',16)}
        </button>`;
      }).join("");
      more.hidden = matches.length <= limit;
    }
    field.addEventListener("input", () => render());
    filter.addEventListener("change", () => render());
    picker.addEventListener("click", event => {
      if (event.target === picker || event.target.closest("[data-close]")) picker.close();
      if (event.target === more) {
        limit += 12;
        render(false);
        results.children[limit - 12]?.focus();
      }
      const choice = event.target.closest("[data-pick]");
      if (!choice) return;
      picker.close();
      choosePiece(getPiece(choice.dataset.pick),savedById.get(choice.dataset.pick));
    });
    picker.addEventListener("close", () => picker.remove(), {once:true});
    render();
    picker.showModal();
    field.focus({preventScroll:true});
  }

  function pieceLabel(piece) {
    return piece.sameName ? `${piece.name} · Ref. ${piece.sourceId}` : piece.name;
  }

  function estimateLabel(quote) {
    if (quote.total === null) return "Price on request";
    return money(quote.total) + (quote.basis === "preview" ? " · Preview estimate, subject to confirmation" : " estimate");
  }

  function finishFields(piece) {
    const finishes = piece?.finishes?.length ? piece.finishes.map(f => [f.id, f.label]) : Object.entries(golds);
    if (!piece && !offersCatalogue()) return "";
    const metal = selectField("metal", comparisonPiece() ? "First piece · Gold colour" : "Gold colour", finishes, draft.metal, "Open to advice");
    const origin = (piece ? hasDiamonds(piece,draft.selectedPrefs) : draft.material !== "gold") ? selectField("origin", comparisonPiece() ? "First piece · Diamond" : "Diamond preference", Object.entries(origins), draft.origin, "Open to advice") : "";
    return `<div class="studio-pair">${metal}${origin}</div>`;
  }

  function materialField() {
    return selectField("material", "Material or interest", Object.entries(materials), draft.material, "Open to advice");
  }

  function budgetOptions() {
    const amount = Number(draft.cap || (selectedPiece() && draft.selectedPrefs.budget));
    if (!amount || budgets.some(b => b.id === draft.budget && b.max === amount)) return budgets;
    const exact = {id:"exact", label:"Up to " + money(amount), max:amount};
    return [budgets[0], exact, ...budgets.slice(1).filter(b => b.max !== amount)];
  }

  function selectedBudget() {
    return budgetOptions().find(b => b.id === draft.budget) || budgets[0];
  }

  function budgetField() {
    return selectField("budget", draft.cap ? "Gift budget" : "Budget", budgetOptions().map(b => [b.id,b.label]), draft.budget);
  }

  function details(label, fields) {
    return `<details class="studio-fold"${draft.detailsOpen ? " open" : ""}>
      <summary>${escapeHtml(label)}</summary><div class="studio-fold__fields">${fields}</div>
    </details>`;
  }

  function notesField(label, placeholder) {
    return `<div class="studio-field">
      <label for="studio-notes">${escapeHtml(label)}</label>
      <textarea id="studio-notes" name="notes" rows="3" maxlength="1200" placeholder="${escapeHtml(placeholder)}">${escapeHtml(draft.notes)}</textarea>
      <span class="studio-error" id="studio-error-notes" hidden></span>
    </div>`;
  }

  function photoField() {
    return `<div class="studio-field studio-upload">
      <label for="studio-photo">Reference photo or PDF <small>(optional)</small></label>
      ${work.reattach ? '<p class="studio-help">The page refreshed. Choose your reference again to include its filename.</p>' : ""}
      ${!draft.file && draft.fileName ? `<div class="studio-photo-thumb"><div><strong>${escapeHtml(draft.fileName)}</strong>
        <p class="studio-help">Only the filename was saved. Choose the file again to preview it.</p>
        <button type="button" class="studio-link" data-action="remove-photo">Remove filename</button></div></div>` : ""}
      ${draft.file ? `<div class="studio-photo-thumb">
        ${photoUrl ? `<img src="${escapeHtml(photoUrl)}" alt="Your design reference">` : '<span class="studio-pdf-mark" aria-hidden="true">PDF</span>'}
        <div><strong>${escapeHtml(draft.file.name)}</strong><button type="button" class="studio-link" data-action="remove-photo">Remove ${photoUrl ? "photo" : "PDF"}</button></div></div>` : ""}
      <input id="studio-photo" type="file" name="photo" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" aria-describedby="studio-file-help">
      <p class="studio-help" id="studio-file-help">JPG, PNG, WebP or PDF. Up to 10 MB. Your file stays on this device.</p>
      <span class="studio-error" id="studio-error-photo" role="alert" hidden></span>
    </div>`;
  }

  function consultPrompt() {
    if (isBullion()) return ["What would you like to know? (optional)", "For example, a weight you have in mind or whether the piece is a gift."];
    if (comparisonPiece()) return ["What would you like to compare? (optional)", "Which piece would suit everyday wear?"];
    if (draft.topic === "materials") return ["Which options are you comparing? (optional)", "I’d like to compare two stones for an everyday pendant."];
    if (draft.topic === "fit") return ["What do you need help sizing? (optional)", "I have a ring that fits. How can I check its size?"];
    if (draft.topic === "delivery") return ["When do you need your gift? (optional)", "Please include the date and delivery city."];
    if (draft.topic === "price") return ["What would you like a quote for? (optional)", "Tell us the piece, finish or budget you have in mind."];
    if (selectedPiece()) return ["What would you like to ask about this piece? (optional)", "I’d like to understand its fit, price or hallmark."];
    if (draft.occasion === "gift") return ["What do they already enjoy wearing? (optional)", "They usually wear simple yellow-gold jewellery."];
    if (draft.occasion === "self") return ["What jewellery do you enjoy wearing? (optional)", "A slim everyday ring, perhaps, or something for evenings."];
    return ["What would you like help with? (optional)", "For a gift, you might mention what they already enjoy wearing."];
  }

  function consultFields() {
    const piece = selectedPiece();
    const topics = isBullion() ? bullionTopics : jewelleryTopics;
    const preferences = `<div class="studio-pair">
      ${selectField("occasion", "Occasion", Object.entries(occasions), draft.occasion, "Any occasion")}
      ${budgetField()}
    </div>
    ${taste || draft.cap ? selectField("taste", "Preferred style", Object.entries(tastes), draft.taste, "Open to ideas") : ""}
    ${finishFields(piece)}`;
    return `${pieceBlock(piece)}${pieceBlock(comparisonPiece())}
      ${offersCatalogue() ? pieceSelect() : ""}
      ${choiceGroup("topic", "I’d like advice on", topics, draft.topic)}
      ${materialField()}
      ${notesField(...consultPrompt())}
      ${details(isBullion() ? "Occasion & budget" : "Occasion, budget & preferences", preferences)}`;
  }

  function customFields() {
    const piece = selectedPiece();
    const fromCollection = !isBullion() && draft.source === "collection";
    const type = !isBullion() && !fromCollection
      ? selectField("type", "Type of jewellery", Object.entries(types), draft.type, "Choose a type", true) : "";
    const inspirationField = selectField("inspiration", "Design inspiration", Object.entries(inspirations), draft.inspiration, "Open to ideas");
    const prompts = {
      heirloom: "Which detail of the original piece would you like to keep?",
      sketch: "What do you want the jeweller to notice in your drawing?",
      occasion: "Who is it for, and how do you imagine them wearing it?",
    };
    const example = isBullion() ? "A weight, a motif or a short inscription you have in mind…"
      : prompts[draft.inspiration] || (fromCollection ? "Keep the setting but make the band a little wider…" : "A pendant inspired by a pressed flower…");
    return `${isBullion() ? "" : choiceGroup("source", "Starting point", {idea: "My own idea", collection: "An existing piece"}, draft.source)}
      ${fromCollection ? pieceSelect() + pieceBlock(piece) : ""}
      <div class="studio-pair">${type}${materialField()}</div>
      ${!isBullion() && (!fromCollection || draft.inspiration) ? inspirationField : ""}
      ${notesField(fromCollection ? "What would you like to change? (optional)" : "Describe your idea", example)}
      <div class="studio-pair">
        ${budgetField()}
        <div class="studio-field"><label for="studio-reference">Reference link (optional)</label>
          <input type="url" inputmode="url" id="studio-reference" name="reference" value="${escapeHtml(draft.reference)}" maxlength="600" placeholder="https://…">
          <span class="studio-error" id="studio-error-reference" hidden></span></div>
      </div>
      ${photoField()}
      ${piece || offersCatalogue() ? details("Gold & diamond preferences", finishFields(piece)) : ""}`;
  }

  function renderForm(focusTarget) {
    releaseDownload();
    draft.detailsOpen = panel.querySelector(".studio-fold")?.open ?? draft.detailsOpen;
    syncHero();
    panel.classList.remove("studio-panel--review");
    const title = savedId ? "Edit your brief" : comparisonPiece() ? "Compare two pieces" : isConsult ? "How can we help?" : "Your design brief";
    const hint = savedId ? "Review your changes before updating the saved brief."
      : briefId ? "This brief is unavailable in this tab. You can start a new brief here."
      : comparisonPiece() ? "Check both pieces and tell us what matters to you."
      : !isConsult && selectedPiece() ? "Open the piece to change its finish or engraving. Your notes and reference stay with this brief."
      : isConsult ? "Choose a topic or tell us what you have in mind." : "Describe the detail that matters to you, or show it in a photo.";
    panel.innerHTML = `<div class="studio-panel-title"><h2 tabindex="-1">${title}</h2>
      <p>${hint}</p></div>
      <form class="studio-form" novalidate>
        ${isConsult ? '<p id="studio-form-error" class="studio-error" tabindex="-1" hidden></p>' : ""}
        ${isConsult ? consultFields() : customFields()}
        <div class="studio-actions"><button class="button studio-primary" type="submit"${checkingPhoto ? " disabled" : ""}>${isConsult ? "Review consultation brief" : "Review design brief"} ${icon("arrow",19)}</button></div>
        <p class="studio-help studio-local">Review your brief before you save it or share it with My Carat.</p>
        <p class="studio-status" role="status" aria-live="polite">${checkingPhoto ? "Checking your photo…" : ""}</p>
      </form>`;
    if (focusTarget) panel.querySelector(focusTarget)?.focus({ preventScroll: true });
  }

  function summaryRows() {
    const piece = selectedPiece();
    const other = comparisonPiece();
    const budget = selectedBudget();
    const rows = [];
    if (draft.material) rows.push(["Material or interest", materials[draft.material]]);
    if (isConsult) {
      if (draft.topic) rows.push(["Consultation topic", (isBullion() ? bullionTopics : jewelleryTopics)[draft.topic]]);
    } else {
      if (draft.inspiration && !isBullion()) rows.push(["Design inspiration", inspirations[draft.inspiration]]);
      rows.push(["Starting point", piece ? "A My Carat piece" : "My own idea"]);
      if (!isBullion()) rows.push(["Jewellery", types[piece?.type || draft.type] || "To discuss"]);
    }
    if (draft.occasion) rows.push(["Occasion", occasions[draft.occasion]]);
    if (draft.taste) rows.push(["Preferred style", tastes[draft.taste]]);
    if (isConsult && (!other || draft.cap || !["open","exact"].includes(budget.id))) rows.push([draft.cap ? "Gift budget" : "Budget", budget.label]);
    if (other) {
      for (const item of [piece, other]) {
        const quote = quoteFor(item, selectionFor(item));
        rows.push([item === piece ? "First piece" : "Second piece", [pieceLabel(item), attributesFor(item), estimateLabel(quote)].filter(Boolean).join("\n")]);
      }
      rows.push(["Prices", `Estimates as of ${catalogueDate}. A jeweller must confirm both prices.`]);
    } else if (piece) {
      rows.push(["Piece", pieceLabel(piece)]);
      const {budget:limit, ...options} = draft.selectedPrefs;
      const specifications = preferenceSummary(options);
      if (specifications) rows.push(["Requested specifications", specifications]);
      if (limit && limit !== draft.cap && Number(limit) !== budget.max) rows.push(["Customisation budget", money(limit)]);
      const quote = quoteFor(piece, selectionFor(piece));
      if (isConsult || quote.basis === "preview") {
        const price = quote.total === null ? "Ask the jeweller for a quote." : `${money(quote.total)} · ${catalogueDate}. A jeweller must confirm the price.`;
        rows.push([quote.basis === "preview" ? "Preview estimate" : quote.total === null ? "Price on request" : "Catalogue estimate", price]);
      }
    }
    if (!other && (piece || offersCatalogue()) && (!isConsult || piece || draft.metal || draft.origin)) {
      const finish = piece?.finishes?.find(f => f.id === draft.metal)?.label || golds[draft.metal];
      rows.push(["Gold colour", finish || "Open to advice"]);
      if (piece ? hasDiamonds(piece,draft.selectedPrefs) : draft.material !== "gold") rows.push(["Diamond preference", origins[draft.origin] || "Open to advice"]);
    }
    if (!isConsult && budget.id!=="open") rows.push([draft.cap ? "Gift budget" : "Budget", budget.label])
    if (!isConsult && draft.reference.trim()) rows.push(["Reference link",draft.reference.trim()])
    if (draft.notes.trim()) rows.push([isConsult ? "Style notes" : "Design notes", draft.notes.trim()]);
    if (!isConsult && draft.file) rows.push([referenceType(draft.file) === "application/pdf" ? "Design PDF" : "Reference photo", draft.file.name]);
    else if (!isConsult && draft.fileName) rows.push(["Reference filename", draft.fileName]);
    return rows;
  }

  function briefLines(rows) {
    return rows.map(([name, value]) => `${name}: ${value}`).join("\n");
  }

  function briefTitle() {
    const piece = selectedPiece();
    if (isConsult) return ["Consultation", piece?.name, comparisonPiece()?.name].filter(Boolean).join(" · ");
    const design = isBullion() ? materials[draft.material] : piece?.name || types[draft.type];
    return ["Custom design", design].filter(Boolean).join(" · ");
  }

  function briefText(details = summaryRows()) {
    const rows = [briefLines(details)];
    for (const piece of [selectedPiece(),comparisonPiece()]) {
      if (piece?.source) rows.push(`Collection reference: ${piece.source}`);
    }
    return [`My Carat — ${isConsult ? "Consultation brief" : "Design brief"}`, ...rows].join("\n");
  }

  function releaseDownload() {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = "";
  }

  function suggestedPieces() {
    if (!isConsult || !offersCatalogue() || draft.material === "gemstones") return "";
    const budget = selectedBudget();
    const piece = selectedPiece();
    const eligible = catalogue.filter(p => p.id !== piece?.id && p.id !== draft.compare?.id
      && (!piece?.material || p.material === piece.material)
      && (!draft.material || !['gold','diamonds'].includes(draft.material) || p.material === (draft.material === 'gold' ? 'gold' : 'diamond')));
    const matches = [];
    for (const p of [...eligible.filter(p => p.type === piece?.type), ...eligible.filter(p => p.type !== piece?.type)]) {
      const price = quoteFor(p, {origin:draft.origin}).total;
      if (Number.isFinite(price) && price > (budget.min ?? 0) && price <= (budget.max ?? Infinity)) matches.push({p,price});
      if (matches.length === 2) break;
    }
    if (!matches.length) return "";
    const cards = matches.map(({p,price}) => {
      const src = imageFor(p,draft.metal);
      const path = pieceDestination(p);
      return `<a class="studio-suggestion" href="${escapeHtml(path)}">
        ${src ? `<img src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async">` : ""}
        <span><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(money(price))}</small></span></a>`;
    }).join("");
    return `<section class="studio-suggestions" aria-label="Suggested pieces">
      <h3>${budget.id === "open" ? "Pieces to explore" : "Pieces within your budget"}</h3><div>${cards}</div>
      <p class="studio-help">Catalogue prices shown. A jeweller can quote the specifications you choose.</p></section>`;
  }

  function renderReview(moveFocus) {
    syncHero();
    const piece = selectedPiece();
    const details = summaryRows();
    const rows = details.filter(([key]) => key !== "Piece");
    const showPhoto = !isConsult && draft.file && photoUrl;
    const text = briefText(details);
    const names = [piece, comparisonPiece()].filter(Boolean).map(pieceLabel).join(" and ");
    const subject = isConsult ? "My Carat jewellery consultation" : "My Carat custom design enquiry";
    releaseDownload();
    downloadUrl = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }));
    panel.classList.add("studio-panel--review");
    panel.innerHTML = `<div class="studio-panel-title"><h2 tabindex="-1">${isConsult ? "Your consultation brief" : "Your design brief is ready"}</h2>
      <p>Your draft is in this tab. Check the details before sharing them with a jeweller.</p></div>
      ${comparisonPiece() ? "" : pieceBlock(piece, false)}
      ${showPhoto ? `<img class="studio-review-photo" src="${escapeHtml(photoUrl)}" alt="Your uploaded design reference">` : ""}
      <dl class="studio-summary">${rows.map(([key, value]) => `<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
      <div class="studio-brief-tools">
        <button class="studio-link" type="button" data-action="save-brief">${savedId ? "Update brief" : "Save in this tab"}</button>
        <button class="studio-link" type="button" data-action="edit">Edit choices</button>
        <button class="studio-link" type="button" data-action="copy">Copy brief</button>
        <a class="studio-link" href="${escapeHtml(downloadUrl)}" download="my-carat-${isConsult ? "consultation" : "design"}-brief.txt">Download brief</a>
      </div>
      <p class="studio-status" role="status"></p>
      <div class="studio-share-links"><a class="button button--outline studio-secondary" data-consult-appointment${isConsult ? "" : " data-discuss-brief"}>${icon("calendar",18)} ${isConsult ? "Book an appointment" : "Discuss this brief"}</a></div>
      <p class="studio-help">Choose a time and include this brief. Nothing is booked here.${!isConsult && (draft.file || draft.fileName) ? " Only the filename goes with your brief." : ""}</p>
      ${previewRequestAction(isConsult?'Preview consultation':'Preview design request')}
      <section class="studio-share" aria-labelledby="studio-share-title">
        <h3 id="studio-share-title">Share with My Carat</h3>
        <p class="studio-help">Review and send in WhatsApp or email. Email drafts go to ${escapeHtml(merchantEmail)}.</p>
        ${(draft.file || draft.fileName) && !isConsult ? '<p class="studio-help studio-share-photo">Attach your reference in WhatsApp or your email app. The brief includes only the filename.</p>' : ""}
        <div class="studio-share-links">
          <a class="button studio-primary" href="${escapeHtml(whatsappDraft(text))}" target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a>
          <a class="button button--outline studio-secondary" href="${escapeHtml(mailDraft(subject, text))}">Open email draft</a>
        </div>
      </section>
      ${suggestedPieces()}`;
    const appointmentTitle = isConsult ? names || occasions[draft.occasion] || "Your preferences" : briefTitle();
    linkConsultation(panel.querySelector("[data-consult-appointment]"), appointmentTitle, isConsult ? briefLines(details) : text);
    panel.querySelector('[data-preview-request]').onclick=()=>startTracking(isConsult?'consult':'design',text)
    if (moveFocus) panel.querySelector("h2")?.focus();
  }

  function clearError(name) {
    const groupError = panel.querySelector("#studio-form-error");
    if (groupError) groupError.hidden = true;
    const field = panel.querySelector(`[name="${name}"]`);
    const error = panel.querySelector(`#studio-error-${name}`);
    if (!field || !error) return;
    error.hidden = true;
    error.textContent = "";
    field.removeAttribute("aria-invalid");
    if (name === "photo") field.setAttribute("aria-describedby", "studio-file-help");
    else field.removeAttribute("aria-describedby");
  }

  function showError(name, message) {
    const field = panel.querySelector(`[name="${name}"]`);
    const error = panel.querySelector(`#studio-error-${name}`);
    if (!field || !error) return;
    error.hidden = false;
    error.textContent = message;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", `${name === "photo" ? "studio-file-help " : ""}${error.id}`);
  }

  function review(event) {
    event.preventDefault();
    if (checkingPhoto) return;
    draft.detailsOpen = panel.querySelector(".studio-fold")?.open ?? draft.detailsOpen;
    const errors = [];
    if (isConsult && !draft.topic && !draft.material && !draft.occasion && !draft.taste && draft.budget === "open" && !selectedPiece() && !draft.notes.trim() && !draft.metal && !draft.origin) {
      const error = panel.querySelector("#studio-form-error");
      error.textContent = "Choose a topic or material, add a preference, or write a question to start your brief.";
      error.hidden = false;
      error.focus();
      return;
    }
    if (!isConsult && !isBullion() && draft.source === "collection" && !selectedPiece()) errors.push(["piece", "Choose the piece you would like to adapt."]);
    if (!isConsult && (isBullion() || draft.source === "idea")) {
      if (!isBullion() && !draft.type) errors.push(["type", "Choose the type of jewellery you have in mind."]);
      if (!draft.notes.trim() && !draft.file && !draft.fileName && !draft.reference.trim()) errors.push(["notes", "Describe your idea or add a reference photo or PDF below."]);
    }
    if (!isConsult && draft.reference.trim()){
      try{
        const link=new URL(draft.reference.trim())
        if(!['https:','http:'].includes(link.protocol)||link.username||link.password)throw Error()
      }catch{errors.push(['reference','Use a complete link beginning with https://'])}
    }
    if (errors.length) {
      errors.forEach(([key, message]) => showError(key, message));
      panel.querySelector(`[name="${errors[0][0]}"]`)?.focus();
      return;
    }
    draft.stage = "review";
    renderReview(true);
  }

  function stopPhotoCheck() {
    if (!checkingPhoto) return;
    URL.revokeObjectURL(checkingPhoto);
    checkingPhoto = "";
    const submit = panel.querySelector('[type="submit"]');
    if (submit) submit.disabled = false;
    const status = panel.querySelector(".studio-status");
    if (status) status.textContent = "";
  }

  async function changePhoto(field) {
    stopPhotoCheck();
    const file = field.files?.[0];
    if (!file) {
      renderForm("#studio-photo");
      return;
    }
    clearError("photo");
    const status = panel.querySelector(".studio-status");
    if (status) status.textContent = "";
    const type = referenceType(file);
    const pdf = type === "application/pdf";
    if (!type || file.size <= 0 || file.size > 10 * 1024 * 1024) {
      field.value = "";
      showError("photo", `Choose a JPG, PNG, WebP or PDF file no larger than 10 MB.${draft.file ? " Your earlier reference is still attached." : ""}`);
      return;
    }
    const url = photoPreview(file);
    checkingPhoto = url;
    if (status) status.textContent = pdf ? "Checking your PDF…" : "Checking your photo…";
    const submit = panel.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      if (pdf) {
        if (!await matchesPdfFormat(file)) throw new Error("Invalid PDF structure");
      } else {
        if (!await matchesPhotoFormat(file, type)) throw new Error("Unsupported image data");
        if (!mounted || checkingPhoto !== url) return;
        const test = new Image();
        const loaded = new Promise((resolve, reject) => { test.onload = resolve; test.onerror = reject; });
        test.src = url;
        await loaded;
      }
      if (!mounted || checkingPhoto !== url) return;
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = pdf ? "" : url;
      if (pdf) URL.revokeObjectURL(url);
      draft.file = file;
      work.reattach = false;
      checkingPhoto = "";
      renderForm("#studio-photo");
      panel.querySelector(".studio-status").textContent = pdf ? "Design PDF added." : "Reference photo added.";
    } catch {
      if (!mounted || checkingPhoto !== url) return;
      stopPhotoCheck();
      renderForm("#studio-photo");
      showError("photo", pdf ? "This file could not be read as a PDF. Choose another document." : "This file could not be opened as an image. Choose another photo.");
    }
  }

  function updateField(event) {
    const field = event.target;
    const name = field.name;
    if (!name) return;
    if (name === "photo") {
      void changePhoto(field);
      return;
    }
    if (!["occasion", "taste", "budget", "piece", "source", "metal", "origin", "type", "notes", "reference", "material", "topic", "inspiration"].includes(name)) return;
    draft.detailsOpen = panel.querySelector(".studio-fold")?.open ?? draft.detailsOpen;
    draft[name] = field.value;
    clearError(name);
    if (name === "material") {
      if (!Object.hasOwn(isBullion() ? bullionTopics : jewelleryTopics, draft.topic)) draft.topic = "";
      renderForm("#studio-material");
    } else if (name === "inspiration") {
      renderForm("#studio-inspiration");
    } else if (name === "source") {
      stopPhotoCheck();
      renderForm(`input[name="source"]:checked`);
    }
    if (["metal", "origin", "budget", "occasion", "taste"].includes(name)) {
      const pieces = [selectedPiece(), comparisonPiece()];
      panel.querySelectorAll(".studio-piece").forEach((block,i) => { block.outerHTML = pieceBlock(pieces[i]); });
    }
    if (name === "occasion" || name === "topic") {
      const [prompt, example] = consultPrompt();
      const label = panel.querySelector('label[for="studio-notes"]');
      if (label) label.textContent = prompt;
      const notes = panel.querySelector("#studio-notes");
      if (notes) notes.placeholder = example;
    }
  }

  async function copyBrief() {
    const summary = briefText();
    const status = panel.querySelector(".studio-status");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Manual copy");
      await navigator.clipboard.writeText(summary);
      if (mounted && status) status.textContent = "Brief copied.";
    } catch {
      if (!mounted || !status?.isConnected) return;
      let manual = panel.querySelector(".studio-copy-area");
      if (!manual) {
        manual = document.createElement("textarea");
        manual.className = "studio-copy-area";
        manual.readOnly = true;
        manual.rows = 4;
        manual.setAttribute("aria-label", "Brief text to copy");
        status.after(manual);
      }
      manual.value = summary;
      manual.focus();
      manual.select();
      status.textContent = "Your brief is selected. Use your device’s copy command.";
    }
  }

  panel.addEventListener("input", event => {
    if (["notes","reference"].includes(event.target.name)) {
      draft[event.target.name] = event.target.value;
      clearError(event.target.name);
    }
  });
  panel.addEventListener("change", updateField);
  panel.addEventListener("submit", review);
  panel.addEventListener("click", event => {
    const link = event.target.closest(".studio-return");
    if (link && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      work.id ||= Array.from(crypto.getRandomValues(new Uint32Array(3))).join("-");
      linkedDrafts.set(work.id, work);
      const opening = {id:work.id, piece:link.dataset.studioPiece};
      editingPiece = {opening};
      history.replaceState({...history.state, studioEdit:opening}, "");
    }
    const action = event.target.closest("button[data-action]")?.dataset.action;
    if (action === "choose-piece") {
      openPicker();
    } else if (action === "clear-piece") {
      choosePiece(comparisonPiece(), draft.compare);
    } else if (action === "clear-compare") {
      draft.compare = null;
      renderForm("#studio-piece");
      panel.querySelector(".studio-status").textContent = "Second piece removed.";
    } else if (action === "edit") {
      draft.stage = "form";
      renderForm();
      panel.querySelector("h2")?.focus();
    } else if (action === "save-brief") {
      const {file, stage, detailsOpen, ...fields} = draft;
      fields.fileName = file?.name || draft.fileName;
      const message = savedId ? "Brief updated." : "Brief saved in this tab.";
      savedId = saveBrief(briefTitle(),briefText(),{id:savedId, page, draft:fields});
      work.savedId = savedId;
      history.replaceState({...history.state, studioBrief:savedId}, "");
      if (drafts.get(signature) === work) drafts.delete(signature);
      // Back can now reopen the saved version. Drop the in-memory file with
      // the outgoing form, keeping only the saved ID for linked entries.
      if (work.id) linkedDrafts.set(work.id, {id:work.id, page, savedId});
      event.target.closest("button").outerHTML = '<a class="studio-link" href="#/account?section=designs" data-view-briefs>View saved briefs</a>';
      panel.querySelector("[data-view-briefs]").focus({preventScroll:true});
      if (notify) notify(message);
      else panel.querySelector(".studio-status").textContent = message;
    } else if (action === "copy") {
      void copyBrief();
    } else if (action === "remove-photo") {
      const filenameOnly = !draft.file;
      const removedPdf = draft.file && referenceType(draft.file) === "application/pdf";
      stopPhotoCheck();
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = "";
      draft.file = null;
      draft.fileName = "";
      renderForm("#studio-photo");
      panel.querySelector(".studio-status").textContent = filenameOnly ? "Filename removed." : removedPdf ? "Design PDF removed." : "Reference photo removed.";
    }
  });
  if (draft.stage === "review") renderReview(false);
  else renderForm();
  return () => {
    mounted = false;
    root.querySelector('dialog')?.close();
    stopPhotoCheck();
    releaseDownload();
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  };
}
