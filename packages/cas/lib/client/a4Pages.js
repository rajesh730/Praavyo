'use client';

import { downloadSheets } from './pdfDownload.js';

/**
 * A document of any length as real A4 pages. Each child of `source` is one
 * block and moves whole to the next page when it does not fit. A block marked
 * `data-a4-keep` (a heading) stays with the block after it. A block taller than
 * a page is cut between two words of its `data-a4-text` element.
 */
export async function downloadA4Pages(source, fileName, options) {
  const host = document.createElement('div');
  host.className = 'a4-pages';
  host.setAttribute('aria-hidden', 'true');
  document.body.appendChild(host);
  try {
    await document.fonts?.ready;
    fillPages(source, host);
    await downloadSheets(host.children, fileName, options);
  } finally {
    host.remove();
  }
}

function fillPages(source, host) {
  let page = addPage(host);
  for (const block of source.children) {
    let copy = block.cloneNode(true);
    page.appendChild(copy);
    if (fits(page)) continue;

    if (copy.previousElementSibling) {
      const heading = copy.previousElementSibling;
      const next = addPage(host);
      if (heading.hasAttribute('data-a4-keep') && heading.previousElementSibling) next.appendChild(heading);
      next.appendChild(copy);
      page = next;
    }
    while (!fits(page)) {
      const rest = cutToFit(page, copy);
      if (!rest) break;
      page = addPage(host);
      page.appendChild(rest);
      copy = rest;
    }
  }
}

function addPage(host) {
  const page = document.createElement('div');
  page.className = 'a4-flow';
  host.appendChild(page);
  return page;
}

function fits(page) {
  const limit = page.getBoundingClientRect().bottom - parseFloat(window.getComputedStyle(page).paddingBottom);
  return page.lastElementChild.getBoundingClientRect().bottom <= limit + 0.5;
}

/** Keep what fits of `block` on `page`; return a block holding the rest. */
function cutToFit(page, block) {
  const text = block.querySelector('[data-a4-text]');
  if (!text) return null;
  const rest = block.cloneNode(true);
  const restText = rest.querySelector('[data-a4-text]');
  const words = text.textContent.split(/(?<=\s)/);
  while (text.nextSibling) text.nextSibling.remove();
  while (restText.previousSibling) restText.previousSibling.remove();

  let low = 0;
  let high = words.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    text.textContent = words.slice(0, middle).join('');
    if (fits(page)) low = middle;
    else high = middle - 1;
  }
  const kept = Math.max(1, low);
  text.textContent = words.slice(0, kept).join('');
  restText.textContent = words.slice(kept).join('');
  return restText.textContent || restText.nextSibling ? rest : null;
}
