# Webtools (versi Vercel)

Tools yang berjalan baik di Vercel: HD Foto, Hapus Background, Kompres Foto, PDF, QR Code, Video ke MP3/GIF, dan TikTok Downloader.
Frontend HTML/CSS/JS murni, backend berupa Vercel Serverless Functions di folder `api/`.

## Struktur
```
api/tiktok.js    analisis link TikTok
api/dl.js        proxy unduhan (host diizinkan saja)
public/          index.html, style.css, script.js, tools.js
vercel.json
```

## Deploy ke Vercel
1. Upload folder ini ke repository GitHub baru.
2. Di vercel.com klik **Add New, Project**, lalu pilih repository tadi.
3. Framework Preset: **Other**. Biarkan Build Command kosong. Klik **Deploy**.

## Jalankan lokal
```bash
npm i -g vercel
vercel dev
```

## Cara kerja
- **Hapus Background, PDF, QR, Video ke MP3/GIF**: semua di browser. Library dimuat dari CDN jsDelivr (butuh internet). Model hapus background diunduh saat pertama dipakai.
- **Kompres Foto**: re-encode lewat canvas, sehingga EXIF dan lokasi terhapus.
- **HD Foto**: diproses di browser (canvas + sharpen), tanpa upload. Batas sekitar 24 megapiksel hasil. Bukan AI.
- **TikTok**: memakai API publik tikwm.com. Kalau layanan itu mati, tab TikTok ikut tidak jalan.
- Unduhan lewat `/api/dl`. File yang sangat besar bisa gagal karena batas waktu fungsi (30 detik).

## Yang tidak ada di versi ini
- **HD Video** dan **YouTube**: butuh FFmpeg dan yt-dlp, serta proses lama dan upload besar. Vercel tidak mendukungnya. Gunakan versi `webtools` (Express) di Railway, Render, Fly.io, atau VPS.

## Catatan
- Tidak ada pembatas request (penyimpanan memori tidak bertahan di serverless). Pasang Vercel Firewall atau Upstash Ratelimit jika dipublikasikan.
- TikTok melarang pengunduhan tanpa izin di syarat layanannya. Pakai untuk konten milikmu atau yang boleh diunduh.
