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

GET dan POST /api/juri memakai tiga skenario sintetis dan fungsi pemilihan yang sama. Penyimpanan sementara di memori terpisah dari data peserta. Demo hanya mengubah sesi simulasi. Beberapa permintaan serentak untuk tujuan yang sama dapat berbagi satu inferensi. Rencana demo dapat hilang setelah restart. Dukungan beberapa replika memerlukan penyimpanan sesi, pembatas laju dan pengiriman acara bersama.

Qwen memilih kutipan sumber. Pemeriksaan kandidat dan bukti mengurangi fragmen administratif, tetapi akurasi scan, rumus, grafik dan simpulan tetap perlu diperiksa. Penentuan jawaban dan perubahan data berjalan di server. Data produksi, akun pribadi dan kredensial tidak diperlukan dalam demo.
