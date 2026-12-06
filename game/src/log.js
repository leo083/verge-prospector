// Verge Prospector — the discovery log.
//
// Every entry is stamped with the sol it happened on, so the log reads as
// the season's diary: launches, charted worlds, harvests, trades, mishaps.
export function createLog(limit = 9) {
  return {
    entries: [],
    limit,
    add(sol, text) {
      this.entries.push({ sol, text });
      while (this.entries.length > this.limit) this.entries.shift();
    },
    clear() {
      this.entries.length = 0;
    },
  };
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Mirrors the log into a DOM element, cheapest first: skip the write when
// nothing changed since the last render.
export function renderLog(log, element) {
  if (!element) return;
  const html = log.entries
    .map((e) => `<div class="log-line"><span class="log-sol">Sol ${e.sol}</span> ${escapeHtml(e.text)}</div>`)
    .join('');
  if (element.dataset.rendered !== html) {
    element.innerHTML = html;
    element.dataset.rendered = html;
  }
}
