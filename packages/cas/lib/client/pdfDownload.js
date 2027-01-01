'use client';

/**
 * "Download" saves a real PDF file. It never opens the print dialog.
 *
 * Each sheet on screen (a report card's `.cas-a4`, a certificate sheet) is
 * drawn to an image by the browser itself, so fonts, Nepali text and colours
 * come out as they look, and placed on its own A4 page.
 *
 * Screens that do not have the sheets on them load the print page in a hidden
 * frame with `download=1`; that page builds the PDF and hands it back here.
 */

const A4 = { width: 210, height: 297 };
const MESSAGE = 'pravyo-pdf';
const TIMEOUT_MS = 180000;

/**
 * html-to-image rounds every text size down, so lines wrap differently from the
 * screen. Write the real sizes on the elements while the sheet is copied, and
 * leave font-size out of what it copies itself. Returns the undo.
 */
export function holdTextSizes(node) {
  const elements = [node, ...node.querySelectorAll('*')].filter((element) => element.style);
  const sizes = elements.map((element) => window.getComputedStyle(element).fontSize);
  const before = elements.map((element) => element.getAttribute('style'));
  elements.forEach((element, index) => element.style.setProperty('font-size', sizes[index], 'important'));
  return () => elements.forEach((element, index) => {
    if (before[index] === null) element.removeAttribute('style');
    else element.setAttribute('style', before[index]);
  });
}

/**
 * Build one PDF from `sheets` (one page each) and return it as a Blob.
 * `pixelRatio` is the sharpness: 2 is about 190 dots per inch, 3 is print quality.
 * `readable` puts the words and links over the picture, unseen, so they can be
 * searched, copied and read by a computer.
 */
export async function buildPdf(sheets, { pixelRatio = 2, readable = false } = {}) {
  const nodes = [...sheets].filter(Boolean);
  if (!nodes.length) throw new Error('There is nothing to download.');

  const [{ toJpeg }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
  await document.fonts?.ready;

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  // The library keeps the first list it gets, so every PDF passes the same one.
  const includeStyleProperties = [...window.getComputedStyle(document.documentElement)].filter((name) => name !== 'font-size');
  // Phones use a larger base text size; the same file must come out of every device.
  const root = document.documentElement;
  root.classList.add('pdf-root');
  try {
    for (const [index, node] of nodes.entries()) {
      // On a phone the sheet shrinks to the screen; lay it out at A4 to capture.
      node.classList.add('pdf-capture');
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      const words = readable ? wordsOf(node) : null;
      const releaseTextSizes = holdTextSizes(node);
      const image = await toJpeg(node, {
        quality: 0.92,
        pixelRatio,
        // Two logos may differ only after the "?" of their address.
        includeQueryParams: true,
        includeStyleProperties,
        backgroundColor: '#ffffff',
        width,
        height,
        // Screen-only margin, shadow and fit-to-screen scaling are not part of the page.
        style: { margin: '0', boxShadow: 'none', transform: 'none' },
      }).finally(() => {
        releaseTextSizes();
        node.classList.remove('pdf-capture');
      });

      if (index > 0) pdf.addPage('a4', 'portrait');
      const scale = Math.min(A4.width / width, A4.height / height);
      const w = width * scale;
      const h = height * scale;
      pdf.addImage(image, 'JPEG', (A4.width - w) / 2, 0, w, h);
      if (words) writeWords(pdf, words, scale, (A4.width - w) / 2);
    }
  } finally {
    root.classList.remove('pdf-root');
  }
  return pdf.output('blob');
}

/** Where every word and link of a sheet stands, in px from its corner. */
function wordsOf(node) {
  const corner = node.getBoundingClientRect();
  const place = (box) => ({ x: box.left - corner.left, y: box.top - corner.top, width: box.width, height: box.height });
  const words = [];
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode;
    const size = parseFloat(window.getComputedStyle(text.parentElement).fontSize);
    for (const match of text.textContent.matchAll(/\S+/g)) {
      // The PDF's own letters are Latin; Nepali stays in the picture only.
      if (!/^[\u0020-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]+$/.test(match[0])) continue;
      const range = document.createRange();
      range.setStart(text, match.index);
      range.setEnd(text, match.index + match[0].length);
      const box = range.getBoundingClientRect();
      if (box.width) words.push({ text: match[0], size, ...place(box) });
    }
  }
  const links = [...node.querySelectorAll('a[href]')].map((link) => ({ url: link.href, ...place(link.getBoundingClientRect()) }));
  return { words, links };
}

function writeWords(pdf, { words, links }, scale, left) {
  pdf.setFont('helvetica', 'normal');
  for (const word of words) {
    pdf.setFontSize(word.size * scale * (72 / 25.4));
    // As wide as the word in the picture, so words never run into each other.
    const horizontalScale = (word.width * scale) / (pdf.getTextWidth(word.text) || 1);
    pdf.text(`${word.text} `, left + word.x * scale, (word.y + word.height / 2 + word.size * 0.33) * scale, { renderingMode: 'invisible', horizontalScale });
  }
  for (const link of links) pdf.link(left + link.x * scale, link.y * scale, link.width * scale, link.height * scale, { url: link.url });
}

export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pdfName(fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Save the sheets currently on this page as one PDF file. */
export async function downloadSheets(sheets, fileName, options) {
  saveBlob(await buildPdf(sheets, options), fileName);
}

/**
 * Download the PDF of a print page without leaving the current screen.
 * `url` is the print page; `download=1` is added here.
 */
export function downloadPdfFromPage(url) {
  return new Promise((resolve, reject) => {
    const token = Math.random().toString(36).slice(2);
    const target = new URL(url, window.location.href);
    target.searchParams.set('download', '1');
    target.searchParams.set('pdfToken', token);
    target.searchParams.delete('print');

    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    // Off screen but laid out at desktop width, so sheets keep their A4 size.
    Object.assign(frame.style, { position: 'fixed', left: '-12000px', top: '0', width: '1280px', height: '1000px', border: '0' });

    const finish = (error, data) => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(timer);
      frame.remove();
      if (error) reject(error);
      else {
        saveBlob(data.blob, data.fileName);
        resolve();
      }
    };
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (data?.type !== MESSAGE || data.token !== token) return;
      finish(data.error ? new Error(data.error) : null, data);
    };
    const timer = window.setTimeout(() => finish(new Error('The PDF took too long to prepare. Please try again.')), TIMEOUT_MS);

    window.addEventListener('message', onMessage);
    frame.src = target.toString();
    document.body.appendChild(frame);
  });
}

/**
 * Called by a print page opened with `download=1`: builds the PDF from its
 * sheets and returns it to the screen that asked, or saves it directly when
 * the page was opened on its own.
 */
export async function answerPdfRequest(sheets, fileName, options) {
  const token = new URLSearchParams(window.location.search).get('pdfToken');
  const parent = window.parent !== window ? window.parent : null;
  try {
    const blob = await buildPdf(sheets, options);
    if (parent && token) parent.postMessage({ type: MESSAGE, token, blob, fileName }, window.location.origin);
    else saveBlob(blob, fileName);
  } catch (error) {
    if (parent && token) parent.postMessage({ type: MESSAGE, token, error: error?.message || 'The PDF could not be made.' }, window.location.origin);
    else throw error;
  }
}

function pdfName(name) {
  const clean = String(name || 'document').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'document';
  return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
}
