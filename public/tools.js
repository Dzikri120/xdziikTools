// Tools yang berjalan di browser. Memakai helper dari script.js ($, el, setStatus, dl, busy, nextFrame).
const loaded = {};
function loadScript(url) {
  if (!loaded[url]) {
    loaded[url] = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = url; s.onload = ok; s.onerror = () => no(new Error('Gagal memuat ' + url));
      document.head.append(s);
    });
  }
  return loaded[url];
}
const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const toBlob = (canvas, type, q) => new Promise((ok) => canvas.toBlob(ok, type, q));
const extOf = (type) => ({ 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }[type] || 'bin');
const baseName = (f) => f.name.replace(/\.[^.]+$/, '');

// Buka alat -> geser ke area kerja
document.querySelectorAll('.tabs button').forEach((b) => {
  b.addEventListener('click', () => $('work').scrollIntoView({ behavior: 'smooth', block: 'start' }));
});

// ---------- Hapus background ----------
$('bg-go').onclick = () => busy($('bg-go'), async () => {
  const file = $('bg-file').files[0];
  if (!file) return setStatus('bg-status', 'Pilih foto dulu.', true);
  $('bg-out').replaceChildren();
  setStatus('bg-status', 'Memuat model dan memproses. Jangan tutup halaman…');
  try {
    const lib = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm');
    const blob = await lib.removeBackground(file, { output: { format: 'image/png' } });
    const url = URL.createObjectURL(blob);
    $('bg-out').append(
      el('div', { className: 'checker' }, el('img', { src: url, alt: 'Hasil tanpa background' })),
      el('div', { className: 'actions' }, dl(url, 'Unduh PNG', baseName(file) + '-nobg.png')));
    setStatus('bg-status', 'Selesai.');
  } catch { setStatus('bg-status', 'Gagal memproses. Coba foto lain atau periksa koneksi internet.', true); }
});

// ---------- Kompres / resize / konversi ----------
$('img-go').onclick = () => busy($('img-go'), async () => {
  const files = [...$('img-file').files];
  if (!files.length) return setStatus('img-status', 'Pilih foto dulu.', true);
  const type = $('img-fmt').value, maxSide = Number($('img-max').value), q = Number($('img-q').value);
  const out = $('img-out'); out.replaceChildren();
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    setStatus('img-status', `Memproses ${i + 1} dari ${files.length}…`);
    await nextFrame();
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const s = maxSide ? Math.min(1, maxSide / Math.max(bmp.width, bmp.height)) : 1;
      const c = el('canvas');
      c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      const ctx = c.getContext('2d');
      if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await toBlob(c, type, q);
      const url = URL.createObjectURL(blob);
      out.append(el('div', { className: 'item' },
        el('div', {}, el('b', { textContent: f.name }), el('br'), el('span', { textContent: `${kb(f.size)} → ${kb(blob.size)} (${c.width}×${c.height})` })),
        dl(url, 'Unduh', `${baseName(f)}.${extOf(type)}`)));
    } catch {
      out.append(el('div', { className: 'item' }, el('span', { textContent: `${f.name}: tidak bisa dibaca` })));
    }
  }
  setStatus('img-status', 'Selesai.');
});

// ---------- PDF ----------
$('pdf-mode').onchange = () => {
  $('pdf-file').accept = $('pdf-mode').value === 'img' ? 'image/*' : 'application/pdf';
  $('pdf-file').value = '';
};
$('pdf-go').onclick = () => busy($('pdf-go'), async () => {
  const files = [...$('pdf-file').files];
  const mode = $('pdf-mode').value;
  if (!files.length) return setStatus('pdf-status', 'Pilih file dulu.', true);
  if (mode === 'pdf' && files.length < 2) return setStatus('pdf-status', 'Pilih minimal 2 file PDF.', true);
  $('pdf-out').replaceChildren();
  setStatus('pdf-status', 'Memproses…');
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js');
    const doc = await PDFLib.PDFDocument.create();
    for (const f of files) {
      if (mode === 'pdf') {
        const src = await PDFLib.PDFDocument.load(await f.arrayBuffer());
        (await doc.copyPages(src, src.getPageIndices())).forEach((p) => doc.addPage(p));
      } else {
        const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
        const c = el('canvas'); c.width = bmp.width; c.height = bmp.height;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0);
        const jpg = await doc.embedJpg(await (await toBlob(c, 'image/jpeg', 0.92)).arrayBuffer());
        const s = Math.min(1, 595 / bmp.width);
        const page = doc.addPage([bmp.width * s, bmp.height * s]);
        page.drawImage(jpg, { x: 0, y: 0, width: bmp.width * s, height: bmp.height * s });
      }
    }
    const blob = new Blob([await doc.save()], { type: 'application/pdf' });
    $('pdf-out').append(el('div', { className: 'actions' },
      dl(URL.createObjectURL(blob), `Unduh PDF (${doc.getPageCount()} halaman, ${kb(blob.size)})`, 'hasil.pdf')));
    setStatus('pdf-status', 'Selesai.');
  } catch { setStatus('pdf-status', 'Gagal membuat PDF. Pastikan file valid dan tidak dikunci password.', true); }
});

// ---------- QR Code ----------
$('qr-go').onclick = () => busy($('qr-go'), async () => {
  const text = $('qr-text').value.trim();
  if (!text) return setStatus('qr-status', 'Isi teks atau link dulu.', true);
  $('qr-out').replaceChildren();
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js');
    const c = el('canvas');
    await QRCode.toCanvas(c, text, { width: 320, margin: 2 });
    $('qr-out').append(c, el('div', { className: 'actions' }, dl(c.toDataURL('image/png'), 'Unduh PNG', 'qrcode.png')));
    setStatus('qr-status', '');
  } catch { setStatus('qr-status', 'Teks terlalu panjang atau library gagal dimuat.', true); }
});

// ---------- Video ke MP3 / GIF ----------
async function toMp3(file) {
  await loadScript('https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js');
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const audio = await ac.decodeAudioData(await file.arrayBuffer());
  const ch = Math.min(2, audio.numberOfChannels);
  const pcm = [...Array(ch).keys()].map((i) => {
    const f = audio.getChannelData(i), o = new Int16Array(f.length);
    for (let n = 0; n < f.length; n++) { const v = Math.max(-1, Math.min(1, f[n])); o[n] = v < 0 ? v * 32768 : v * 32767; }
    return o;
  });
  const enc = new lamejs.Mp3Encoder(ch, audio.sampleRate, 128), parts = [], step = 1152;
  for (let i = 0; i < pcm[0].length; i += step) {
    const b = enc.encodeBuffer(...pcm.map((p) => p.subarray(i, i + step)));
    if (b.length) parts.push(new Int8Array(b));
    if (i % (step * 400) === 0) await nextFrame();
  }
  const end = enc.flush(); if (end.length) parts.push(new Int8Array(end));
  return new Blob(parts, { type: 'audio/mpeg' });
}
async function toGif(file) {
  const { GIFEncoder, quantize, applyPalette } = await import('https://cdn.jsdelivr.net/npm/gifenc@1.0.3/+esm');
  const v = el('video', { src: URL.createObjectURL(file), muted: true, playsInline: true });
  await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = no; });
  const w = Math.min(480, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth);
  const fps = 10, total = Math.floor(Math.min(v.duration, 8) * fps);
  const c = el('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const gif = GIFEncoder();
  for (let i = 0; i < total; i++) {
    await new Promise((ok) => { v.onseeked = ok; v.currentTime = i / fps; });
    ctx.drawImage(v, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), w, h, { palette, delay: 1000 / fps });
    setStatus('vid-status', `Membuat GIF… ${Math.round((i + 1) / total * 100)}%`);
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}
$('vid-go').onclick = () => busy($('vid-go'), async () => {
  const file = $('vid-file').files[0];
  const mode = $('vid-mode').value;
  if (!file) return setStatus('vid-status', 'Pilih video dulu.', true);
  if (mode === 'mp3' && file.size > 100 * 1024 * 1024) return setStatus('vid-status', 'Untuk MP3, ukuran video maksimal 100 MB.', true);
  $('vid-out').replaceChildren();
  setStatus('vid-status', 'Memproses…');
  await nextFrame();
  try {
    const blob = mode === 'mp3' ? await toMp3(file) : await toGif(file);
    const url = URL.createObjectURL(blob);
    $('vid-out').append(
      mode === 'mp3' ? el('audio', { src: url, controls: true, style: 'width:100%' }) : el('img', { src: url, alt: 'Hasil GIF' }),
      el('div', { className: 'actions' }, dl(url, `Unduh ${mode.toUpperCase()} (${kb(blob.size)})`, `${baseName(file)}.${mode}`)));
    setStatus('vid-status', 'Selesai.');
  } catch { setStatus('vid-status', 'Browser tidak bisa membaca video ini. Coba format MP4 atau WebM.', true); }
});
