# Panduan Kontribusi — Pixel Pocket

Terima kasih sudah tertarik ikut mengembangkan **Pixel Pocket**!

## Prinsip Utama Proyek

Setiap perubahan dan pull request wajib menjaga nilai inti berikut:

1. **100% Offline-First:** Jangan menambahkan dependensi jaringan, CDN font/ikon, analitik, atau layanan cloud wajib pada alur inti aplikasi.
2. **Bebas Iklan & Bebas Clutter:** Layar awal **Catat** harus tetap langsung siap ketik nominal tanpa banner, pop-up, atau menu tambahan.
3. **Presisi Keuangan Integer:** Seluruh nominal uang disimpan dan dihitung sebagai bilangan bulat (*integer*)—jangan gunakan angka desimal *floating-point* untuk saldo atau transaksi.
4. **Higienitas Lisensi:** Hanya gunakan library pihak ketiga dengan lisensi permisif yang kompatibel dengan MIT (MIT / Apache-2.0 / BSD).

## Alur Pengembangan

1. Pisahkan logika bisnis murni (tanpa import React Native/Expo) ke `src/domain/` dan lengkapi dengan unit test di `__tests__/domain/`.
2. Perubahan skema database wajib memakai migrasi berversi baru di `src/db/migrations.ts` (naikkan `PRAGMA user_version`) dan diuji di `__tests__/db/repository.test.ts`.
3. Sebelum mengirim Pull Request, pastikan kedua perintah ini lulus tanpa error:

```bash
npm run typecheck
npm test
```
