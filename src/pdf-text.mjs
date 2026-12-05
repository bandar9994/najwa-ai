// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE): non-commercial use only;
// keep the Najwa AI name and the "Najwa AI by Bandar Altariqi" credit; no rebranding.

// The text of a PDF, read on the device with pdf.js (Mozilla), so it can be
// attached to a message like a text file and every model can read it. Only
// the text is read: no scripts in the PDF run, and nothing is drawn.
// Bundled into vendor/pdf-text.js (scripts/build-pdf-text.mjs), which the app
// loads only when a PDF is attached (renderer/attach-files.js).

// ---- reading order -------------------------------------------------------------
// A PDF stores where each piece of text goes on the page, often in the order
// it's drawn: left to right, also for Arabic. Read that way, an Arabic line
// comes out backwards ("القيروان حي" for "حي القيروان"), or letter by letter
// for some makers (Chromium writes each letter on its own, in its joined
// shape). So each line is put in reading order here, as the Unicode bidi
// algorithm does: the line goes the way most of its letters do; Arabic runs
// read right to left, English words and numbers left to right. Parts of a
// line far apart (a table's columns) are kept in their order, each read on
// its own, so "Street   صالح بن محمد" stays label then value.

const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const LTR = /[A-Za-z\u00C0-\u02AF\u0370-\u052F]/;
const DIGIT = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
const count = (s, re) => s.split('').filter((c) => re.test(c)).length;
const kind = (s) => (RTL.test(s) ? 'rtl' : LTR.test(s) ? 'ltr' : DIGIT.test(s) ? 'num' : 'neutral');

// The pieces of one part of a line, left to right on the page, in reading order.
function readingOrder(pieces) {
  const text = pieces.map((p) => p.str).join('');
  const rtlBase = count(text, RTL) > count(text, LTR);
  const kinds = pieces.map((p) => kind(p.str));
  // Runs of one direction: in a right-to-left line, English words and numbers
  // (with the spaces and signs between them); in a left-to-right one, Arabic
  // (with what's between Arabic pieces, numbers included).
  const inner = (k) => (rtlBase ? k === 'ltr' || k === 'num' : k === 'rtl');
  const join = (k) => (rtlBase ? k !== 'rtl' : k !== 'ltr');
  const runs = [];
  for (let i = 0; i < pieces.length;) {
    if (!inner(kinds[i])) {
      runs.push({ inner: false, items: [pieces[i]] });
      i++;
      continue;
    }
    let j = i;
    let end = i;
    while (j + 1 < pieces.length && join(kinds[j + 1])) {
      j++;
      if (inner(kinds[j])) end = j;
    }
    runs.push({ inner: true, items: pieces.slice(i, end + 1) });
    i = end + 1;
  }
  if (rtlBase) {
    // Right to left: the whole line reversed, each English or number run kept as it is.
    return runs.reverse().flatMap((r) => (r.inner ? r.items : r.items.slice().reverse()));
  }
  return runs.flatMap((r) => (r.inner ? r.items.slice().reverse() : r.items));
}

// A font's single glyph for a whole word (محمد, الله, ريال…) is given its
// letters in reading order, which pdf.js then reverses with the rest of the
// right-to-left text: put back. (The reversed spellings aren't Arabic words.)
const LIGATURES = new Map(['محمد', 'الله', 'لله', 'ريال', 'صلى الله عليه وسلم', 'جل جلاله'].map((w) => [[...w].reverse().join(''), w]));
const unreverse = (s) => LIGATURES.get(s) || s;

// Arabic in its joined shapes (presentation forms, U+FB50–FDFF, U+FE70–FEFF)
// back to plain letters, so models and searches read it.
const plainArabic = (s) => s.replace(/[\uFB50-\uFDFF\uFE70-\uFEFF]+/g, (m) => m.normalize('NFKC'));

/**
 * One page's text items (pdf.js getTextContent) as text in reading order,
 * a line per line on the page.
 */
export function pageText(items) {
  const lines = [];
  let line = [];
  let lineY = null;
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const y = item.transform ? item.transform[5] : 0;
    const size = Math.abs(item.height) || (item.transform ? Math.hypot(item.transform[2], item.transform[3]) : 0) || 10;
    // A new line: the previous piece ended one, or this one is clearly higher or lower.
    if (line.length && lineY != null && Math.abs(y - lineY) > size * 0.5) {
      lines.push(line);
      line = [];
    }
    if (item.str) {
      if (!line.length) lineY = y;
      line.push(item);
    }
    if (item.hasEOL && line.length) {
      lines.push(line);
      line = [];
    }
  }
  if (line.length) lines.push(line);

  const x = (p) => (p.transform ? p.transform[4] : 0);
  const sizeOf = (p) => Math.abs(p.height) || (p.transform ? Math.hypot(p.transform[2], p.transform[3]) : 0) || 10;
  return lines.map((line) => {
    // Words, from the drawing order: pdf.js puts a space piece where the PDF
    // has a space (its position is unreliable, set for left-to-right text, so
    // it's only used as a boundary), and a word may also end at a clear gap.
    const words = [];
    let word = [];
    const end = () => {
      if (word.length) words.push(word);
      word = [];
    };
    for (const p of line) {
      if (!p.str.trim()) {
        end();
        continue;
      }
      // The stretching mark (tatweel, U+0640) is only decoration: its text
      // goes, but its place on the line stays (it joins the letters around it).
      word.push({ ...p, str: unreverse(p.str).replace(/\u0640+\s*/g, '') });
    }
    end();
    const split = [];
    for (const w of words) {
      const pieces = w.slice().sort((a, b) => x(a) - x(b));
      let cur = [pieces[0]];
      for (let i = 1; i < pieces.length; i++) {
        const prev = pieces[i - 1];
        const gap = x(pieces[i]) - (x(prev) + (prev.width || 0));
        if (prev.width && gap > sizeOf(prev) * 0.25) {
          split.push(cur);
          cur = [];
        }
        cur.push(pieces[i]);
      }
      split.push(cur);
    }
    // Each word: its pieces in reading order, and where it is on the line.
    const items = split.map((pieces) => ({
      str: readingOrder(pieces).map((p) => p.str).join(''),
      left: Math.min(...pieces.map(x)),
      right: Math.max(...pieces.map((p) => x(p) + (p.width || 0))),
      size: sizeOf(pieces[0])
    })).sort((a, b) => a.left - b.left);
    if (!items.length) return '';
    // Digits and Latin letters drawn one by one at an even spacing (an ID
    // number or code in boxes) are one word.
    const single = (w) => w && [...w.str].length === 1 && /[0-9A-Za-z]/.test(w.str);
    const pitch = (i) => items[i].left - items[i - 1].left;
    const even = (i, j) => j >= 1 && j < items.length && single(items[j - 1]) && single(items[j]) && Math.abs(pitch(j) - pitch(i)) <= pitch(i) * 0.2;
    const spaced = (i) => single(items[i - 1]) && single(items[i]) && pitch(i) > 0 && (even(i, i - 1) || even(i, i + 1));
    // Parts far apart on the line (columns): each in reading order, in their order on the page.
    const parts = [[items[0]]];
    for (let i = 1; i < items.length; i++) {
      const gap = items[i].left - items[i - 1].right;
      if (gap > items[i - 1].size * 1.5 && !spaced(i)) parts.push([]);
      else if (!spaced(i)) parts[parts.length - 1].push({ str: ' ' });
      parts[parts.length - 1].push(items[i]);
    }
    return parts
      .map((part) => readingOrder(part).map((p) => p.str).join('').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('   ');
  }).map(plainArabic).join('\n');
}

/**
 * @param pdfjs   the pdf.js module
 * @param data    the PDF's bytes (Uint8Array)
 * @returns { text, pages, read }: the text (with "--- Page N ---" before each
 *          page of a longer PDF), how many pages it has, and how many were read
 *          (reading stops once there's more than maxChars of text).
 * Throws an Error whose code is 'password' (it needs one) or 'damaged'.
 */
export async function pdfText(pdfjs, data, { maxChars = 150000, maxPages = 2000 } = {}) {
  const task = pdfjs.getDocument({
    data: data.slice(),   // pdf.js may take over the buffer: give it a copy
    isEvalSupported: false,   // never turn anything in the PDF into code
    enableXfa: false,
    disableFontFace: true,
    useSystemFonts: false,
    stopAtErrors: false,
    verbosity: 0
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (err) {
    await task.destroy();
    const password = err && err.name === 'PasswordException';
    throw Object.assign(new Error(password ? 'The PDF needs a password.' : 'The PDF couldn\'t be read.'), { code: password ? 'password' : 'damaged' });
  }
  try {
    const parts = [];
    let length = 0;
    let read = 0;
    const last = Math.min(doc.numPages, maxPages);
    for (let p = 1; p <= last && length <= maxChars; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      let s = pageText(content.items);
      page.cleanup();
      read = p;
      s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (!s) continue;
      const block = doc.numPages > 1 ? `--- Page ${p} ---\n${s}` : s;
      parts.push(block);
      length += block.length + 2;
    }
    return { text: parts.join('\n\n'), pages: doc.numPages, read };
  } finally {
    await task.destroy();
  }
}
