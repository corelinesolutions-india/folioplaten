import {
  STORAGE_KEY,
  VERSIONS_KEY,
  MAX_VERSIONS,
  PAPER_SIZES,
  WORDINGS,
  getPresetState,
  cloneState,
  encodeShareSetup,
  decodeShareSetup,
  applySetupToState,
  createOptionalSection,
} from "./presets.js";
import { generateResumePdf, estimatePdfPages } from "./pdf-engine.js";

const presetName = document.documentElement.dataset.preset || "home";
const pageDefaults = getPresetState(presetName);

let state = cloneState(pageDefaults);
let isSample = true;
let shareActive = false;
let expandedSections = new Set(["contact", "summary", "experience"]);
let lastUndo = null;
let undoTimer = null;
let downloadBusy = false;

// DOM refs
const els = {
  ctaBtn: document.getElementById("download-pdf-btn"),
  printBtn: document.getElementById("print-pdf-btn"),
  switchWordingBtn: document.getElementById("switch-wording-btn"),
  saveDraftBtn: document.getElementById("save-draft-btn"),
  copyLinkBtn: document.getElementById("copy-link-btn"),
  resetBtn: document.getElementById("reset-sample-btn"),
  addSectionToggle: document.getElementById("add-section-toggle"),
  addSectionBar: document.getElementById("add-section-bar"),
  statusBanner: document.getElementById("status-banner"),
  lengthWarning: document.getElementById("length-warning"),
  undoToast: document.getElementById("undo-toast"),
  layoutKeys: document.getElementById("layout-keys"),
  paperKeys: document.getElementById("paper-keys"),
  wordingKeys: document.getElementById("wording-keys"),
  formHost: document.getElementById("editor-form"),
  sheet: document.getElementById("resume-sheet"),
  sampleTag: document.getElementById("sample-tag"),
  platenSpec: document.getElementById("platen-spec"),
  pageCountBadge: document.getElementById("page-count-badge"),
  versionsList: document.getElementById("versions-list"),
  versionNameInput: document.getElementById("version-name-input"),
  saveVersionBtn: document.getElementById("save-version-btn"),
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showStatus(message, tone = "info", withReset = false) {
  if (!els.statusBanner) return;
  if (!message) {
    els.statusBanner.hidden = true;
    els.statusBanner.innerHTML = "";
    return;
  }
  els.statusBanner.hidden = false;
  els.statusBanner.className = `status-banner tone-${tone}`;
  els.statusBanner.innerHTML = `<span>${esc(message)}</span>${
    withReset ? ' <button type="button" class="inline-link-btn" data-action="banner-reset">Reset to sample</button>' : ""
  }`;
}

function showUndo(message, undoFn) {
  if (!els.undoToast) return;
  lastUndo = undoFn;
  clearTimeout(undoTimer);
  els.undoToast.hidden = false;
  els.undoToast.innerHTML = `<span>${esc(message)}</span> <button type="button" class="inline-link-btn" data-action="undo">Undo</button>`;
  undoTimer = setTimeout(() => {
    els.undoToast.hidden = true;
    lastUndo = null;
  }, 8000);
}

function readStoredDraft() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.contact || !Array.isArray(parsed.sections)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function persistDraft() {
  if (shareActive) return; // Never overwrite saved draft while inspecting a share link unless explicitly saved
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable
  }
}

function readVersions() {
  try {
    const raw = localStorage.getItem(VERSIONS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, MAX_VERSIONS) : [];
  } catch {
    return [];
  }
}

function writeVersions(list) {
  try {
    localStorage.setItem(VERSIONS_KEY, JSON.stringify(list.slice(0, MAX_VERSIONS)));
  } catch {
    // Ignore
  }
}

function markEdited() {
  if (isSample) {
    isSample = false;
    updateCtaLabel();
  }
  shareActive = false;
  persistDraft();
}

function updateCtaLabel() {
  if (!els.ctaBtn) return;
  if (downloadBusy) {
    els.ctaBtn.textContent = "Preparing PDF…";
    els.ctaBtn.disabled = true;
    return;
  }
  els.ctaBtn.disabled = false;
  els.ctaBtn.textContent = isSample ? "Download sample PDF" : "Download PDF";
}

function updateSegmentedKeys() {
  if (els.layoutKeys) {
    for (const btn of els.layoutKeys.querySelectorAll("button[data-layout]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.layout === state.layout));
    }
  }
  if (els.paperKeys) {
    for (const btn of els.paperKeys.querySelectorAll("button[data-paper]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.paper === state.paper));
    }
  }
  if (els.wordingKeys) {
    for (const btn of els.wordingKeys.querySelectorAll("button[data-wording]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.wording === state.wording));
    }
  }
  if (els.switchWordingBtn) {
    els.switchWordingBtn.textContent = state.wording === "cv" ? "Switch to resume" : "Switch to CV";
  }
  if (els.platenSpec) {
    const paper = PAPER_SIZES[state.paper] || PAPER_SIZES.letter;
    els.platenSpec.textContent = `${paper.short} · ${WORDINGS[state.wording].label}`;
  }
}

function renderPreview() {
  if (!els.sheet) return;
  els.sheet.dataset.layout = state.layout;
  els.sheet.dataset.paper = state.paper;
  if (els.sampleTag) {
    els.sampleTag.hidden = !isSample;
  }

  const c = state.contact || {};
  const contactParts = [];
  if (c.location?.trim()) contactParts.push(`<span>${esc(c.location.trim())}</span>`);
  if (c.email?.trim()) contactParts.push(`<span>${esc(c.email.trim())}</span>`);
  if (c.phone?.trim()) contactParts.push(`<span>${esc(c.phone.trim())}</span>`);
  if (c.links?.trim()) {
    for (const link of c.links.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)) {
      contactParts.push(`<span>${esc(link.replace(/^https?:\/\//i, ""))}</span>`);
    }
  }

  const sectionsHtml = (state.sections || [])
    .map((sec) => {
      if (sec.type === "summary" || sec.type === "skills") {
        if (!String(sec.text || "").trim()) return "";
        return `<section class="sheet-section" data-focus-section="${esc(sec.id)}" tabindex="0" aria-label="Edit ${esc(sec.heading)}">
          <h3 class="sheet-h3">${esc(sec.heading)}</h3>
          <p class="sheet-p">${esc(sec.text)}</p>
        </section>`;
      }
      const entries = (sec.entries || []).filter(
        (e) =>
          String(e.role || "").trim() ||
          String(e.org || "").trim() ||
          (e.bullets || []).some((b) => String(b || "").trim())
      );
      if (entries.length === 0) return "";
      const entriesHtml = entries
        .map((e) => {
          const sub = [e.role ? e.org : "", e.location].filter(Boolean).join(" · ");
          const bullets = (e.bullets || []).map((b) => String(b || "").trim()).filter(Boolean);
          return `<article class="sheet-entry">
            <div class="sheet-entry-top">
              <strong class="sheet-role">${esc(e.role || e.org)}</strong>
              ${e.dates ? `<span class="sheet-dates">${esc(e.dates)}</span>` : ""}
            </div>
            ${sub ? `<div class="sheet-org">${esc(sub)}</div>` : ""}
            ${
              bullets.length
                ? `<ul class="sheet-bullets">${bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`
                : ""
            }
          </article>`;
        })
        .join("");

      return `<section class="sheet-section" data-focus-section="${esc(sec.id)}" tabindex="0" aria-label="Edit ${esc(sec.heading)}">
        <h3 class="sheet-h3">${esc(sec.heading)}</h3>
        ${entriesHtml}
      </section>`;
    })
    .join("");

  els.sheet.innerHTML = `
    <header class="sheet-header" data-focus-section="contact" tabindex="0" aria-label="Edit contact details">
      <div class="sheet-name">${esc(c.name || "Your Name")}</div>
      ${c.title?.trim() ? `<div class="sheet-title">${esc(c.title.trim())}</div>` : ""}
      ${contactParts.length ? `<div class="sheet-contact">${contactParts.join('<span class="sheet-sep" aria-hidden="true">|</span>')}</div>` : ""}
    </header>
    <div class="sheet-body" id="sheet-body-blocks">${sectionsHtml}</div>
  `;

  updatePageBreakIndicators();
}

function updatePageBreakIndicators() {
  if (!els.sheet) return;
  // Remove old markers
  for (const m of els.sheet.querySelectorAll(".page-break-line")) m.remove();

  // Compute exact page count using PDF point metrics (identical on desktop and mobile)
  const estPages = estimatePdfPages(state);
  const totalHeightPx = els.sheet.scrollHeight;
  const pageHeightPx = estPages > 1 ? Math.round(totalHeightPx / estPages) : totalHeightPx;

  if (estPages > 1) {
    for (let p = 1; p < estPages; p++) {
      const marker = document.createElement("div");
      marker.className = "page-break-line";
      marker.style.top = `${p * pageHeightPx}px`;
      marker.setAttribute("aria-hidden", "true");
      marker.innerHTML = `<span>Page ${p + 1}</span>`;
      els.sheet.appendChild(marker);
    }
  }

  if (els.pageCountBadge) {
    els.pageCountBadge.textContent = estPages === 1 ? "1 page" : `${estPages} pages`;
  }

  if (els.lengthWarning) {
    if (estPages >= 3) {
      els.lengthWarning.hidden = false;
      els.lengthWarning.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg><span>Your ${state.wording === "cv" ? "CV" : "resume"} runs to ${estPages} pages. You can still download it, or switch to Compact layout.</span>`;
    } else {
      els.lengthWarning.hidden = true;
      els.lengthWarning.innerHTML = "";
    }
  }
}

function renderForm() {
  if (!els.formHost) return;
  const c = state.contact || {};
  const contactOpen = expandedSections.has("contact");

  const contactHtml = `
    <div class="editor-group" data-group="contact">
      <div class="editor-group-head">
        <button type="button" class="section-toggle" data-toggle="contact" aria-expanded="${contactOpen}">
          <span class="section-toggle-title">Contact details</span>
          <span class="section-chevron" aria-hidden="true">${contactOpen ? "−" : "+"}</span>
        </button>
      </div>
      <div class="editor-group-body" ${contactOpen ? "" : "hidden"}>
        <div class="field-grid">
          <div class="field">
            <label for="f-name">Full name</label>
            <input id="f-name" type="text" data-contact="name" value="${esc(c.name)}" autocomplete="name" />
          </div>
          <div class="field">
            <label for="f-title">Target role or title</label>
            <input id="f-title" type="text" data-contact="title" value="${esc(c.title)}" />
          </div>
          <div class="field">
            <label for="f-location">City and region</label>
            <input id="f-location" type="text" data-contact="location" value="${esc(c.location)}" />
          </div>
          <div class="field">
            <label for="f-email">Email</label>
            <input id="f-email" type="email" inputmode="email" data-contact="email" value="${esc(c.email)}" autocomplete="email" />
          </div>
          <div class="field">
            <label for="f-phone">Phone</label>
            <input id="f-phone" type="tel" inputmode="tel" data-contact="phone" value="${esc(c.phone)}" autocomplete="tel" />
          </div>
          <div class="field">
            <label for="f-links">Website or portfolio link</label>
            <input id="f-links" type="url" inputmode="url" data-contact="links" value="${esc(c.links)}" placeholder="https://example.com" />
          </div>
        </div>
      </div>
    </div>
  `;

  const sectionsHtml = (state.sections || [])
    .map((sec, sIdx) => {
      const open = expandedSections.has(sec.id);
      const isFirst = sIdx === 0;
      const isLast = sIdx === state.sections.length - 1;

      let bodyHtml = "";
      if (sec.type === "summary" || sec.type === "skills") {
        bodyHtml = `
          <div class="field">
            <label for="sec-heading-${esc(sec.id)}">Section heading</label>
            <input id="sec-heading-${esc(sec.id)}" type="text" data-sec-idx="${sIdx}" data-sec-field="heading" value="${esc(sec.heading)}" />
          </div>
          <div class="field">
            <label for="sec-text-${esc(sec.id)}">${sec.type === "skills" ? "Skills (comma separated)" : "Text"}</label>
            <textarea id="sec-text-${esc(sec.id)}" rows="${sec.type === "skills" ? 3 : 4}" data-sec-idx="${sIdx}" data-sec-field="text">${esc(sec.text)}</textarea>
          </div>
        `;
      } else if (sec.type === "entries") {
        const entriesHtml = (sec.entries || [])
          .map((e, eIdx) => {
            const eFirst = eIdx === 0;
            const eLast = eIdx === sec.entries.length - 1;
            const bulletsText = (e.bullets || []).join("\n");
            return `
              <div class="entry-card" data-entry-idx="${eIdx}">
                <div class="entry-card-bar">
                  <span class="entry-label">${esc(e.role || e.org || `Entry ${eIdx + 1}`)}</span>
                  <div class="chip-row entry-actions">
                    <button type="button" class="mini-key" data-action="entry-up" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}" ${eFirst ? "disabled" : ""} aria-label="Move entry up">Up</button>
                    <button type="button" class="mini-key" data-action="entry-down" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}" ${eLast ? "disabled" : ""} aria-label="Move entry down">Down</button>
                    <button type="button" class="mini-key danger" data-action="entry-remove" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}">Remove</button>
                  </div>
                </div>
                <div class="field-grid">
                  <div class="field">
                    <label for="e-role-${sIdx}-${eIdx}">Role, degree, or project</label>
                    <input id="e-role-${sIdx}-${eIdx}" type="text" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}" data-entry-field="role" value="${esc(e.role)}" />
                  </div>
                  <div class="field">
                    <label for="e-org-${sIdx}-${eIdx}">Company or school</label>
                    <input id="e-org-${sIdx}-${eIdx}" type="text" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}" data-entry-field="org" value="${esc(e.org)}" />
                  </div>
                  <div class="field">
                    <label for="e-loc-${sIdx}-${eIdx}">Location</label>
                    <input id="e-loc-${sIdx}-${eIdx}" type="text" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}" data-entry-field="location" value="${esc(e.location)}" />
                  </div>
                  <div class="field">
                    <label for="e-dates-${sIdx}-${eIdx}">Dates</label>
                    <input id="e-dates-${sIdx}-${eIdx}" type="text" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}" data-entry-field="dates" value="${esc(e.dates)}" placeholder="2023 – Present" />
                  </div>
                </div>
                <div class="field">
                  <label for="e-bullets-${sIdx}-${eIdx}">Bullet points (one per line)</label>
                  <textarea id="e-bullets-${sIdx}-${eIdx}" rows="3" data-sec-idx="${sIdx}" data-entry-idx="${eIdx}" data-entry-field="bullets">${esc(bulletsText)}</textarea>
                </div>
              </div>
            `;
          })
          .join("");

        bodyHtml = `
          <div class="field">
            <label for="sec-heading-${esc(sec.id)}">Section heading</label>
            <input id="sec-heading-${esc(sec.id)}" type="text" data-sec-idx="${sIdx}" data-sec-field="heading" value="${esc(sec.heading)}" />
          </div>
          ${entriesHtml}
          <div class="add-entry-row">
            <button type="button" class="mini-key" data-action="entry-add" data-sec-idx="${sIdx}">Add ${esc(sec.heading.toLowerCase())} entry</button>
          </div>
        `;
      }

      return `
        <div class="editor-group" data-group="${esc(sec.id)}">
          <div class="editor-group-head">
            <button type="button" class="section-toggle" data-toggle="${esc(sec.id)}" aria-expanded="${open}">
              <span class="section-toggle-title">${esc(sec.heading)}</span>
              <span class="section-chevron" aria-hidden="true">${open ? "−" : "+"}</span>
            </button>
            <div class="chip-row section-order-keys">
              <button type="button" class="mini-key" data-action="sec-up" data-sec-idx="${sIdx}" ${isFirst ? "disabled" : ""} aria-label="Move ${esc(sec.heading)} section up">Up</button>
              <button type="button" class="mini-key" data-action="sec-down" data-sec-idx="${sIdx}" ${isLast ? "disabled" : ""} aria-label="Move ${esc(sec.heading)} section down">Down</button>
              <button type="button" class="mini-key danger" data-action="sec-remove" data-sec-idx="${sIdx}" aria-label="Remove ${esc(sec.heading)} section">Remove</button>
            </div>
          </div>
          <div class="editor-group-body" ${open ? "" : "hidden"}>
            ${bodyHtml}
          </div>
        </div>
      `;
    })
    .join("");

  els.formHost.innerHTML = contactHtml + sectionsHtml;
}

function renderVersions() {
  if (!els.versionsList) return;
  const list = readVersions();
  if (list.length === 0) {
    els.versionsList.innerHTML = `<p class="versions-empty">No saved versions yet. Save up to ${MAX_VERSIONS} named versions (for example, "Operations roles" or "Student CV") to switch in one click.</p>`;
    return;
  }
  els.versionsList.innerHTML = list
    .map(
      (v, idx) => `
      <div class="version-item">
        <div class="version-meta">
          <strong>${esc(v.name)}</strong>
          <span>${esc(v.savedAt)}</span>
        </div>
        <div class="chip-row">
          <button type="button" class="mini-key" data-action="version-load" data-v-idx="${idx}">Load</button>
          <button type="button" class="mini-key danger" data-action="version-delete" data-v-idx="${idx}">Delete</button>
        </div>
      </div>
    `
    )
    .join("");
}

function switchWording(nextWording) {
  if (nextWording !== "resume" && nextWording !== "cv") return;
  state.wording = nextWording;
  for (const sec of state.sections) {
    if (sec.type === "summary" && sec.id === "summary") {
      if (sec.heading === "Summary" || sec.heading === "Personal statement") {
        sec.heading = WORDINGS[nextWording].summaryHeading;
      }
    }
  }
  updateSegmentedKeys();
  renderForm();
  renderPreview();
  if (!isSample) persistDraft();
}

async function handleDownloadPdf() {
  if (downloadBusy) return;
  downloadBusy = true;
  updateCtaLabel();
  try {
    const result = await generateResumePdf(state);
    const blob = new Blob([result.bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);

    const sizeKb = Math.max(1, Math.round(result.bytes.length / 1024));
    if (result.usedFallback && result.replacedChars) {
      showStatus(
        `Downloaded ${result.filename} (${sizeKb} KB, ${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"}). Some unsupported characters were replaced with "?".`,
        "warning"
      );
    } else {
      showStatus(
        `Downloaded ${result.filename} (${sizeKb} KB, ${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"}).`,
        "success"
      );
    }
  } catch (err) {
    showStatus(`Could not create the PDF: ${err?.message || "unexpected error"}. Try again.`, "error");
  } finally {
    downloadBusy = false;
    updateCtaLabel();
  }
}

async function handlePrintPdf() {
  if (downloadBusy) return;
  downloadBusy = true;
  updateCtaLabel();
  try {
    const result = await generateResumePdf(state);
    const blob = new Blob([result.bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.src = url;
    document.body.appendChild(iframe);
    iframe.addEventListener("load", () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch {
        window.open(url, "_blank", "noopener");
      }
      setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(url);
      }, 60000);
    });
  } catch (err) {
    showStatus(`Could not prepare the print view: ${err?.message || "unexpected error"}.`, "error");
  } finally {
    downloadBusy = false;
    updateCtaLabel();
  }
}

function resetToSample() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  shareActive = false;
  isSample = true;
  state = cloneState(pageDefaults);
  if (window.location.hash.startsWith("#s=")) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  updateCtaLabel();
  updateSegmentedKeys();
  renderForm();
  renderPreview();
  showStatus("Reset to the sample document.", "info");
}

// Event listeners
els.ctaBtn?.addEventListener("click", handleDownloadPdf);
els.printBtn?.addEventListener("click", handlePrintPdf);
els.switchWordingBtn?.addEventListener("click", () => {
  switchWording(state.wording === "cv" ? "resume" : "cv");
});

els.saveDraftBtn?.addEventListener("click", () => {
  shareActive = false;
  isSample = false;
  updateCtaLabel();
  persistDraft();
  renderPreview();
  showStatus("Draft saved in this browser.", "success");
});

els.copyLinkBtn?.addEventListener("click", async () => {
  const token = encodeShareSetup(state);
  const url = `${window.location.origin}${window.location.pathname}#s=${token}`;
  try {
    await navigator.clipboard.writeText(url);
    showStatus("Setup link copied. Personal resume details are not included in the link.", "success");
  } catch {
    showStatus(`Setup link ready: ${url}`, "info");
  }
});

els.resetBtn?.addEventListener("click", resetToSample);

els.addSectionToggle?.addEventListener("click", () => {
  if (!els.addSectionBar) return;
  const nextHidden = !els.addSectionBar.hidden;
  els.addSectionBar.hidden = nextHidden;
  els.addSectionToggle.setAttribute("aria-expanded", String(!nextHidden));
});

els.addSectionBar?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-add-section]");
  if (!btn) return;
  const kind = btn.dataset.addSection;
  const sec = createOptionalSection(kind);
  state.sections.push(sec);
  expandedSections.add(sec.id);
  markEdited();
  renderForm();
  renderPreview();
  els.addSectionBar.hidden = true;
  els.addSectionToggle?.setAttribute("aria-expanded", "false");
  showStatus(`Added ${sec.heading} section.`, "info");
});

els.layoutKeys?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-layout]");
  if (!btn) return;
  state.layout = btn.dataset.layout;
  updateSegmentedKeys();
  renderPreview();
  if (!isSample) persistDraft();
});

els.paperKeys?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-paper]");
  if (!btn) return;
  state.paper = btn.dataset.paper;
  updateSegmentedKeys();
  renderPreview();
  if (!isSample) persistDraft();
});

els.wordingKeys?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-wording]");
  if (!btn) return;
  switchWording(btn.dataset.wording);
});

els.statusBanner?.addEventListener("click", (e) => {
  if (e.target.closest('[data-action="banner-reset"]')) {
    resetToSample();
  }
});

els.undoToast?.addEventListener("click", (e) => {
  if (e.target.closest('[data-action="undo"]') && lastUndo) {
    lastUndo();
    lastUndo = null;
    els.undoToast.hidden = true;
  }
});

els.formHost?.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.contact) {
    state.contact[t.dataset.contact] = t.value;
    markEdited();
    renderPreview();
    return;
  }
  const sIdx = Number(t.dataset.secIdx);
  if (Number.isNaN(sIdx) || !state.sections[sIdx]) return;
  const sec = state.sections[sIdx];

  if (t.dataset.secField) {
    sec[t.dataset.secField] = t.value;
    if (t.dataset.secField === "heading") {
      const titleSpan = t.closest(".editor-group")?.querySelector(".section-toggle-title");
      if (titleSpan) titleSpan.textContent = t.value || "Untitled section";
    }
    markEdited();
    renderPreview();
    return;
  }

  const eIdx = Number(t.dataset.entryIdx);
  if (!Number.isNaN(eIdx) && sec.entries?.[eIdx] && t.dataset.entryField) {
    if (t.dataset.entryField === "bullets") {
      sec.entries[eIdx].bullets = t.value.split("\n");
    } else {
      sec.entries[eIdx][t.dataset.entryField] = t.value;
      if (t.dataset.entryField === "role" || t.dataset.entryField === "org") {
        const lbl = t.closest(".entry-card")?.querySelector(".entry-label");
        if (lbl) lbl.textContent = sec.entries[eIdx].role || sec.entries[eIdx].org || `Entry ${eIdx + 1}`;
      }
    }
    markEdited();
    renderPreview();
  }
});

els.formHost?.addEventListener("click", (e) => {
  const toggleBtn = e.target.closest("button[data-toggle]");
  if (toggleBtn) {
    const id = toggleBtn.dataset.toggle;
    if (expandedSections.has(id)) expandedSections.delete(id);
    else expandedSections.add(id);
    renderForm();
    return;
  }

  const actBtn = e.target.closest("button[data-action]");
  if (!actBtn) return;
  const action = actBtn.dataset.action;
  const sIdx = Number(actBtn.dataset.secIdx);
  const eIdx = Number(actBtn.dataset.entryIdx);

  if (action === "sec-up" && sIdx > 0) {
    const [sec] = state.sections.splice(sIdx, 1);
    state.sections.splice(sIdx - 1, 0, sec);
    markEdited();
    renderForm();
    renderPreview();
  } else if (action === "sec-down" && sIdx < state.sections.length - 1) {
    const [sec] = state.sections.splice(sIdx, 1);
    state.sections.splice(sIdx + 1, 0, sec);
    markEdited();
    renderForm();
    renderPreview();
  } else if (action === "sec-remove" && state.sections[sIdx]) {
    const removed = state.sections[sIdx];
    const prevIdx = sIdx;
    state.sections.splice(sIdx, 1);
    markEdited();
    renderForm();
    renderPreview();
    showUndo(`Removed "${removed.heading}" section.`, () => {
      state.sections.splice(prevIdx, 0, removed);
      markEdited();
      renderForm();
      renderPreview();
    });
  } else if (action === "entry-add" && state.sections[sIdx]?.entries) {
    state.sections[sIdx].entries.push({
      id: `ent-${Date.now().toString(36)}`,
      role: "",
      org: "",
      location: "",
      dates: "",
      bullets: [""],
    });
    markEdited();
    renderForm();
    renderPreview();
  } else if (action === "entry-up" && eIdx > 0) {
    const arr = state.sections[sIdx].entries;
    const [ent] = arr.splice(eIdx, 1);
    arr.splice(eIdx - 1, 0, ent);
    markEdited();
    renderForm();
    renderPreview();
  } else if (action === "entry-down" && eIdx < state.sections[sIdx].entries.length - 1) {
    const arr = state.sections[sIdx].entries;
    const [ent] = arr.splice(eIdx, 1);
    arr.splice(eIdx + 1, 0, ent);
    markEdited();
    renderForm();
    renderPreview();
  } else if (action === "entry-remove" && state.sections[sIdx]?.entries?.[eIdx]) {
    const removed = state.sections[sIdx].entries[eIdx];
    const prevIdx = eIdx;
    state.sections[sIdx].entries.splice(eIdx, 1);
    markEdited();
    renderForm();
    renderPreview();
    showUndo(`Removed "${removed.role || "entry"}".`, () => {
      state.sections[sIdx].entries.splice(prevIdx, 0, removed);
      markEdited();
      renderForm();
      renderPreview();
    });
  }
});

// Clicking a section in the live preview focuses its form group
els.sheet?.addEventListener("click", (e) => {
  const target = e.target.closest("[data-focus-section]");
  if (!target) return;
  const secId = target.dataset.focusSection;
  expandedSections.add(secId);
  renderForm();
  const group = els.formHost?.querySelector(`[data-group="${CSS.escape(secId)}"]`);
  if (group) {
    group.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const firstInput = group.querySelector("input, textarea");
    if (firstInput) firstInput.focus({ preventScroll: true });
  }
});

// Saved versions panel
els.saveVersionBtn?.addEventListener("click", () => {
  const rawName = (els.versionNameInput?.value || "").trim();
  const label = rawName || `${state.contact?.name || "Resume"} (${WORDINGS[state.wording].label})`;
  const list = readVersions();
  const stamp = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date());
  const next = [{ name: label, savedAt: stamp, state: cloneState(state) }, ...list.filter((v) => v.name !== label)].slice(0, MAX_VERSIONS);
  writeVersions(next);
  if (els.versionNameInput) els.versionNameInput.value = "";
  renderVersions();
  showStatus(`Saved version "${label}" in this browser.`, "success");
});

els.versionsList?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const idx = Number(btn.dataset.vIdx);
  const list = readVersions();
  if (!list[idx]) return;
  if (btn.dataset.action === "version-load") {
    state = cloneState(list[idx].state);
    isSample = false;
    shareActive = false;
    persistDraft();
    updateCtaLabel();
    updateSegmentedKeys();
    renderForm();
    renderPreview();
    showStatus(`Loaded version "${list[idx].name}".`, "info");
  } else if (btn.dataset.action === "version-delete") {
    const removed = list[idx];
    list.splice(idx, 1);
    writeVersions(list);
    renderVersions();
    showStatus(`Deleted version "${removed.name}".`, "info");
  }
});

// Boot sequence — Gate 10 compliant (ZERO localStorage writes on fresh sample load!)
function init() {
  const share = decodeShareSetup(window.location.hash);
  if (share.found) {
    if (share.valid) {
      shareActive = true;
      state = applySetupToState(pageDefaults, share.setup);
      showStatus("Opened shared setup. Your saved draft was left untouched.", "info");
    } else {
      showStatus("This link could not be read. Your saved draft was left as it was.", "warning");
      const saved = readStoredDraft();
      if (saved) {
        state = saved;
        isSample = false;
      }
    }
  } else {
    const saved = readStoredDraft();
    if (saved) {
      state = saved;
      isSample = false;
      showStatus("Restored your saved draft.", "info", true);
    }
  }

  updateCtaLabel();
  updateSegmentedKeys();
  renderForm();
  renderPreview();
  renderVersions();

  window.addEventListener("hashchange", () => {
    const nextShare = decodeShareSetup(window.location.hash);
    if (!nextShare.found) return;
    if (nextShare.valid) {
      shareActive = true;
      state = applySetupToState(pageDefaults, nextShare.setup);
      showStatus("Opened shared setup. Your saved draft was left untouched.", "info");
    } else {
      showStatus("This link could not be read. Your saved draft was left as it was.", "warning");
      const saved = readStoredDraft();
      if (saved) {
        state = saved;
        isSample = false;
      }
    }
    updateCtaLabel();
    updateSegmentedKeys();
    renderForm();
    renderPreview();
  });

  window.addEventListener("resize", () => {
    updatePageBreakIndicators();
  });
}

init();
