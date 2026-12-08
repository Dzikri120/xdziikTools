const absUrl = (u) => (!u ? null : u.startsWith('http') ? u : 'https://www.tikwm.com' + u);

function isTikTok(url) {
  try {
    const h = new URL(url).hostname;
    return h === 'tiktok.com' || h.endsWith('.tiktok.com');
  } catch {
    return false;
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  const url = String((req.body && req.body.url) || '').trim();
  if (!isTikTok(url)) return res.status(400).json({ error: 'Masukkan link TikTok yang valid.' });
  try {
    const r = await fetch('https://www.tikwm.com/api/?hd=1&url=' + encodeURIComponent(url), {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(20000),
    });
    const j = await r.json();
    if (j.code !== 0 || !j.data) {
      return res.status(404).json({ error: 'Video tidak ditemukan atau bersifat privat.' });
    }
    const d = j.data;
    res.setHeader('Cache-Control', 's-maxage=300');
    res.status(200).json({
      title: d.title || '',
      author: (d.author && (d.author.nickname || d.author.unique_id)) || '',
      cover: absUrl(d.cover),
      video: absUrl(d.play),
      hd: absUrl(d.hdplay),
      watermark: absUrl(d.wmplay),
      music: absUrl(d.music),
      images: (d.images || []).map(absUrl),
    });
  } catch {
    res.status(502).json({ error: 'Layanan TikTok tidak merespons. Coba lagi nanti.' });
  }
};
