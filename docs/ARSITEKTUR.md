# Dari latihan ke jadwal

```mermaid
flowchart TD
  A[Browser] --> B[Caddy HTTPS]
  B --> C[Next.js]
  C --> D[(PostgreSQL)]
  C --> E[Storage privat]
  E --> F[Worker ekstraksi dan OCR]
  F --> D
  C --> G[Asisten]
  G --> H[Qwen lokal]
  H --> I[Validasi parameter]
  I --> J[Usulan menunggu keputusan]
  J --> K{Keputusan pengguna}
  K -->|Setuju| L[Transaksi dan pemeriksaan versi]
  K -->|Tolak| M[Catat pembatalan]
  L --> D
```

## Akun belajar

1. Server membatasi kueri pada akun aktif. Hingga lima percobaan selesai diurutkan dari yang terbaru. Jawaban salah menambah bobot topik, jawaban benar menguranginya, dan bobot berkurang untuk percobaan lama.
2. Target jam eksplisit diproses oleh aturan. Untuk permintaan latihan, server membaca topik dan slot kosong. Topik yang disebut atau kesalahan terbanyak membatasi pilihan. Model hanya dapat mengusulkan indeks topik, strategi dan durasi. Hasil di luar batas diganti aturan cadangan yang diberi label.
3. POST /api/agent/run mencatat alat, usulan dan penggunaan kuota. Jadwal masih tetap. POST /api/agent/approvals/{id}/decision memeriksa pemilik, status dan masa berlaku. Transaksi hanya mengizinkan satu keputusan. Perubahan target memeriksa nilai sebelumnya, sesi baru memeriksa versi jadwal dan materi.
4. Sesi latihan baru menggunakan pukul 19.00 WIB pada hari kosong pertama dalam minggu berjalan. Jika penuh, gunakan penjadwalan manual. Pengguna bisa menolak atau mengubah tujuan lalu meminta usulan baru.

## Ruang juri dan batasan

/juri mengarah ke /demo. Caddy tidak meneruskan API juri lama. POST /api/campus?guest=1 menyiapkan pengguna sementara privat, contoh latihan, modul dan roadmap. Cookie sesi berlaku dua jam. Hanya rute belajar dan profil yang menerima sesi ini. Komunitas menggunakan bot di sisi klien. Mode tamu tidak mempunyai akses ke komunitas dan rak publik. Jika sudah ada sesi aktif, aplikasi mempertahankannya. Jalankan scripts/prune-guests.cjs secara berkala dengan konfigurasi aplikasi. Mode bawaan hanya menghitung kandidat. Opsi --apply membersihkan sesi tamu berusia lebih dari 130 menit yang tidak memiliki pekerjaan aktif.

Qwen memilih kutipan sumber. Pemeriksaan kandidat dan bukti mengurangi fragmen administratif, tetapi akurasi scan, rumus, grafik dan simpulan tetap perlu diperiksa. Penentuan jawaban dan perubahan data berjalan di server. Data produksi, akun pribadi dan kredensial tidak diperlukan dalam demo.

## Duel per ronde
playRound menerima ID duel, nomor soal berbasis nol dan indeks pilihan. Transaksi mengunci baris StudyDuel sebelum memeriksa giliran masing-masing peserta dan mencatat jawaban ke JSON pertanyaan. API hanya membagikan jumlah terjawab dan benar, teks soal, serta pilihan. Notifikasi duel memicu pemuatan ulang progres. Polling berkala menjadi cadangan. submitDuel tetap melayani klien lama untuk sisi yang belum mengirim jawaban per ronde. Tidak ada migrasi kolom baru.
