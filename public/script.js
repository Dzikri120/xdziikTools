const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  kids.forEach((k) => n.append(k));
  return n;
}
function setStatus(id, msg, err = false) {
  const s = $(id);
  s.textContent = msg;
  s.className = 'status' + (err ? ' err' : '');
}
async function readError(res) {
  try { return (await res.json()).error; } catch { return 'Terjadi kesalahan di server.'; }
}
function dl(href, label, name) {
  const a = el('a', { href, textContent: label });
  if (name) a.download = name;
  return a;
}
async function busy(btn, fn) {
  btn.disabled = true;
  try { await fn(); } finally { btn.disabled = false; }
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

// Tema
const saved = localStorage.getItem('theme');
if (saved) document.documentElement.dataset.theme = saved;
$('theme').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
};

// Tab
document.querySelectorAll('.tabs button').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('.tabs button, .panel').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    $(b.dataset.tab).classList.add('on');
  };
});

// ---------- HD Foto (di browser) ----------
const MAX_PIXELS = 24e6;

function sharpen(ctx, w, h, amount) {
  const src = ctx.getImageData(0, 0, w, h);
  const s = src.data;
  const out = ctx.createImageData(w, h);
  const o = out.data;
  for (let y = 0; y < h; y++) {
    const yu = (y > 0 ? y - 1 : y) * w;
    const yd = (y < h - 1 ? y + 1 : y) * w;
    const yc = y * w;
    for (let x = 0; x < w; x++) {
      const xl = x > 0 ? x - 1 : x;
      const xr = x < w - 1 ? x + 1 : x;
      const i = (yc + x) * 4;
      const u = (yu + x) * 4, d = (yd + x) * 4, l = (yc + xl) * 4, r = (yc + xr) * 4;
      for (let c = 0; c < 3; c++) {
        const lap = 4 * s[i + c] - s[u + c] - s[d + c] - s[l + c] - s[r + c];
        const v = s[i + c] + amount * lap;
        o[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      o[i + 3] = s[i + 3];
    }
  }
  ctx.putImageData(out, 0, 0);
}

$('hd-go').onclick = () => busy($('hd-go'), async () => {
  const file = $('hd-file').files[0];
  if (!file) return setStatus('hd-status', 'Pilih foto dulu.', true);
  $('hd-out').replaceChildren();
  setStatus('hd-status', 'Memproses…');
  await nextFrame();
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    let scale = Number($('hd-scale').value);
    const maxScale = Math.sqrt(MAX_PIXELS / (bmp.width * bmp.height));
    let note = '';
    if (scale > maxScale) {
      if (maxScale < 1.2) return setStatus('hd-status', 'Foto terlalu besar untuk diperbesar di browser.', true);
      scale = maxScale;
      note = ' Skala dikurangi otomatis karena foto besar.';
    }
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = el('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    sharpen(ctx, w, h, Number($('hd-sharp').value));

    const isPng = file.type === 'image/png';
    const blob = await new Promise((ok) => canvas.toBlob(ok, isPng ? 'image/png' : 'image/jpeg', 0.95));
    if (!blob) return setStatus('hd-status', 'Gagal membuat gambar hasil.', true);
    const after = URL.createObjectURL(blob);
    const before = URL.createObjectURL(file);
    $('hd-out').append(
      el('div', { className: 'pair' },
        el('figure', {}, el('img', { src: before, alt: 'Sebelum' }), el('figcaption', { textContent: `Sebelum (${bmp.width}×${bmp.height})` })),
        el('figure', {}, el('img', { src: after, alt: 'Sesudah' }), el('figcaption', { textContent: `Sesudah (${w}×${h})` }))),
      el('div', { className: 'actions' }, dl(after, 'Unduh hasil', 'hd-foto.' + (isPng ? 'png' : 'jpg'))));
    setStatus('hd-status', 'Selesai.' + note);
  } catch {
    setStatus('hd-status', 'File tidak bisa dibaca sebagai gambar.', true);
  }
});

// ---------- TikTok ----------
const proxy = (u, name) => `/api/dl?u=${encodeURIComponent(u)}&name=${encodeURIComponent(name)}`;

$('tt-go').onclick = () => busy($('tt-go'), async () => {
  const url = $('tt-url').value.trim();
  if (!url) return setStatus('tt-status', 'Tempel link TikTok dulu.', true);
  $('tt-out').replaceChildren();
  setStatus('tt-status', 'Mengambil data…');
  try {
    const res = await fetch('/api/tiktok', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }),
    });
    if (!res.ok) return setStatus('tt-status', await readError(res), true);
    const d = await res.json();
    const out = $('tt-out');
    if (d.cover) out.append(el('img', { src: d.cover, alt: 'Sampul video' }));
    out.append(el('div', { className: 'meta' },
      el('b', { textContent: d.title || 'Tanpa judul' }),
      el('span', { textContent: d.author ? '@' + d.author.replace(/^@/, '') : '' })));
    const actions = el('div', { className: 'actions' });
    if (d.hd) actions.append(dl(proxy(d.hd, 'tiktok-hd.mp4'), 'Video HD'));
    if (d.video) actions.append(dl(proxy(d.video, 'tiktok.mp4'), 'Video'));
    if (d.watermark) actions.append(dl(proxy(d.watermark, 'tiktok-wm.mp4'), 'Dengan watermark'));
    if (d.music) actions.append(dl(proxy(d.music, 'tiktok-audio.mp3'), 'Audio'));
    out.append(actions);
    if (d.images.length) {
      const g = el('div', { className: 'gallery' });
      d.images.forEach((src, i) => g.append(
        el('a', { href: proxy(src, `slide-${i + 1}.jpg`) }, el('img', { src, alt: `Foto ${i + 1}`, loading: 'lazy' }))));
      out.append(el('p', { className: 'hint', textContent: 'Slideshow foto. Ketuk gambar untuk mengunduh.' }), g);
    }
    setStatus('tt-status', '');
  } catch { setStatus('tt-status', 'Koneksi ke server gagal.', true); }
});
