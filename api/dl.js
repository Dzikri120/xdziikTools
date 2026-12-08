const { Readable } = require('stream');

const HOSTS = ['tikwm.com', 'tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokv.com'];

function allowed(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    return HOSTS.some((h) => u.hostname === h || u.hostname.endsWith('.' + h));
  } catch {
    return false;
  }
}

module.exports = async (req, res) => {
  const u = String(req.query.u || '');
  if (!allowed(u)) return res.status(400).json({ error: 'Sumber tidak diizinkan.' });
  try {
    const r = await fetch(u, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok || !r.body) return res.status(502).json({ error: 'Gagal mengambil file.' });
    const name = String(req.query.name || 'download').replace(/[^\w.\-]/g, '_').slice(0, 80);
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    Readable.fromWeb(r.body).pipe(res);
  } catch {
    res.status(502).json({ error: 'Gagal mengambil file.' });
  }
};
