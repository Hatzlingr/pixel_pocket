# Rencana Implementasi: Pixel Pocket Finance (MoneyApp v1)

**Berdasarkan Desain:** [2026-12-30-moneyapp-design.md](../specs/2026-12-30-moneyapp-design.md)  
**Stack Terpilih:** React Native + Expo (TypeScript, New Architecture + Hermes) + `expo-sqlite` + Drizzle ORM  
**Pendekatan Pengujian:** Vertical-slice TDD pada seluruh logika domain keuangan, siklus tanggal, streak, dan backup/restore.

---

## 1. Struktur Folder Proyek

Pemisahan tegas antara logika bisnis murni (tanpa dependensi React/Expo agar cepat dites dan mudah dirawat kontributor *open source*) dengan layer database dan UI:

```text
MoneyApp/
├── assets/
│   ├── fonts/                 # Silkscreen, VT323, Plus Jakarta Sans (dibundel offline)
│   └── sounds/                # blip-save.wav (efek 8-bit mungil offline)
├── docs/superpowers/
│   ├── specs/                 # Dokumen desain yang disetujui
│   └── plans/                 # Rencana implementasi ini
├── src/
│   ├── domain/                # 100% Pure TypeScript (tanpa import Expo/RN)
│   │   ├── types.ts           # Tipe entitas Wallet, Category, Transaction, Settings
│   │   ├── accounting.ts      # Saldo dompet, aturan transfer + biaya admin, validasi nominal
│   │   ├── cycle.ts           # Rentang siklus tanggal gajian (1–28) & agregasi ringkasan
│   │   ├── streak.ts          # Daily logging streak (occurred_at) & rasio HP/Gold bar
│   │   ├── format.ts          # Format Rupiah, input numpad ('000', backspace, batas 12 digit)
│   │   └── backup.ts          # Validasi skema JSON v1 & generator CSV UTF-8
│   ├── db/
│   │   ├── client.ts          # openDatabaseSync, PRAGMA WAL & foreign_keys ON
│   │   ├── schema.ts          # Skema 4 tabel Drizzle (wallets, categories, transactions, app_settings)
│   │   ├── migrations/        # Migrasi SQL berversi terbundel lokal
│   │   ├── seed.ts            # Seed awal idempoten (3 dompet + kategori Indonesia)
│   │   └── repositories/      # CRUD dompet, kategori, transaksi (+ Undo), pengaturan, atomic restore
│   ├── theme/
│   │   ├── palettes.ts        # Palet Dark RPG (default) & Retro Cream (light)
│   │   ├── typography.ts      # Skala font Silkscreen, VT323, Plus Jakarta Sans
│   │   └── icons.tsx          # Path SVG MIT dari halfmage/pixelarticons via react-native-svg
│   ├── components/
│   │   ├── PixelBox.tsx       # Border 2px tajam + hard offset shadow
│   │   ├── PixelButton.tsx    # Tombol taktil 8-bit (min 48dp touch target)
│   │   ├── PixelChip.tsx      # Pill kategori & filter
│   │   ├── PixelBar.tsx       # Segmented HP/Gold bar & category progress bar
│   │   ├── PixelNumpad.tsx    # Keypad 3x4 (1–9, 000, 0, backspace + long-press clear)
│   │   ├── TopNavBar.tsx      # Catat | Riwayat | Ringkasan + ikon Pengaturan
│   │   └── UndoToast.tsx      # Toast non-blocking 4 detik dengan tombol Urungkan
│   ├── screens/
│   │   ├── RecordScreen.tsx   # Layar 1: Zero-Tap Catat + Detail bottom sheet
│   │   ├── HistoryScreen.tsx  # Layar 2: Riwayat, Total Saldo (privasi), Dompet, Edit/Hapus
│   │   ├── SummaryScreen.tsx  # Layar 3: Ringkasan siklus gajian, Streak, HP Bar, Kategori
│   │   └── SettingsModal.tsx  # Pengaturan: Dompet, Kategori, Siklus, Tema, Backup/CSV
│   ├── services/
│   │   ├── feedback.ts        # Wrapper expo-haptics & suara 8-bit blip (menghormati toggle)
│   │   └── fileTransfer.ts    # Wrapper expo-file-system, expo-sharing, expo-document-picker
│   └── state/
│       └── AppStore.tsx       # State reaktif ringan + refresh terkendali (bebas zombie query)
└── __tests__/                 # Test suite per seam publik
```

---

## 2. Testing Seams (Disepakati Sebelum Mulai Menulis Test)

Pengujian difokuskan pada batas publik (*seams*) yang paling kritis—bukan detail implementasi internal:

1. **`domain/accounting`** — Menangkap galat saldo dompet, double-counting transfer, pencatatan biaya admin, batas 12 digit, serta pemisahan Total Saldo Aktif vs. dompet terarsip. *(Tidak menguji rendering UI.)*
2. **`domain/cycle`** — Menangkap bug batas tanggal siklus gajian (misal tanggal 25–24, pergantian tahun Des→Jan, clamping Februari 28/29 hari) dan persentase kategori.
3. **`domain/streak`** — Menangkap bug perhitungan streak saat *backdate* (`occurred_at`), pengecualian tanggal masa depan, rekor terbaik, serta pembagian nol pada HP/Gold bar saat pemasukan = 0.
4. **`domain/backup`** — Menangkap file JSON rusak/versi salah/referensi FK hilang sebelum menyentuh SQLite, serta *escaping* koma, kutip ganda, dan baris baru pada ekspor CSV.
5. **`db/repositories`** — Menangkap kegagalan seed idempoten, transaksi transfer/edit/hapus/undo, aturan arsip/unarchive (termasuk proteksi dompet aktif terakhir), dan rollback penuh saat restore JSON gagal.

---

## 3. Tahapan Implementasi (7 Fase)

### Fase 1 — Inisialisasi Repo, Scaffold Expo, & Fondasi Test
- Inisialisasi Git di `d:\experiments\MoneyApp` dan buat `.gitignore` (termasuk `.superpowers/`, `node_modules/`, build artifacts).
- Scaffold aplikasi Expo TypeScript (New Architecture + Hermes) dan konfigurasi `app.json` (Android edge-to-edge, nama sementara `Pixel Pocket`, izin minimal tanpa akses internet paksa).
- Pasang dependensi inti yang kompatibel dengan Expo SDK terpasang:
  - `expo-sqlite`, `drizzle-orm` (+ `drizzle-kit` sebagai devDependency)
  - `react-native-svg`, `react-native-pager-view`, `react-native-safe-area-context`
  - `expo-haptics`, library audio stabil Expo (`expo-audio` atau `expo-av`)
  - `expo-file-system`, `expo-sharing`, `expo-document-picker`
  - Bundled fonts (`@expo-google-fonts/silkscreen`, `@expo-google-fonts/vt323`, `@expo-google-fonts/plus-jakarta-sans` + `expo-font`)
- Siapkan Jest + `ts-jest` (atau `jest-expo`) + TypeScript strict (`tsc --noEmit`).
- **Checkpoint Verifikasi:** `npm test` dan `npx tsc --noEmit` lulus bersih; aplikasi template berhasil dijalankan lewat Expo.

### Fase 2 — Domain Logic Inti (Vertical-Slice TDD)
Kerjakan satu *slice* demi satu *slice* (tulis test gagal dulu → tulis kode minimal hingga hijau):
1. **`domain/format.ts`:** Formatting Rupiah (`Rp 25.000`, mode mask `Rp ••••••`), reducer input numpad (digit `0–9`, `000`, `backspace`, `clear`, batas 12 digit, anti nol di depan).
2. **`domain/accounting.ts`:** Perhitungan saldo per dompet dari `initial_balance + transactions`, aturan `transfer` (`wallet_id` berkurang `amount + admin_fee`, `to_wallet_id` bertambah `amount`), total saldo dompet aktif saja, serta validasi domain transaksi.
3. **`domain/cycle.ts`:** Perhitungan rentang `[startMs, endMs)` untuk `cycle_start_day` (1–28) dengan navigasi bulan sebelumnya/berikutnya, serta agregasi Pemasukan, Pengeluaran (+ `admin_fee` sebagai pos `Biaya Admin`), Selisih Bersih, dan rincian kategori.
4. **`domain/streak.ts`:** Perhitungan `currentStreak` & `bestStreak` berbasis hari lokal `occurred_at` (≤ hari ini), plus perhitungan persentase & status warna HP/Gold bar (hijau/emas/merah/netral).
5. **`domain/backup.ts`:** Parser & validator ketat payload JSON `schemaVersion: 1` (memeriksa keutuhan FK wallet/category & integer nominal) serta generator CSV UTF-8.
- **Checkpoint Verifikasi:** Seluruh unit test di `__tests__/domain/` hijau 100%.

### Fase 3 — Database SQLite Lokal, Migrasi Offline, & Repository
- Konfigurasi `src/db/client.ts` menggunakan `openDatabaseSync('pixel_pocket.db')` dengan `PRAGMA journal_mode = WAL;` dan `PRAGMA foreign_keys = ON;`.
- Definisikan skema 4 tabel (`wallets`, `categories`, `transactions`, `app_settings`) + indeks pada `transactions(occurred_at)` dan `transactions(wallet_id)` agar filter riwayat tetap instan meski ada ribuan catatan.
- Buat runner migrasi SQL lokal terbundel dan fungsi `seedInitialData()` yang idempoten (3 dompet bawaan `Tunai`, `Bank`, `E-Wallet`; 6 kategori pengeluaran; 3 kategori pemasukan; default pengaturan).
- Implementasikan repository (`walletRepo`, `categoryRepo`, `transactionRepo`, `settingsRepo`, `backupRepo`) termasuk:
  - Simpan + hapus cepat (untuk fitur **Urungkan/Undo**).
  - Arsip & *unarchive* dompet/kategori dengan penjagaan minimal 1 dompet aktif.
  - Restore JSON dalam satu transaksi SQLite atomik (rollback penuh jika terjadi galat).
- **Checkpoint Verifikasi:** Suite test repository hijau (memverifikasi seed idempoten, konsistensi saldo setelah edit/hapus, proteksi arsip dompet terakhir, dan rollback restore gagal).

### Fase 4 — Sistem Visual Pixel RPG, Aset Offline, & Shell Navigasi
- Bangun `src/theme/palettes.ts` (Dark RPG Indigo+Emas default & Retro Cream terang) dan `ThemeProvider` yang reaktif terhadap `app_settings.theme_mode`.
- Siapkan kumpulan ikon SVG MIT dari `halfmage/pixelarticons` di `src/theme/icons.tsx` (dompet, koin, makan, transport, belanja, kopi/jajan, tagihan, gaji, bonus, hadiah, cari, mata privasi, gerigi pengaturan, panah, transfer, api streak, hapus/backspace, centang).
- Bundel aset audio WAV 8-bit *blip* ringan di `assets/sounds/` dan buat `src/services/feedback.ts` (haptic + SFX yang menghormati pengaturan user).
- Bangun komponen primitif pixel: `PixelBox`, `PixelButton` (area sentuh ≥48×48 dp + efek tekan ke bawah 2px), `PixelChip`, `PixelBar` (segmented RPG bar), `PixelNumpad`, `UndoToast`, dan `TopNavBar`.
- Rangkai root shell aplikasi: `TopNavBar` (`Catat | Riwayat | Ringkasan` + `⚙`) terhubung dua arah dengan `react-native-pager-view` (swipe kiri/kanan + tap tab), menghormati safe-area Android dan tombol Back sistem.
- **Checkpoint Verifikasi:** Aplikasi terbuka langsung di tab `Catat` dengan tema Dark RPG, font piksel & ikon vektor tampil tajam 100% offline, swipe antar 3 layar mulus.

### Fase 5 — Layar 1 (Catat Zero-Tap) & Layar 2 (Riwayat & Dompet)
- **Layar Catat (`RecordScreen.tsx`):**
  - Segmented toggle `Keluar | Masuk | Pindah` yang mengganti warna aksen aktif secara otomatis.
  - Pemilih dompet (auto-select terakhir dipakai; mode `Pindah` menampilkan `Dari → Ke`) + tampilan saldo dompet aktif (menghormati mode privasi).
  - Layar nominal `VT323` besar + strip kategori cepat horizontal (otomatis menyimpan kategori terakhir dipakai per tipe).
  - Bottom sheet `+ Detail`: input catatan (`Plus Jakarta Sans`), pemilih tanggal & jam (default sekarang, dukung *backdate*), dan input **Biaya Admin** (khusus mode `Pindah`).
  - Integrasi `PixelNumpad` + tombol Simpan + haptic/blip + `UndoToast` 4 detik.
- **Layar Riwayat & Dompet (`HistoryScreen.tsx`):**
  - Header Total Saldo Aktif + tombol privasi `👁` persisten.
  - Banner tipis *first-run* (bisa ditutup permanen) mengajak atur saldo awal dompet bila semua dompet masih Rp 0 & belum diubah.
  - Strip kartu dompet (tap untuk filter daftar transaksi, plus pintasan `+ Dompet`).
  - Kotak pencarian + filter tipe (`Semua`, `Keluar`, `Masuk`, `Pindah`).
  - Daftar transaksi terkelompok per hari (`Hari Ini`, `Kemarin`, tanggal) dengan total bersih harian (tidak menghitung pokok transfer).
  - Sheet **Edit / Hapus** saat transaksi diketuk (mendukung transaksi dari dompet/kategori terarsip tanpa merusak referensi lama).
- **Checkpoint Verifikasi:** Alur harian penuh bekerja mulus: catat pengeluaran → urungkan → catat ulang → catat pindah saldo + biaya admin → cek saldo tiap dompet → cari, edit, dan hapus di Riwayat.

### Fase 6 — Layar 3 (Ringkasan Bulanan & Gamifikasi) + Pengaturan & Backup
- **Layar Ringkasan (`SummaryScreen.tsx`):**
  - Pemilih siklus `‹ 25 Nov – 24 Des ›` sesuai `cycle_start_day`.
  - Kartu ringkas Pemasukan, Pengeluaran (termasuk Biaya Admin), dan Selisih Bersih.
  - Panel Gamifikasi Ringan (tampil saat `gamification_enabled = true`): lencana **Streak Aktif & Rekor Terbaik** + **Bar HP/Gold** segmen pixel sesuai rasio sisa kas siklus berjalan.
  - Daftar rincian kategori pengeluaran/pemasukan dengan `PixelBar` dan persentase; mengetuk kategori langsung berpindah ke tab **Riwayat** dengan filter kategori & periode tersebut aktif.
- **Modal Pengaturan (`SettingsModal.tsx`):**
  - **Kelola Dompet:** Tambah/edit nama, saldo awal, ikon, warna; arsipkan (dengan dialog peringatan sisa saldo bila saldo ≠ 0, blokir bila tinggal 1 dompet aktif); bagian "Diarsipkan" dengan tombol **Aktifkan Kembali**.
  - **Kelola Kategori:** Tab Pengeluaran/Pemasukan; tambah/edit/arsip/aktifkan kembali.
  - **Tanggal Mulai Siklus:** Pemilih angka `1`–`28`.
  - **Tema & Pengalaman:** Pilih `Dark RPG` / `Retro Cream`, toggle `Gamifikasi Ringan`, `Suara 8-Bit`, dan `Getar Haptic`.
  - **Data & Backup:**
    - `Export Backup (JSON)` → buat file JSON `schemaVersion: 1` → bagikan/simpan via Android share sheet.
    - `Restore Backup (JSON)` → pilih file → validasi & tampilkan pratinjau jumlah dompet/transaksi → konfirmasi → restore atomik.
    - `Export CSV` → buat file CSV UTF-8 rapi → bagikan/simpan.
- **Checkpoint Verifikasi:** Uji coba siklus penuh: atur tanggal gajian → verifikasi Ringkasan & Streak → Export JSON → ubah/hapus transaksi → Restore JSON (data kembali 100%) → Export CSV & cek keterbacaan kolom.

### Fase 7 — Verifikasi Kualitas, Audit Offline, & Kesiapan Open Source
- Jalankan seluruh test suite (`npm test`), typecheck (`npx tsc --noEmit`), dan lint.
- Uji manual menyeluruh di HP Android (termasuk **Mode Pesawat / 100% offline**, tombol Back sistem, font scale besar Android, tema Dark RPG & Retro Cream, serta ukuran area sentuh numpad).
- Review kualitas kode & keamanan lokal (nol telemetri, nol izin berlebihan, validasi input aman).
- Siapkan dokumentasi repositori *open source*: `README.md` (fitur, screenshot, cara jalan & build lokal), `LICENSE` (MIT — dapat disesuaikan saat rilis), dan `CONTRIBUTING.md`.

---

## 4. Urutan Kerja yang Disarankan

Untuk menjaga ritme rapi dan mudah dicek di setiap langkah:
1. Mulai dari **Fase 1 + Fase 2** (proyek Expo hidup + seluruh otak akuntansi/siklus/streak/backup teruji 100% dengan unit test).
2. Lanjut **Fase 3 + Fase 4** (SQLite lokal + seluruh komponen Pixel RPG & navigasi swipe).
3. Lanjut **Fase 5 + Fase 6** (seluruh 3 layar utama + Pengaturan & Backup/CSV).
4. Tutup dengan **Fase 7** (audit kualitas, tes offline di Android kamu, dan dokumentasi open source).
