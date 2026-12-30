# Desain Aplikasi: Pixel Pocket Finance (MoneyApp v1)

**Tanggal:** 2026-12-30  
**Status:** Disetujui (Approved — 2026-12-30)  
**Target Platform:** Android (utama), kompatibel iOS di masa depan  
**Rencana Distribusi:** Penggunaan personal terlebih dahulu, disiapkan bersih untuk rilis *open source* saat sudah matang.

---

## 1. Latar Belakang & Tujuan (Intent & Why)

Aplikasi pencatatan keuangan personal di pasaran saat ini sering gagal dipakai secara konsisten karena lima masalah utama:
1. **Penuh iklan dan paywall agresif** pada fitur dasar (jumlah dompet dibatasi, ekspor CSV dikunci, pop-up mengganggu).
2. **Terlalu banyak menu saat baru dibuka**—pengguna disambut grafik, promo, dan tab ramai padahal tujuannya cuma mencatat satu transaksi cepat.
3. **Friksi input manual ("berhenti di minggu ke-2")**—terlalu banyak klik membuat pengeluaran harian kecil (kopi, parkir, QRIS) sering terlewat hingga saldo tidak lagi sinkron.
4. **Transaksi dunia nyata merusak laporan**—pindah saldo antar rekening sendiri (misal Bank → E-Wallet) dan biaya admin sering terhitung ganda atau mengacaukan total pengeluaran.
5. **Dilema privasi vs. takut kehilangan data**—aplikasi cloud memicu kekhawatiran privasi, sementara aplikasi offline murni sering tidak menyediakan backup/restore yang aman dan mudah.

**Tujuan aplikasi ini:** menghadirkan pencatat keuangan personal yang **bebas iklan**, **100% offline-first**, **langsung siap mengetik nominal dari detik pertama aplikasi dibuka**, akurat untuk banyak dompet, dan menyenangkan dipakai setiap hari lewat estetika **Pixel RPG / 8-Bit Pocket**.

---

## 2. Goals, Non-Goals, dan Anti-Goals

### Goals (Target v1)
- **Zero-Tap Entry:** Membuka aplikasi langsung masuk ke layar Numpad siap ketik (tanpa login, tanpa onboarding panjang, tanpa dashboard ramai).
- **Multi-Dompet Akurat:** Mendukung banyak sumber uang (Tunai, Bank, E-Wallet, kustom) dengan transaksi **Pindah Saldo** + opsional **Biaya Admin** yang dihitung secara matematis bersih.
- **Pencatat Murni yang Jelas:** Saldo per dompet (dengan mode privasi 1-tap), riwayat transaksi harian yang bisa dicari/difilter/diedit, serta ringkasan bulanan berbasis **siklus tanggal gajian** yang bisa diatur.
- **Karakter Pixel RPG + Gamifikasi Ringan Opsional:** Visual 8-bit yang tajam, nyaman dibaca, ikon pixel vektor lokal, efek suara *blip* halus opsional, plus *daily logging streak* & bar kesehatan kas bergaya HP/Gold di layar Ringkasan (bisa dimatikan di Pengaturan).
- **Kepemilikan Data Penuh (100% Offline):** Backup/Restore penuh berbasis file JSON tervalidasi dan ekspor CSV untuk Excel/Google Sheets tanpa server atau akun.
- **Siap Open Source:** Struktur kode modular, dependensi berlisensi permisif (MIT/Apache-2.0/BSD), nol telemetri/tracker, dan schema database siap diperluas untuk modul *opt-in* di versi berikutnya.

### Non-Goals (Di Luar Ruang Lingkup v1)
- Sinkronisasi cloud, autentikasi akun, atau server backend.
- Integrasi otomatis bank, pembacaan notifikasi SMS/email, atau OCR struk.
- Fitur *budgeting* per kategori/amplop, tagihan rutin/langganan otomatis, catatan utang-piutang/*split bill*, atau target tabungan *(arsitektur disiapkan agar fitur-fitur ini dapat hadir sebagai modul opt-in di v2+)*.
- Konversi multi-mata uang otomatis (v1 berfokus pada IDR/Rupiah tanpa kurs).
- Widget home screen Android dan build Desktop/Web.

### Anti-Goals (Kondisi Gagal Meski Secara Teknis Berjalan)
- Muncul iklan, paywall, analitik pelacak, atau permintaan izin internet untuk fungsi inti.
- Layar awal dipenuhi grafik, kartu promo, atau menu tambahan yang menghalangi input nominal.
- Transfer antar dompet sendiri ikut menaikkan angka total pengeluaran atau total pemasukan.
- Font piksel membuat teks catatan panjang atau riwayat transaksi sulit dibaca di layar HP.
- Ketergantungan jaringan untuk memuat font, ikon, atau aset suara saat offline.
- Restore backup gagal separuh jalan dan meninggalkan database dalam keadaan korup/kosong.

---

## 3. Batasan Teknis (Constraints)

- **100% Offline Runtime:** Seluruh font (`Silkscreen`, `VT323`, `Plus Jakarta Sans`), ikon SVG pixel, dan aset audio 8-bit dibundel langsung di dalam aplikasi (tidak pernah mengambil dari CDN).
- **Presisi Keuangan Tanpa Floating-Point:** Seluruh nominal uang (nominal transaksi, saldo awal dompet, biaya admin) disimpan sebagai **integer** dalam satuan Rupiah penuh (contoh: `25000`, bukan `25000.00` float) untuk mencegah galat pembulatan.
- **Single Source of Truth Saldo:** Saldo setiap dompet selalu konsisten terhadap `initial_balance` + agregasi transaksi terkait (tidak disimpan sebagai angka terpisah yang rawan tidak sinkron saat edit/hapus transaksi).
- **Higienitas Lisensi Open Source:** Hanya memakai library berlisensi kompatibel (MIT/Apache-2.0/BSD). Referensi dari proyek GPL-3.0 (seperti `buckwheat`) hanya dipelajari secara konsep UX—tidak menyalin kode sumber.
- **Target Sentuh Android:** Minimal ukuran area sentuh `48x48 dp` untuk tombol numpad dan kontrol utama, menghormati *safe-area/edge-to-edge* dan tombol Back sistem Android.

---

## 4. Pendekatan Teknis yang Dipertimbangkan & Pilihan Akhir

| Pendekatan | Ringkasan | Trade-off | Keputusan |
| :--- | :--- | :--- | :--- |
| **A. React Native + Expo (TypeScript + `expo-sqlite`)** | Aplikasi native berbasis TypeScript dengan New Architecture + Hermes, database SQLite lokal, dan UI Pixel RPG kustom. | Ukuran APK lebih besar (~15–25 MB) dan cold start (~350–500 ms) dibanding Kotlin native; build APK lokal penuh nantinya butuh Android SDK. | **DIPILIH** — Bisa langsung dikembangkan di lingkungan PC saat ini (Node.js/npm sudah tersedia), ekosistem kontributor open-source TypeScript terbesar, UI pixel kustom fleksibel, dan siap iOS di masa depan. |
| **B. Flutter (Dart + Drift SQLite)** | Cross-platform dengan rendering Impeller 60/120 FPS. | Butuh install Flutter SDK + Android SDK dulu; RAM idle & APK relatif besar; komunitas Dart lebih kecil dari TypeScript. | Tidak dipilih |
| **C. Kotlin + Jetpack Compose + Room SQLite** | Android native murni; cold start tercepat (~200–300 ms), RAM paling irit (~30–50 MB), APK terkecil (~4–8 MB), paling ramah F-Droid. | Khusus Android saja dan butuh setup Android Studio/SDK penuh sebelum mulai. | Tidak dipilih |
| **Web / PWA Murni** | Aplikasi web offline di browser. | Penyimpanan browser Android dapat dibersihkan otomatis oleh OS/user saat hapus cache—terlalu berisiko untuk catatan keuangan offline. | Dieliminasi |

---

## 5. Repo Referensi & Library Open-Source Terpilih

1. **`halfmage/pixelarticons` (MIT License — Free Tier, 1000+ ikon grid 24×24)**  
   Digunakan sebagai sumber path SVG murni yang dirender lewat `react-native-svg` untuk ikon kategori, dompet, navigasi, dan pengaturan. Lebih ringan, bersih, dan terawat dibanding library UI pixel pihak ketiga yang masih kecil.
2. **`danilkinkin/buckwheat` (Referensi Konsep UX saja — GPL-3.0, jangan salin kode)**  
   Menjadi acuan ergonomi *Zero-Tap Numpad* (buka aplikasi langsung mengetik nominal tanpa layar penghalang).
3. **`AlexCream/darkyEconomic` & `betomoedano/Budget-Buddy-App` (Referensi Pola Arsitektur)**  
   Acuan praktis struktur CRUD lokal-first menggunakan Expo + `expo-sqlite`.
4. **Fondasi Library Inti (Expo / TypeScript):**
   - `expo-sqlite` (mode WAL `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON`, `openDatabaseSync`) + `drizzle-orm` (atau SQL terstruktur bermigrasi deterministik).
   - `react-native-svg` untuk ikon pixel art 24×24 yang tajam di semua kepadatan layar.
   - `react-native-pager-view` untuk gestur geser kiri/kanan mulus antar 3 layar utama.
   - `expo-haptics` untuk umpan balik sentuh halus di numpad & saat menyimpan.
   - `expo-file-system`, `expo-sharing`, dan `expo-document-picker` untuk Export/Import JSON & Export CSV 100% offline.
   - Aset font lokal (`Silkscreen`, `VT323`, `Plus Jakarta Sans`) + file suara WAV 8-bit *blip* mungil terbundel lokal.

---

## 6. Desain Produk & Perilaku Layar

### 6.1 Navigasi & Struktur Utama
- **Navigasi Atas (Top Navigation):** 3 tujuan sejajar (`Catat | Riwayat | Ringkasan`) dengan tombol ikon pengaturan (`⚙`) di pojok kanan atas.
- **Gestur Geser (Swipe):** Pengguna dapat berpindah antar ketiga layar dengan menggeser kiri/kanan (`PagerView`) maupun mengetuk judul tab di atas.
- **Tanpa Bottom Bar:** Area bawah layar 100% menjadi milik Numpad dan tombol Simpan agar bebas salah pencet saat mengetik cepat satu tangan.
- **Layar Pembuka Default:** Selalu membuka layar **Catat** pada *cold start*.

### 6.2 Pengalaman Pertama Kali (First-Run)
*(Keputusan desain yang diusulkan)*
- Tidak ada layar login atau wizard panjang. Saat aplikasi dibuka pertama kali, database otomatis mengisi data awal (seed):
  - **Dompet default:** `Tunai` (saldo awal Rp 0), `Bank` (Rp 0), `E-Wallet` (Rp 0).
  - **Kategori Pengeluaran default:** `Makan`, `Transport`, `Belanja`, `Jajan`, `Tagihan`, `Lainnya`.
  - **Kategori Pemasukan default:** `Gaji`, `Bonus`, `Lainnya`.
- Aplikasi langsung membuka layar **Catat**. Sebuah banner tipis yang bisa ditutup di layar **Riwayat** mengingatkan pengguna bahwa saldo awal tiap dompet bisa diatur kapan saja lewat `⚙ → Kelola Dompet`.

### 6.3 Layar 1: Catat (Zero-Tap Home)
- **Segmented Mode Switch:** `Keluar` (merah) | `Masuk` (hijau) | `Pindah` (biru).
- **Pemilih Dompet:**
  - Mode `Keluar`/`Masuk`: menampilkan 1 pill dompet aktif + saldo saat ini (otomatis memilih dompet terakhir yang dipakai; tap untuk mengganti lewat bottom sheet ringkas).
  - Mode `Pindah`: menampilkan pemilih `Dari Dompet → Ke Dompet`.
- **Panel Nominal (Layar Pixel Inset):** Menampilkan nominal berformat pemisah ribuan Indonesia (`Rp 25.000`), batas input 12 digit (`999.999.999.999`) untuk mencegah overflow integer.
- **Strip Kategori Cepat:** Baris chip kategori horizontal yang dapat digulir (hanya muncul pada mode `Keluar` dan `Masuk`, terfilter sesuai tipe, otomatis memilih kategori terakhir dipakai pada tipe tersebut).
- **Akses `+ Detail` (Bottom Sheet Ringan):**
  - **Catatan:** Input teks bebas (opsional, font mudah dibaca).
  - **Tanggal & Jam:** Default waktu lokal saat ini; dapat diubah ke tanggal mundur (*backdate*).
  - **Biaya Admin:** Khusus muncul di mode `Pindah` (opsional, default `0`).
  - Bila sudah diisi sebelum simpan, pratinjau singkat tampil satu baris di bawah nominal (misal: `Kopi susu · Hari ini · Ubah`).
- **Pixel Numpad 3×4:** Angka `1–9`, tombol cepat `000` (untuk nominal Rupiah), `0`, dan `⌫` (tekan tahan untuk menghapus semua nominal).
- **Tombol Simpan Utama:**
  - Label & warna mengikuti mode aktif (`SIMPAN KELUAR`, `SIMPAN MASUK`, `SIMPAN PINDAH`).
  - Nonaktif jika nominal `0`, atau pada mode `Pindah` jika dompet asal dan tujuan sama.
  - Saat ditekan: menyimpan transaksi secara atomik ke SQLite, memicu haptic singkat + suara *blip* 8-bit (jika aktif), mereset nominal & catatan kembali siap ketik, serta menampilkan toast non-blocking selama ~4 detik (`Tersimpan! -Rp 25.000 · Urungkan`) untuk membatalkan cepat bila salah ketik.

### 6.4 Aturan Akuntansi Pindah Saldo (Transfer) & Biaya Admin
Untuk transaksi bertipe `transfer` dari Dompet A ke Dompet B sebesar `amount` dengan `admin_fee` (opsional, default `0`):
- Perubahan saldo Dompet A = `-(amount + admin_fee)`
- Perubahan saldo Dompet B = `+amount`
- Di **Ringkasan Bulanan**:
  - Nilai pokok `amount` **TIDAK** masuk ke Total Pengeluaran maupun Total Pemasukan.
  - Nilai `admin_fee` (jika `> 0`) **DIHITUNG** sebagai bagian dari Total Pengeluaran (muncul sebagai pos sistem `Biaya Admin` di rincian kategori pengeluaran), sehingga selisih arus kas (`Pemasukan - Pengeluaran`) selalu cocok persis dengan perubahan total kekayaan bersih.

### 6.5 Layar 2: Riwayat & Dompet
- **Header Saldo:** Total saldo seluruh dompet aktif + tombol **👁 Mode Privasi** (tersimpan di pengaturan; menyamarkan seluruh angka saldo di layar Catat dan Riwayat menjadi `Rp ••••••`).
- **Strip Kartu Dompet:** Menampilkan saldo tiap dompet aktif + kartu pintasan `+ Dompet`. Mengetuk salah satu dompet memfilter daftar transaksi di bawahnya (ketuk lagi untuk melihat semua).
- **Pencarian & Filter:** Kolom cari (mencocokkan teks catatan, nama kategori, dan nama dompet) + chip filter tipe (`Semua`, `Keluar`, `Masuk`, `Pindah`).
- **Daftar Transaksi Harian:** Dikelompokkan per tanggal (`Hari Ini`, `Kemarin`, `Sen, 28 Des`) lengkap dengan total arus kas harian (tidak memasukkan pokok transfer).
- **Edit & Hapus:** Mengetuk transaksi membuka sheet detail untuk mengubah seluruh field atau menghapus transaksi (dengan dialog konfirmasi hapus).

### 6.6 Layar 3: Ringkasan Bulanan & Gamifikasi Ringan
- **Pemilih Siklus Bulanan:** Navigasi periode `‹ 25 Nov – 24 Des ›` berdasarkan `cycle_start_day` (tanggal 1–28, default 1). Jika bulan lebih pendek (misal Februari), aturan clamping memastikan rentang periode tetap utuh tanpa hari terlewat atau ganda.
- **Ringkasan Arus Kas:** Menampilkan **Pemasukan**, **Pengeluaran** (termasuk biaya admin transfer), dan **Selisih Bersih** (`Pemasukan - Pengeluaran`).
- **Panel Gamifikasi Ringan Pixel RPG** *(bisa dimatikan via Pengaturan, default ON)*:
  - **Daily Logging Streak:** Menghitung jumlah hari kalender berturut-turut dengan minimal 1 transaksi tercatat berdasarkan **`occurred_at`** (tanggal transaksi hingga hari ini; transaksi bertanggal masa depan tidak dihitung dalam streak). *(Keputusan yang diusulkan: berbasis `occurred_at` agar pengguna yang lupa mencatat kemarin lalu melakukan backdate hari ini tetap terjaga streak-nya tanpa rasa bersalah; `created_at` tetap disimpan utuh pada backup JSON.)* Menampilkan *Streak Aktif* dan *Rekor Terbaik* dengan gaya suportif.
  - **Bar HP / Gold Siklus:** Bar segmen bergaya pixel RPG yang memvisualisasikan rasio sisa pemasukan bulan berjalan (`max(0, Pemasukan - Pengeluaran) / Pemasukan`). Warna bar: Hijau (`≥ 50%`), Emas/Kuning (`20%–49%`), Merah (`< 20%`). Jika Pemasukan siklus = `0`, menampilkan status netral (tanpa error pembagian nol).
- **Rincian Per Kategori:** Daftar kategori pengeluaran (dengan toggle untuk melihat kategori pemasukan) terurut dari terbesar, dilengkapi bar horizontal pixel, total Rupiah, dan persentase. Mengetuk sebuah kategori membuka/memfilter layar Riwayat ke kategori dan periode tersebut.

### 6.7 Layar Pengaturan (`⚙`)
- **Kelola Dompet:** Tambah dompet baru, ubah nama/ikon/warna/saldo awal, arsipkan dompet, dan **aktifkan kembali (unarchive)** dari bagian "Diarsipkan". *(Keputusan yang diusulkan untuk dompet diarsipkan: minimal 1 dompet harus tetap aktif; jika dompet yang akan diarsipkan masih memiliki saldo ≠ 0, tampilkan dialog peringatan nominal sisa dengan saran pindah saldo dulu namun tetap izinkan arsip. Dompet terarsip disembunyikan dari layar Catat dan tidak masuk ke Total Saldo Aktif di Header Riwayat, tetapi seluruh transaksi historisnya tetap tampil di Riwayat dan tetap dihitung di Ringkasan Bulanan agar laporan masa lalu tidak berubah.)*
- **Kelola Kategori:** Terpisah untuk Pengeluaran & Pemasukan; tambah, ubah nama/ikon, arsipkan, dan **aktifkan kembali (unarchive)** dari bagian "Diarsipkan" (riwayat lama tetap menampilkan nama kategori yang diarsipkan; transaksi lama tetap bisa diedit tanpa memaksa ganti kategori bila kategori aslinya tidak diubah).
- **Tanggal Mulai Siklus:** Pilih angka `1`–`28` (default `1`).
- **Tema & Pengalaman:**
  - Tema Pixel: **Dark RPG (Indigo & Emas — Default)** atau **Retro Cream (Light Pixel)**.
  - Toggle **Gamifikasi Ringan** (Streak & Bar HP/Gold): ON/OFF.
  - Toggle **Suara 8-Bit (Blip)**: ON/OFF.
  - Toggle **Getar Haptic Numpad**: ON/OFF.
- **Data & Backup (100% Offline):**
  - **Export Backup (JSON):** Membuat file JSON berversi (`schemaVersion: 1`) berisi seluruh dompet (aktif & arsip), kategori (aktif & arsip), transaksi lengkap beserta `occurred_at`, `created_at`, `updated_at`, dan preferensi, lalu membagikannya via dialog simpan/share Android.
  - **Restore Backup (JSON):** Memilih file JSON lokal → validasi struktur & tipe data → menampilkan ringkasan isi (`X dompet, Y transaksi; data saat ini akan diganti`) → konfirmasi eksplisit → menulis ulang seluruh tabel dalam **satu transaksi SQLite atomik** (rollback total jika gagal).
  - **Export CSV:** Menghasilkan file CSV UTF-8 dengan kolom jelas (`Tanggal, Waktu, Tipe, Dompet, Dompet Tujuan, Kategori, Nominal, Biaya Admin, Catatan`) siap dibuka di Excel/Google Sheets.

---

## 7. Sistem Visual (Pixel RPG / 8-Bit Pocket)

- **Palet Dark RPG (Default):**
  - Latar dasar `#141020`, Permukaan kartu `#221C35`, Panel inset layar `#151024`
  - Border default `#4A3E6B`, Border aksen `#F8F3D4`
  - Emas utama `#FFD166`, Keluar `#E6485A`, Masuk `#4CC97A`, Pindah `#63B3ED`
  - Teks utama `#F8F3D4`, Teks sekunder `#9C8EBA`
- **Palet Retro Cream (Opsional Terang):**
  - Latar dasar `#EFE6C8`, Permukaan `#FAF4DF`, Panel inset `#E4D8B4`
  - Border `#2B2438`, Teks utama `#1E182B`, Emas `#B87914`, Keluar `#C83E4D`, Masuk `#2A8C55`, Pindah `#2E6DA4`
- **Tipografi:**
  - `Silkscreen`: Tab navigasi, label pendek, tombol utama, lencana streak.
  - `VT323`: Nominal besar di layar Catat & angka utama (dengan *tabular numerals*).
  - `Plus Jakarta Sans`: Teks catatan transaksi, kolom pencarian, daftar riwayat detail, dan deskripsi pengaturan (menjaga keterbacaan jangka panjang).
- **Geometri Pixel:** Sudut tajam `0px`, border solid `2px`, bayangan offset keras (`2px–3px`, tanpa blur lembut), dan ikon 24×24 dari `pixelarticons` (MIT).

---

## 8. Model Data Konseptual (SQLite Lokal)

Empat tabel inti (disimpan di SQLite dengan `PRAGMA foreign_keys = ON`):
1. **`wallets`**: `id`, `name`, `initial_balance` (integer), `icon_key`, `color_hex`, `is_archived` (0/1), `sort_order`, `created_at`.
2. **`categories`**: `id`, `name`, `type` (`'expense' | 'income'`), `icon_key`, `color_hex`, `is_archived` (0/1), `sort_order`, `created_at`.
3. **`transactions`**: `id`, `type` (`'expense' | 'income' | 'transfer'`), `amount` (integer > 0), `admin_fee` (integer >= 0, hanya untuk `transfer`), `wallet_id` (FK → `wallets.id`), `to_wallet_id` (nullable FK → `wallets.id`, wajib jika `transfer`), `category_id` (nullable FK → `categories.id`, wajib jika `expense`/`income`), `note` (text nullable), `occurred_at` (epoch ms / ISO-8601 lokal), `created_at`, `updated_at`.
4. **`app_settings`**: key-value lokal untuk `theme_mode` (`dark_rpg | retro_cream`), `cycle_start_day` (1–28), `hide_balances` (0/1), `gamification_enabled` (0/1), `sfx_enabled` (0/1), `haptics_enabled` (0/1), `last_wallet_id`, `last_expense_category_id`, `last_income_category_id`.

---

## 9. Hal yang Diserahkan ke Builder (Left to the Builder)

- Pemilihan versi stabil Expo SDK, versi kompatibel library audio (`expo-audio` atau `expo-av`), serta konfigurasi navigasi internal untuk modal Pengaturan & bottom sheet.
- Pilihan mekanisme migrasi SQLite (`drizzle-kit` bundled migrations atau migrasi SQL berversi manual) selama deterministik, 100% offline, dan tercakup pengujian.
- Manajemen state UI internal (React Context + custom hooks, Zustand, atau `useLiveQuery`) selama bebas *zombie query* di layar latar belakang.
- Pemetaan spesifik nama ikon dari paket gratis MIT `halfmage/pixelarticons` untuk setiap dompet dan kategori bawaan.
- Struktur folder proyek, setup linter/formatter, dan framework pengujian unit/integrasi (Jest + React Native Testing Library) untuk logika akuntansi saldo, perhitungan siklus tanggal gajian, streak, serta validasi Backup/Restore JSON & CSV.
