import {quoteFor} from './pricing.js'
import {previewRequestAction,startTracking} from './requests.js'
import {saveBrief} from './account.js'
import {recallPreferences, preferenceSummary, savedPieces} from './preferences.js'
import { icon, pieceTypes, breadcrumbs, escapeHTML as escapeHtml } from "./view.js";
import { merchantEmail, mailDraft, whatsappDraft } from "./contact.js";

const occasions = ["Anniversary", "Engagement", "Wedding", "A gift", "For myself", "Just exploring"];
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
const jewelleryTopics = { choosing: "Choosing a piece", materials: "Metals & stones", price: "Pricing" };
const bullionTopics = { weight: "Weight & purity", gift: "Gifting", price: "Pricing" };
const drafts = new Map();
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

export function mountStudio(container, { route, products, media = {}, money, catalogueDate }) {
  const isConsult = route.page === "consult";
  const page = isConsult ? "consult" : "custom";
  const params = route.params || new URLSearchParams();
  const catalogue = Array.isArray(products) ? products : [];
  const getPiece = id => catalogue.find(product => product.id === id);
  const fromPiece = getPiece(params.get("piece"));
  const initialMetal = Object.hasOwn(golds, params.get("metal")) ? params.get("metal") : "";
  const initialOrigin = Object.hasOwn(origins, params.get("origin")) ? params.get("origin") : "";
  const material = Object.hasOwn(materials, params.get("material")) ? params.get("material") : "";
  const inspiration = !isConsult && Object.hasOwn(inspirations, params.get("inspiration")) ? params.get("inspiration") : "";
  const spec = params.get("spec");
  const requestedType = !isConsult && Object.hasOwn(types, params.get("type")) ? params.get("type") : "";
  const confirmPrice=isConsult && params.get("reason")==="quote";
  const referenceHandle=params.get("reference")||""
  const reference=/^[a-z0-9-]{1,200}$/.test(referenceHandle) ? new URL("/products/"+referenceHandle,location.origin).href : ""
  const signature = [page, reference, confirmPrice, spec, fromPiece?.id || "", initialMetal || "", initialOrigin || "", material, inspiration, requestedType].join("|");
  const offersInitialMetal = fromPiece
    ? fromPiece.finishes?.some(finish => finish.id === initialMetal)
    : Object.hasOwn(golds, initialMetal);
  if (!drafts.has(signature)) {
    drafts.set(signature, {
      stage: "form", source: fromPiece ? "collection" : "idea", piece: fromPiece?.id || "",
      type: fromPiece?.type || requestedType, metal: offersInitialMetal ? initialMetal : fromPiece?.finishes?.[0]?.id || "",
      origin: Object.hasOwn(origins, initialOrigin) ? initialOrigin : "",
      material, inspiration, topic: "", occasion: "", budget: "open", reference, notes: reference ? "Please advise me about "+reference : confirmPrice?"Please confirm today’s price and the cost of my selected options.":"", file: null,
      detailsOpen: Boolean(fromPiece || initialOrigin || initialMetal || reference),
    });
  }
  const draft = drafts.get(signature);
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
    return !draft.material || draft.material === "gold" || draft.material === "diamonds";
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

  function pieceBlock(piece, showSelections = true) {
    if (!piece) return "";
    const src = imageFor(piece, draft.metal);
    const finish = piece.finishes?.find(item => item.id === draft.metal);
    const attributes = [finish?.label, piece.material === "gold" ? "" : origins[draft.origin], preferenceSummary(draft.selectedPrefs || (piece === fromPiece ? recallPreferences(spec) : {}))].filter(Boolean);
    return `<div class="studio-piece">
      ${src ? `<img src="${escapeHtml(src)}" alt="" decoding="async">` : ""}
      <div><span>${isConsult ? "Piece to discuss" : "Starting piece"}</span>
      <strong>${escapeHtml(piece.name)}</strong>
      ${showSelections && attributes.length ? `<p>${escapeHtml(attributes.join(" · "))}</p>` : ""}
      </div></div>`;
  }

  function pieceSelect() {
    const piece = selectedPiece();
    return `<div class="studio-field studio-chooser">
      <button id="studio-piece" type="button" name="piece" data-action="choose-piece" aria-haspopup="dialog">
        ${icon('search',18)} ${piece ? "Change piece" : isConsult ? "Choose a piece to discuss" : "Choose a starting piece"}
      </button>
      ${isConsult && piece ? '<button type="button" class="studio-link" data-action="clear-piece">Remove piece</button>' : ""}
      <span class="studio-error" id="studio-error-piece" hidden></span>
    </div>`;
  }

  function choosePiece(piece, saved) {
    draft.piece = piece?.id || "";
    draft.type = piece?.type || "";
    draft.metal = saved?.metal || (piece === fromPiece && offersInitialMetal ? initialMetal : piece?.finishes[0].id || "");
    draft.origin = piece?.material === "gold" ? "" : saved?.origin || (piece === fromPiece ? initialOrigin : "");
    draft.selectedPrefs = saved?.preferences || (piece && piece === fromPiece ? recallPreferences(spec) : {});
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
      const list = filter.value === "saved" ? saved.map(entry => getPiece(entry.id)) : catalogue;
      const matches = list.filter(piece => {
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
          <span>${escapeHtml(pieceLabel(piece))}<small>${money(quoteFor(piece,entry||{}).total)}${entry ? ' / Saved' : ''}</small></span>${icon('right',16)}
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

  function finishFields(piece) {
    const finishes = piece?.finishes?.length ? piece.finishes.map(f => [f.id, f.label]) : Object.entries(golds);
    if (!offersCatalogue()) return "";
    const metal = selectField("metal", "Gold colour", finishes, draft.metal, "Open to advice");
    const origin = (draft.material !== "gold" || piece) && piece?.material !== "gold" ? selectField("origin", "Diamond preference", Object.entries(origins), draft.origin, "Open to advice") : "";
    return `<div class="studio-pair">${metal}${origin}</div>`;
  }

  function materialField() {
    return selectField("material", "Material or interest", Object.entries(materials), draft.material, "Open to advice");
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
    if (draft.topic === "materials") return ["Which options are you comparing? (optional)", "I’d like to compare two stones for an everyday pendant."];
    if (draft.topic === "price") return ["What would you like a quote for? (optional)", "Tell us the piece, finish or budget you have in mind."];
    if (selectedPiece()) return ["What would you like to ask about this piece? (optional)", "I’d like to understand its fit, price or hallmark."];
    if (draft.occasion === "A gift") return ["What do they already enjoy wearing? (optional)", "They usually wear simple yellow-gold jewellery."];
    if (draft.occasion === "For myself") return ["What jewellery do you enjoy wearing? (optional)", "A slim everyday ring, perhaps, or something for evenings."];
    return ["What would you like help with? (optional)", "For a gift, you might mention what they already enjoy wearing."];
  }

  function consultFields() {
    const piece = selectedPiece();
    const topics = isBullion() ? bullionTopics : jewelleryTopics;
    const preferences = `<div class="studio-pair">
      ${selectField("occasion", "Occasion", occasions.map(o => [o, o]), draft.occasion, "Any occasion")}
      ${selectField("budget", "Budget", budgets.map(b => [b.id, b.label]), draft.budget)}
    </div>
    ${finishFields(piece)}`;
    return `${pieceBlock(piece)}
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
      ${!isBullion() && !fromCollection ? inspirationField : ""}
      ${notesField(fromCollection ? "What would you like to change? (optional)" : "Describe your idea", example)}
      <div class="studio-pair">
        ${selectField("budget","Budget",budgets.map(b=>[b.id,b.label]),draft.budget)}
        <div class="studio-field"><label for="studio-reference">Reference link (optional)</label>
          <input type="url" inputmode="url" id="studio-reference" name="reference" value="${escapeHtml(draft.reference)}" maxlength="600" placeholder="https://…">
          <span class="studio-error" id="studio-error-reference" hidden></span></div>
      </div>
      ${photoField()}
      ${offersCatalogue() ? details("Gold & diamond preferences", finishFields(piece)) : ""}`;
  }

  function renderForm(focusTarget) {
    releaseDownload();
    draft.detailsOpen = panel.querySelector(".studio-fold")?.open ?? draft.detailsOpen;
    syncHero();
    panel.classList.remove("studio-panel--review");
    panel.innerHTML = `<div class="studio-panel-title"><h2 tabindex="-1">${isConsult ? "How can we help?" : "Your design brief"}</h2>
      <p>${isConsult ? "Choose a topic or tell us what you have in mind." : "Describe the detail that matters to you, or show it in a photo."}</p></div>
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
    const rows = [];
    if (draft.material) rows.push(["Material or interest", materials[draft.material]]);
    if (isConsult) {
      if (draft.topic) rows.push(["Consultation topic", (isBullion() ? bullionTopics : jewelleryTopics)[draft.topic]]);
      if (draft.occasion) rows.push(["Occasion", draft.occasion]);
      rows.push(["Budget", budgets.find(b => b.id === draft.budget)?.label || budgets[0].label]);
    } else {
      if (draft.inspiration && !piece && !isBullion()) rows.push(["Design inspiration", inspirations[draft.inspiration]]);
      rows.push(["Starting point", piece ? "A My Carat piece" : "My own idea"]);
      if (!isBullion()) rows.push(["Jewellery", types[piece?.type || draft.type] || "To discuss"]);
    }
    if (piece) {
      rows.push(["Piece", piece.sameName ? piece.name + " · Ref. " + piece.sourceId : piece.name]);
      const specifications = preferenceSummary(draft.selectedPrefs || (piece === fromPiece ? recallPreferences(spec) : {}));
      if (specifications) rows.push(["Requested specifications", specifications]);
      if (isConsult) rows.push(["Catalogue reference", `${money(quoteFor(piece,{origin:draft.origin,preferences:draft.selectedPrefs || (piece===fromPiece?recallPreferences(spec):{})}).total)} · ${catalogueDate}`]);
    }
    if (offersCatalogue() && (!isConsult || piece || draft.metal || draft.origin)) {
      const finish = piece?.finishes?.find(f => f.id === draft.metal)?.label || golds[draft.metal];
      rows.push(["Gold colour", finish || "Open to advice"]);
      if ((draft.material !== "gold" || piece) && piece?.material !== "gold") rows.push(["Diamond preference", origins[draft.origin] || "Open to advice"]);
    }
    if (!isConsult && draft.budget!=="open") rows.push(["Budget", budgets.find(b=>b.id===draft.budget)?.label || "To discuss"])
    if (!isConsult && draft.reference.trim()) rows.push(["Reference link",draft.reference.trim()])
    if (draft.notes.trim()) rows.push([isConsult ? "Style notes" : "Design notes", draft.notes.trim()]);
    if (!isConsult && draft.file) rows.push([referenceType(draft.file) === "application/pdf" ? "Design PDF" : "Reference photo", draft.file.name]);
    return rows;
  }

  function briefText() {
    const rows = summaryRows().map(([name, value]) => `${name}: ${value}`);
    const piece = selectedPiece();
    if (piece?.source) rows.push(`Collection reference: ${piece.source}`);
    return [`My Carat — ${isConsult ? "Consultation brief" : "Design brief"}`, ...rows].join("\n");
  }

  function releaseDownload() {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = "";
  }

  function suggestedPieces() {
    if (!isConsult || !offersCatalogue()) return "";
    const budget = budgets.find(b => b.id === draft.budget) || budgets[0];
    const piece = selectedPiece();
    const eligible = catalogue.filter(p => p.id !== piece?.id && Number.isFinite(p.price)
      && (!piece?.material || p.material === piece.material)
      && (!draft.material || !['gold','diamonds'].includes(draft.material) || p.material === (draft.material === 'gold' ? 'gold' : 'diamond'))
      && (budget.min === undefined || p.price > budget.min)
      && (budget.max === undefined || p.price <= budget.max));
    const matches = [...eligible.filter(p => p.type === piece?.type), ...eligible.filter(p => p.type !== piece?.type)].slice(0, 2);
    if (!matches.length) return "";
    const cards = matches.map(p => {
      const src = imageFor(p);
      return `<a class="studio-suggestion" href="${escapeHtml(productPath(p))}">
        ${src ? `<img src="${escapeHtml(src)}" alt="" loading="lazy" decoding="async">` : ""}
        <span><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(money(p.price))}</small></span></a>`;
    }).join("");
    return `<section class="studio-suggestions" aria-label="Suggested pieces">
      <h3>${budget.id === "open" ? "Pieces to explore" : "Pieces within your budget"}</h3><div>${cards}</div>
      <p class="studio-help">Catalogue prices shown. A jeweller can quote the specifications you choose.</p></section>`;
  }

  function renderReview(moveFocus) {
    syncHero();
    const piece = selectedPiece();
    const rows = summaryRows().filter(([key]) => key !== "Piece");
    const showPhoto = !isConsult && draft.file && photoUrl;
    const text = briefText();
    const subject = isConsult ? "My Carat jewellery consultation" : "My Carat custom design enquiry";
    releaseDownload();
    downloadUrl = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }));
    panel.classList.add("studio-panel--review");
    panel.innerHTML = `<div class="studio-panel-title"><h2 tabindex="-1">${isConsult ? "Your consultation brief" : "Your design brief is ready"}</h2>
      <p>Your draft is in this tab. Check the details before sharing them with a jeweller.</p></div>
      ${pieceBlock(piece, false)}
      ${showPhoto ? `<img class="studio-review-photo" src="${escapeHtml(photoUrl)}" alt="Your uploaded design reference">` : ""}
      <dl class="studio-summary">${rows.map(([key, value]) => `<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
      ${previewRequestAction(isConsult?'Preview consultation':'Preview design request')}
      <section class="studio-share" aria-labelledby="studio-share-title">
        <h3 id="studio-share-title">Share with My Carat</h3>
        <p class="studio-help">Review and send in WhatsApp or email. Email drafts go to ${escapeHtml(merchantEmail)}.</p>
        ${draft.file && !isConsult ? `<p class="studio-help studio-share-photo">To include your ${showPhoto ? 'reference photo' : 'design PDF'}, attach it in WhatsApp or your email app. The brief includes the filename.</p>` : ""}
        <div class="studio-share-links">
          <a class="button studio-primary" href="${escapeHtml(whatsappDraft(text))}" target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a>
          <a class="button button--outline studio-secondary" href="${escapeHtml(mailDraft(subject, text))}">Open email draft</a>
        </div>
      </section>
      <div class="studio-brief-tools">
        <a class="studio-link" href="${escapeHtml(downloadUrl)}" download="my-carat-${isConsult ? "consultation" : "design"}-brief.txt">Download brief</a>
        <button class="studio-link" type="button" data-action="save-brief">Save in this tab</button>
        <button class="studio-link" type="button" data-action="copy">Copy brief</button>
        <button class="studio-link" type="button" data-action="edit">Edit choices</button>
      </div>
      <p class="studio-status" role="status" aria-live="polite"></p>
      ${suggestedPieces()}`;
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
    if (isConsult && !draft.topic && !draft.material && !draft.occasion && draft.budget === "open" && !selectedPiece() && !draft.notes.trim() && !draft.metal && !draft.origin) {
      const error = panel.querySelector("#studio-form-error");
      error.textContent = "Choose a topic or material, add a preference, or write a question to start your brief.";
      error.hidden = false;
      error.focus();
      return;
    }
    if (!isConsult && !isBullion() && draft.source === "collection" && !selectedPiece()) errors.push(["piece", "Choose the piece you would like to adapt."]);
    if (!isConsult && (isBullion() || draft.source === "idea")) {
      if (!isBullion() && !draft.type) errors.push(["type", "Choose the type of jewellery you have in mind."]);
      if (!draft.notes.trim() && !draft.file && !draft.reference.trim()) errors.push(["notes", "Describe your idea or add a reference photo or PDF below."]);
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
    if (!["occasion", "budget", "piece", "source", "metal", "origin", "type", "notes", "reference", "material", "topic", "inspiration"].includes(name)) return;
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
    } else if ((name === "metal" || name === "origin") && selectedPiece()) {
      const current = panel.querySelector(".studio-piece");
      if (current) current.outerHTML = pieceBlock(selectedPiece());
    } else if (name === "occasion" || name === "topic") {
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
    if (event.target.name === "notes") {
      draft.notes = event.target.value;
      clearError("notes");
    }
  });
  panel.addEventListener("change", updateField);
  panel.addEventListener("submit", review);
  panel.addEventListener("click", event => {
    const action = event.target.closest("button[data-action]")?.dataset.action;
    if (action === "choose-piece") {
      openPicker();
    } else if (action === "clear-piece") {
      choosePiece(null);
    } else if (action === "edit") {
      draft.stage = "form";
      renderForm();
      panel.querySelector("h2")?.focus();
    } else if (action === "save-brief") {
      saveBrief((isConsult?"Consultation":"Custom design")+(selectedPiece()?" · "+selectedPiece().name:""),briefText())
      event.target.closest('button').outerHTML='<a class="studio-link" href="#/account?section=designs">View saved briefs</a>'
    } else if (action === "copy") {
      void copyBrief();
    } else if (action === "remove-photo") {
      const removedPdf = draft.file && referenceType(draft.file) === "application/pdf";
      stopPhotoCheck();
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = "";
      draft.file = null;
      renderForm("#studio-photo");
      panel.querySelector(".studio-status").textContent = removedPdf ? "Design PDF removed." : "Reference photo removed.";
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
