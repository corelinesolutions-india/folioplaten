// Self-hosted pdf-lib 1.17.1 + @pdf-lib/fontkit 1.1.1 PDF generator
// Embeds subsetted Outfit TTF for real selectable, ATS-readable text with accents and clickable links.
import { PAPER_SIZES, WORDINGS, getLayoutMetrics, makeFileName } from "./presets.js";

let vendorPromise = null;
let fontBytesCache = null;

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-vendor-src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.dataset.vendorSrc = src;
    s.async = false;
    s.addEventListener("load", () => {
      s.dataset.loaded = "true";
      resolve();
    }, { once: true });
    s.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
    document.head.appendChild(s);
  });
}

async function ensureVendors() {
  if (!vendorPromise) {
    vendorPromise = (async () => {
      if (!window.PDFLib) await loadScriptOnce("/vendor/pdf-lib.min.js");
      if (!window.fontkit) await loadScriptOnce("/vendor/fontkit.umd.min.js");
      if (!window.PDFLib || !window.fontkit) {
        throw new Error("PDF libraries did not initialize.");
      }
      return { PDFLib: window.PDFLib, fontkit: window.fontkit };
    })();
  }
  return vendorPromise;
}

async function loadOutfitTtf() {
  if (!fontBytesCache) {
    fontBytesCache = Promise.all([
      fetch("/fonts/Outfit-Regular.ttf").then((r) => {
        if (!r.ok) throw new Error("Outfit-Regular.ttf fetch failed");
        return r.arrayBuffer();
      }),
      fetch("/fonts/Outfit-Bold.ttf").then((r) => {
        if (!r.ok) throw new Error("Outfit-Bold.ttf fetch failed");
        return r.arrayBuffer();
      }),
    ]).then(([reg, bold]) => ({ reg: new Uint8Array(reg), bold: new Uint8Array(bold) }));
  }
  return fontBytesCache;
}

function sanitizeWinAnsi(text, tracker) {
  let out = "";
  for (const ch of String(text || "")) {
    const cp = ch.codePointAt(0);
    if ((cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff)) {
      out += ch;
    } else if (ch === "\u2013" || ch === "\u2014") {
      out += "-";
    } else if (ch === "\u2018" || ch === "\u2019") {
      out += "'";
    } else if (ch === "\u201c" || ch === "\u201d") {
      out += '"';
    } else if (ch === "\u2022") {
      out += "-";
    } else {
      out += "?";
      tracker.replaced = true;
    }
  }
  return out;
}

function wrapText(text, font, size, maxWidth) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Break ultra-long unspaced tokens (like long URLs) safely
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let part = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(part + ch, size) > maxWidth && part) {
            lines.push(part);
            part = ch;
          } else {
            part += ch;
          }
        }
        current = part;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function addUriAnnotation(pdfDoc, page, rect, uri) {
  const { PDFName, PDFString } = window.PDFLib;
  const linkAnnot = pdfDoc.context.register(
    pdfDoc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: rect,
      Border: [0, 0, 0],
      A: {
        Type: "Action",
        S: "URI",
        URI: PDFString.of(uri),
      },
    })
  );
  const existing = page.node.lookup(PDFName.of("Annots"));
  if (existing && typeof existing.push === "function") {
    existing.push(linkAnnot);
  } else {
    page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([linkAnnot]));
  }
}

function buildContactSegments(contact) {
  const segs = [];
  if (contact.location && contact.location.trim()) {
    segs.push({ text: contact.location.trim(), uri: null });
  }
  if (contact.email && contact.email.trim()) {
    const em = contact.email.trim();
    segs.push({ text: em, uri: `mailto:${em}` });
  }
  if (contact.phone && contact.phone.trim()) {
    const ph = contact.phone.trim();
    const digits = ph.replace(/[^+0-9]/g, "");
    segs.push({ text: ph, uri: digits ? `tel:${digits}` : null });
  }
  if (contact.links && contact.links.trim()) {
    const parts = contact.links
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const raw of parts) {
      const uri = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const display = raw.replace(/^https?:\/\//i, "");
      segs.push({ text: display, uri });
    }
  }
  return segs;
}

export async function generateResumePdf(state) {
  const { PDFLib, fontkit } = await ensureVendors();
  const { PDFDocument, StandardFonts, rgb } = PDFLib;

  const paper = PAPER_SIZES[state.paper] || PAPER_SIZES.letter;
  const metrics = getLayoutMetrics(state.layout);
  const wordingInfo = WORDINGS[state.wording] || WORDINGS.resume;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const nameStr = (state.contact?.name || "Untitled").trim();
  pdfDoc.setTitle(`${nameStr} ${wordingInfo.docTitle}`);
  pdfDoc.setCreator("Folioplaten");
  pdfDoc.setProducer("Folioplaten");

  let fontReg;
  let fontBold;
  let usedFallback = false;
  const fallbackTracker = { replaced: false };

  try {
    const ttf = await loadOutfitTtf();
    fontReg = await pdfDoc.embedFont(ttf.reg, { subset: true });
    fontBold = await pdfDoc.embedFont(ttf.bold, { subset: true });
  } catch {
    usedFallback = true;
    fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
    fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  const tx = (s) => (usedFallback ? sanitizeWinAnsi(s, fallbackTracker) : String(s || ""));

  const COLOR_INK = rgb(0x1c / 255, 0x21 / 255, 0x17 / 255);
  const COLOR_MUTED = rgb(0x45 / 255, 0x4b / 255, 0x3c / 255);
  const COLOR_RIBBON = rgb(0x8b / 255, 0x1e / 255, 0x3f / 255);
  const COLOR_RULE = rgb(0x5c / 255, 0x63 / 255, 0x50 / 255);

  const contentWidth = paper.widthPt - metrics.marginX * 2;
  let page = pdfDoc.addPage([paper.widthPt, paper.heightPt]);
  let y = paper.heightPt - metrics.marginTop;

  function ensureSpace(neededPt) {
    if (y - neededPt < metrics.marginBottom) {
      page = pdfDoc.addPage([paper.widthPt, paper.heightPt]);
      y = paper.heightPt - metrics.marginTop;
    }
  }

  // Header: Name
  const safeName = tx(nameStr);
  y -= metrics.nameSize;
  page.drawText(safeName, {
    x: metrics.marginX,
    y,
    size: metrics.nameSize,
    font: fontBold,
    color: metrics.nameColor === "ribbon" ? COLOR_RIBBON : COLOR_INK,
  });

  // Title / Role subtitle
  if (state.contact?.title && state.contact.title.trim()) {
    y -= metrics.titleSize + 5;
    const titleLines = wrapText(tx(state.contact.title), fontReg, metrics.titleSize, contentWidth);
    for (let i = 0; i < titleLines.length; i++) {
      if (i > 0) y -= metrics.titleSize + 3;
      page.drawText(titleLines[i], {
        x: metrics.marginX,
        y,
        size: metrics.titleSize,
        font: fontReg,
        color: COLOR_MUTED,
      });
    }
  }

  // Contact line with clickable link annotations
  const segments = buildContactSegments(state.contact || {});
  if (segments.length > 0) {
    y -= metrics.contactSize + 7;
    const sep = "  |  ";
    const sepW = fontReg.widthOfTextAtSize(sep, metrics.contactSize);
    let cursorX = metrics.marginX;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const segText = tx(seg.text);
      const segW = fontReg.widthOfTextAtSize(segText, metrics.contactSize);
      const needSep = cursorX > metrics.marginX;
      const totalW = (needSep ? sepW : 0) + segW;

      if (needSep && cursorX + totalW > metrics.marginX + contentWidth) {
        y -= metrics.contactSize + 4;
        cursorX = metrics.marginX;
      } else if (needSep) {
        page.drawText(sep, {
          x: cursorX,
          y,
          size: metrics.contactSize,
          font: fontReg,
          color: COLOR_MUTED,
        });
        cursorX += sepW;
      }

      page.drawText(segText, {
        x: cursorX,
        y,
        size: metrics.contactSize,
        font: fontReg,
        color: seg.uri ? COLOR_INK : COLOR_MUTED,
      });

      if (seg.uri) {
        addUriAnnotation(
          pdfDoc,
          page,
          [cursorX, y - 2, cursorX + segW, y + metrics.contactSize + 1],
          seg.uri
        );
      }
      cursorX += segW;
    }
  }

  // Sections
  for (const sec of state.sections || []) {
    const headingText = tx(sec.heading || "");
    if (!headingText) continue;

    // Skip empty sections cleanly
    if (sec.type === "summary" || sec.type === "skills") {
      if (!String(sec.text || "").trim()) continue;
    } else if (sec.type === "entries") {
      const nonEmpty = (sec.entries || []).filter(
        (e) =>
          String(e.role || "").trim() ||
          String(e.org || "").trim() ||
          (e.bullets || []).some((b) => String(b || "").trim())
      );
      if (nonEmpty.length === 0) continue;
    }

    // Reserve space for heading + at least 2 lines of content so heading is never orphaned
    ensureSpace(metrics.sectionGap + metrics.headingSize + metrics.lineHeight * 2.5);

    y -= metrics.sectionGap + metrics.headingSize;
    page.drawText(headingText, {
      x: metrics.marginX,
      y,
      size: metrics.headingSize,
      font: fontBold,
      color: COLOR_INK,
    });

    if (metrics.headingRule) {
      y -= 4;
      page.drawLine({
        start: { x: metrics.marginX, y },
        end: { x: metrics.marginX + contentWidth, y },
        thickness: 0.7,
        color: COLOR_RULE,
      });
      y -= 4;
    } else {
      y -= 5;
    }

    if (sec.type === "summary" || sec.type === "skills") {
      const lines = wrapText(tx(sec.text), fontReg, metrics.bodySize, contentWidth);
      for (const line of lines) {
        ensureSpace(metrics.lineHeight);
        y -= metrics.lineHeight;
        page.drawText(line, {
          x: metrics.marginX,
          y,
          size: metrics.bodySize,
          font: fontReg,
          color: COLOR_INK,
        });
      }
    } else if (sec.type === "entries") {
      const entries = (sec.entries || []).filter(
        (e) =>
          String(e.role || "").trim() ||
          String(e.org || "").trim() ||
          (e.bullets || []).some((b) => String(b || "").trim())
      );

      for (let ei = 0; ei < entries.length; ei++) {
        const entry = entries[ei];
        const role = tx(entry.role || "").trim();
        const org = tx(entry.org || "").trim();
        const loc = tx(entry.location || "").trim();
        const dates = tx(entry.dates || "").trim();
        const bullets = (entry.bullets || []).map((b) => tx(b).trim()).filter(Boolean);

        // Estimate entry header + first bullet to avoid splitting entry header from its content
        const firstBulletLines = bullets.length > 0
          ? wrapText(bullets[0], fontReg, metrics.bodySize, contentWidth - 14)
          : [];
        const minEntryHeight =
          (ei > 0 ? metrics.entryGap : 0) +
          metrics.lineHeight * (org || loc ? 2 : 1) +
          firstBulletLines.length * metrics.lineHeight;
        ensureSpace(minEntryHeight);

        if (ei > 0) y -= metrics.entryGap;

        // Role (left) + Dates (right)
        y -= metrics.lineHeight;
        const datesW = dates ? fontReg.widthOfTextAtSize(dates, metrics.metaSize) : 0;
        const roleMaxW = dates ? contentWidth - datesW - 12 : contentWidth;
        const roleLines = wrapText(role || org, fontBold, metrics.bodySize + 0.3, roleMaxW);

        if (dates) {
          page.drawText(dates, {
            x: metrics.marginX + contentWidth - datesW,
            y,
            size: metrics.metaSize,
            font: fontReg,
            color: COLOR_MUTED,
          });
        }
        for (let rl = 0; rl < roleLines.length; rl++) {
          if (rl > 0) {
            ensureSpace(metrics.lineHeight);
            y -= metrics.lineHeight;
          }
          page.drawText(roleLines[rl], {
            x: metrics.marginX,
            y,
            size: metrics.bodySize + 0.3,
            font: fontBold,
            color: COLOR_INK,
          });
        }

        // Org & Location line
        const subline = [role ? org : "", loc].filter(Boolean).join(" · ");
        if (subline) {
          ensureSpace(metrics.lineHeight);
          y -= metrics.lineHeight - 1;
          page.drawText(subline, {
            x: metrics.marginX,
            y,
            size: metrics.metaSize,
            font: fontReg,
            color: COLOR_MUTED,
          });
        }

        // Bullets
        const bulletIndent = 12;
        const bulletGlyph = usedFallback ? "-" : "\u2022";
        for (const bullet of bullets) {
          const bLines = wrapText(bullet, fontReg, metrics.bodySize, contentWidth - bulletIndent);
          for (let bi = 0; bi < bLines.length; bi++) {
            ensureSpace(metrics.lineHeight);
            y -= metrics.lineHeight;
            if (bi === 0) {
              page.drawText(bulletGlyph, {
                x: metrics.marginX + 2,
                y,
                size: metrics.bodySize,
                font: fontReg,
                color: COLOR_INK,
              });
            }
            page.drawText(bLines[bi], {
              x: metrics.marginX + bulletIndent,
              y,
              size: metrics.bodySize,
              font: fontReg,
              color: COLOR_INK,
            });
          }
          y -= metrics.bulletGap;
        }
      }
    }
  }

  const bytes = await pdfDoc.save({ useObjectStreams: false });
  const filename = makeFileName(nameStr, state.wording);
  return {
    bytes,
    pageCount: pdfDoc.getPageCount(),
    filename,
    usedFallback,
    replacedChars: fallbackTracker.replaced,
  };
}

// Pure deterministic page-count estimator in PDF points (matches pdf-lib output on both desktop & mobile)
export function estimatePdfPages(state) {
  const paper = PAPER_SIZES[state.paper] || PAPER_SIZES.letter;
  const m = getLayoutMetrics(state.layout);
  const contentW = paper.widthPt - m.marginX * 2;
  const usableH = paper.heightPt - m.marginTop - m.marginBottom;
  const charsPerLine = Math.max(45, Math.floor(contentW / (m.bodySize * 0.5)));

  const wrapCount = (text, indentChars = 0) => {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return 0;
    return Math.max(1, Math.ceil(clean.length / Math.max(30, charsPerLine - indentChars)));
  };

  let pages = 1;
  let used = m.nameSize + (state.contact?.title?.trim() ? m.titleSize + 5 : 0) + m.contactSize + 10;

  const consume = (h) => {
    if (used + h > usableH) {
      pages += 1;
      used = h;
    } else {
      used += h;
    }
  };

  for (const sec of state.sections || []) {
    if (!sec.heading) continue;
    if (sec.type === "summary" || sec.type === "skills") {
      const lines = wrapCount(sec.text);
      if (lines === 0) continue;
      consume(m.sectionGap + m.headingSize + 8 + lines * m.lineHeight);
    } else if (sec.type === "entries") {
      const entries = (sec.entries || []).filter(
        (e) => String(e.role || "").trim() || String(e.org || "").trim() || (e.bullets || []).some((b) => String(b || "").trim())
      );
      if (entries.length === 0) continue;
      consume(m.sectionGap + m.headingSize + 8);
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        let eh = (i > 0 ? m.entryGap : 0) + m.lineHeight;
        if (e.org || e.location) eh += m.lineHeight - 1;
        for (const b of e.bullets || []) {
          const bl = wrapCount(b, 3);
          if (bl > 0) eh += bl * m.lineHeight + m.bulletGap;
        }
        consume(eh);
      }
    }
  }
  return pages;
}
