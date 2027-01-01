# Timeline Studio — Editor video AI di peramban

[English](README.md) | [中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Português](README.pt-BR.md) | [ไทย](README.th.md) | [Tiếng Việt](README.vi.md) | [Русский](README.ru.md) | [العربية](README.ar.md) | **Bahasa Indonesia** | [Italiano](README.it.md)

[![Live Demo](https://img.shields.io/badge/Live_Demo-Timeline_Studio-35ead9?style=flat-square)](https://video-editor.ai-creator.top/)
[![skills.sh](https://skills.sh/b/MartinDelophy/ai-video-editor)](https://skills.sh/MartinDelophy/ai-video-editor)
[![Lihat semua kontributor](https://img.shields.io/github/contributors/MartinDelophy/ai-video-editor?style=flat-square)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md)

❤️ [Dukung Timeline Studio](SPONSORS.md)

Timeline Studio adalah editor video yang mengutamakan pemrosesan lokal di peramban. Susun klip di linimasa multitrack, buat narasi dan takarir, lalu ekspor hasilnya tanpa memasang aplikasi desktop.

[Buka editor](https://video-editor.ai-creator.top/) · [Tonton demo](https://youtu.be/LMbinQvsBzU) · [Panduan lengkap dalam bahasa Inggris](README.md)

![Antarmuka Timeline Studio](docs/screenshots/editor-timeline.png)

## Penggunaan teknologi sintesis secara bertanggung jawab

Alat ini hanya ditujukan untuk penelitian teknis dan pembelajaran. Gunakan foto atau video wajah Anda sendiri atau milik orang yang telah memberikan izin yang sah. Jangan membuat atau menyebarkan konten ilegal, melanggar hak orang lain, memalsukan identitas, atau menyajikan hasil sintesis sebagai rekaman asli. Pengguna bertanggung jawab atas konsekuensi hukum dari pelanggaran ketentuan ini.

## Pembaruan proyek

- **2026-12-30** — [v1.2.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.2.0) memungkinkan Anda menyesuaikan ruang kerja desktop. Seret pembatas untuk mengubah lebar panel atau tinggi linimasa. Klik dua kali untuk mengembalikan posisi semula.
  - Kategori tetap terlihat saat Anda menggulir daftar stiker. Gunakan tombol panah untuk berganti tab. Fitur pengurangan gerakan menonaktifkan efek riak pada alat aktif dan tombol pratinjau.
  - Hubungkan proksi LiteLLM Anda untuk membuat gambar dan video. Suara Hojo mempertahankan rentang angka dan tanda apostrof melengkung dalam bahasa Inggris.
- **2026-12-29** — Hubungkan HaryAI dengan kunci API Anda untuk membuat video dari teks atau gambar. Studio Router mendukung pembuatan gambar dan video. Delapan plugin cloud mendukung [video referensi](docs/video-reference.md) untuk mengikuti pergerakan kamera atau aksi. Puter dapat mengedit video dan ComfyUI dapat memuatnya ke alur kerja.
  - [Pembingkaian cerdas](docs/smart-framing.md) menambahkan prasetel narasi, tari, wawancara, dan olahraga. Kamera mengikuti orang dan memperlebar bidang saat gerakan meluas. Buka peringatan untuk menyesuaikan keyframe. Pratinjau sensor tetap terlihat ketika penggeser waktu diseret.
  - Di **Sensor pintar**, deteksi wajah atau tandai pelat nomor atau pesan. Mosaik, efek buram, dan warna pekat mengikuti target di perangkat Anda. Saat target hilang, seluruh bingkai klip ditutup. Tandai ulang target dan periksa video hasil ekspor sebelum membagikannya.
- **2026-12-28** — Aliran optik memperhalus kedipan mata dan gerakan bibir avatar. Jika WebGPU terputus, editor otomatis mencoba lagi. Dalam mode “Kualitas tinggi”, Anda dapat melanjutkan proses setelah memuat ulang halaman dengan berkas dan pengaturan yang sama di peramban yang sama.
  - Tiga efek baru mengikuti gerakan wajah — Kupu-kupu kaca, Mahkota bulan, dan Visor siber.
  - Gunakan loopling untuk membuat video dari teks atau gambar. Takarir WebVTT yang diimpor kini menampilkan tanda kutip dan karakter yang ditulis sebagai referensi numerik dengan benar.
- **2026-12-27** — Jika jaringan mengalami gangguan sementara, plugin akan mengulangi pemeriksaan status atau pengunduhan berkas tanpa mengirim permintaan pembuatan baru.
- **2026-12-24** — Editor kini mendukung MartLLM. Saat membagi narasi, editor mempertahankan penulisan waktu dan rasio dalam satu segmen serta menangani apostrof melengkung dan tanda pisah dalam bahasa Inggris.
- **2026-12-22** — Editor kini mendukung ImagineArt, Atlas Cloud, dan Magic Hour. Obrolan Claude tersedia dalam 13 bahasa dan hanya muncul saat server yang dikonfigurasi dapat diakses. Saat video diekspor, takarir berganti tepat pada bingkai pemotongan.
- **2026-12-21** — [v1.1.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.1.0) menambahkan penyimpanan otomatis di peramban, pencarian dan penggantian teks di seluruh takarir, serta impor dan ekspor bab dengan penanda waktu YouTube atau WebVTT.

[Commit terbaru di cabang main](https://github.com/MartinDelophy/ai-video-editor/commits/main/)

<details>
<summary>Pembaruan terdahulu</summary>

- **2026-11-13** — Gambar mini video diproses secara berkelompok agar pratinjau lebih responsif saat Anda menggeser kursor pemutaran pada proyek dengan banyak klip.
- **2026-11-10** — Pustaka media menyediakan 120 efek suara yang bisa dicari dan dipratinjau. Atur volume dan efek pudar langsung di linimasa.
- **2026-11-09** — Dua templat baru menyelaraskan foto dan video dengan irama musik. Ekspor 4K secara luring kini memakai lebih sedikit memori.
- **2026-11-08** — Pilih bagian dari sumber saat mengganti klip dan geser bingkai kunci untuk mengubah waktunya.
- **2026-11-07** — Ruang kerja templat memungkinkan Anda membuat montase tiga panel dengan media sendiri dan mengatur tempo dalam BPM.

</details>

## Fitur utama

- Buat narasi multibahasa dengan Piper dan Kokoro, serta takarir otomatis dengan Whisper.
- Animasikan potret mengikuti narasi dengan JoyVASA dan LivePortrait. Pratinjau hingga empat detik atau buat video sepanjang narasi dalam mode kualitas tinggi.
- Sunting beberapa trek dengan lapisan video, masker, filter, animasi, dan bingkai kunci.
- Simpan proyek dalam format `.timeline` dan ekspor video MP4 atau WebM melalui WebCodecs.

## Mulai cepat

Gunakan Node.js 20 atau lebih baru dan peramban berbasis Chromium versi terkini. Beberapa fitur AI memerlukan WebGPU.

```bash
git clone https://github.com/MartinDelophy/ai-video-editor.git
cd ai-video-editor
npm install
npm run dev
```

## Pemeriksaan dan build

```bash
npm run build
npm run check
```

## Dukungan dan masukan

[Laporkan masalah](https://github.com/MartinDelophy/ai-video-editor/issues) · [Bergabung di Discord](https://discord.gg/uq2uvUTBr) · [Peta jalan](ROADMAP.md)

## Lisensi

[MIT](LICENSE)

## ❤️ Terima kasih kepada para kontributor

Terima kasih kepada semua yang menulis kode, memperbaiki bug, menyempurnakan terjemahan dan dokumentasi, melaporkan masalah, atau berbagi ide. Berkat kalian, semakin banyak orang bisa menyunting video dengan mudah di Timeline Studio.

[![Lihat semua kontributor](docs/images/contributors.svg)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)

[Lihat semua kontributor](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors) · [Cara berkontribusi](CONTRIBUTING.md)

## Star History

<a href="https://www.star-history.com/?repos=MartinDelophy/ai-video-editor">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
    <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
  </picture>
</a>
