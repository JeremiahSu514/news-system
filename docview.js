// 文件附檔的顯示方式，主網站與投影畫面共用。
window.DocView = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkify = s => esc(s).replace(/https?:\/\/[^\s<>"'&）)]+(?:&amp;[^\s<>"'&）)]+)*/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  const safeLink = u => /^https:\/\//i.test(u || '') ? u : '';
  const cache = {}, waiting = {};
  // 只有 PDF 和圖片在頁面內預覽，其他一律下載，避免上傳的網頁檔在本站執行
  function toBlobUrl(f) {
    const bytes = Uint8Array.from(atob(f.data.split(',')[1] || ''), c => c.charCodeAt(0));
    const type = ['application/pdf', 'image/png', 'image/jpeg'].includes(f.type) ? f.type : 'application/octet-stream';
    return { url: URL.createObjectURL(new Blob([bytes], { type })), type, name: f.name };
  }
  const load = id => cache[id] ? Promise.resolve(cache[id]) : waiting[id] ||= (async () => {
    try {
      const f = await Store.getFile(id);
      if (!f) throw new Error('找不到檔案');
      return cache[id] = toBlobUrl(f);
    } finally { delete waiting[id]; }
  })();
  function file(id) {
    const f = cache[id];
    if (!f) return '<p class="mute">檔案載入中…</p>';
    const dl = `<p><a href="${f.url}" download="${esc(f.name)}">下載 ${esc(f.name)}</a></p>`;
    if (f.type === 'application/pdf') return `<iframe class="pdf" src="${f.url}#toolbar=0&navpanes=0&view=FitH" title="${esc(f.name)}"></iframe>${dl}`;
    return (f.type.startsWith('image/') ? `<img class="docimg" src="${f.url}" alt="${esc(f.name)}">` : '') + dl;
  }
  const body = d => `${d.text || d.body ? `<div class="doctext">${linkify(d.text || d.body)}</div>` : ''}
    ${safeLink(d.link) ? `<p><a href="${esc(d.link)}" target="_blank" rel="noopener">開啟連結 ↗</a></p>` : ''}`;
  return { safeLink, linkify, load, file, body, has: id => !!cache[id] };
})();
