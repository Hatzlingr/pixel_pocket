# Pixel Pocket

Aplikasi pencatatan keuangan personal untuk Android (siap iOS) yang **bebas iklan**, **100% offline**, **tanpa login/akun**, dan bergaya **Pixel RPG / 8-Bit Pocket**.

Dirancang untuk menyelesaikan dua keluhan paling umum di aplikasi keuangan harian: layar pembuka yang terlalu ramai menu, dan rasa malas mencatat setelah minggu ke-2.

---

## Fitur Utama (v1)

- **Zero-Tap Numpad (Layar Utama Catat):** Buka aplikasi langsung siap ketik nominal dengan tombol cepat `000` (Rupiah), dompet terakhir otomatis terpilih, kategori 1-tap, haptic halus, suara *blip* 8-bit opsional, dan toast **Urungkan** 4 detik.
- **Multi-Dompet + Transfer & Biaya Admin Akurat:** Pisahkan Tunai, Bank, dan E-Wallet. Pindah saldo antar dompet tidak mengacaukan total pengeluaran, sementara biaya admin opsional tetap dihitung akurat di arus kas.
- **Riwayat & Mode Privasi (`👁`):** Total saldo aktif bisa disamarkan sekali tap (`Rp ••••••`), filter per dompet, pencarian teks & tipe transaksi, serta edit/hapus transaksi dengan saldo otomatis sinkron.
- **Ringkasan Siklus Gajian + Gamifikasi Ringan (Opsional):** Atur tanggal mulai siklus (`1–28`), lihat Pemasukan vs Pengeluaran, rincian kategori (tap untuk *drilldown* ke Riwayat), plus **Daily Logging Streak** & **HP Kas Siklus** bergaya pixel RPG yang bisa dimatikan di Pengaturan.
- **2 Tema Pixel 100% Offline:** **Dark RPG** (indigo & emas, default) dan **Retro Cream** (terang). Seluruh font (`Silkscreen`, `VT323`, `Plus Jakarta Sans`), ikon vektor pixel 24×24, dan suara *blip* dibundel di dalam aplikasi.
- **Kepemilikan Data Penuh:** Penyimpanan SQLite lokal (WAL mode + foreign keys), **Export/Restore Backup JSON** tervalidasi & atomik (rollback total jika file rusak), serta **Export CSV** untuk Excel/Google Sheets.

---

## Arsitektur Singkat

```text
src/
├── domain/      # Logika bisnis 100% TypeScript murni (akuntansi, siklus, streak, backup, format)
├── db/          # SQLite lokal (migrations, seed idempoten, repository, Expo client)
├── theme/       # Palet Dark RPG & Retro Cream, tipografi, ikon SVG pixel 24×24
├── components/  # Komponen primitif pixel (Box, Button, Chip, Bar, Numpad, TopNavBar, UndoToast)
├── screens/     # RecordScreen, HistoryScreen, SummaryScreen, SettingsModal
├── services/    # Haptics + audio 8-bit lokal, file export/import offline
└── state/       # AppStore sinkron di atas SQLite
```

Dokumen desain dan rencana implementasi tersedia di:
- [docs/superpowers/specs/2026-12-30-moneyapp-design.md](docs/superpowers/specs/2026-12-30-moneyapp-design.md)
- [docs/superpowers/plans/2026-12-30-moneyapp-implementation-plan.md](docs/superpowers/plans/2026-12-30-moneyapp-implementation-plan.md)

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js 20+** (disarankan Node 24 untuk menjalankan test integrasi SQLite bawaan) dan **Expo Go** di HP Android (atau Android Emulator).

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan typecheck & seluruh test suite (domain + SQLite)
npm run typecheck
npm test

# 3. Jalankan dev server Expo lalu scan QR dari Expo Go di Android
npx expo start
```

---

## Prinsip Open Source

- **Nol iklan, nol paywall, nol telemetri.**
- **100% offline untuk semua fungsi inti.** Tidak ada pemanggilan API jaringan atau CDN eksternal.
- **Lisensi:** MIT (lihat [LICENSE](LICENSE)). Panduan kontribusi ada di [CONTRIBUTING.md](CONTRIBUTING.md).
