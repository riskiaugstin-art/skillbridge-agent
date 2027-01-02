# SUMUHUN

Aplikasi belajar berbasis dokumen untuk siswa yang ingin mengubah hasil latihan menjadi jadwal perbaikan. [Situs](https://sumuhun.my.id) · [Masuk sebagai tamu](https://sumuhun.my.id/demo)

## Fitur utama

- Unggah modul, tinjau teks dan hasil OCR, setujui bahan latihan dan telusuri kutipan per halaman.
- Latihan, pembahasan, XP, riwayat kesalahan dan rencana mingguan.
- Asisten memeriksa latihan dan jadwal, memanggil Qwen lokal untuk memilih parameter sesi, lalu menunggu persetujuan sebelum menulis jadwal.
- Rak Gratis dengan kontrol privasi, koleksi, ulasan, chat dan duel.

## Teknologi dan prasyarat

Next.js 16, React 19, TypeScript 5, Prisma 7, PostgreSQL, Supabase Storage, Tesseract.js, llama.cpp dan Qwen2.5-0.5B-Instruct. Versi terkunci ada di package-lock.json. Gunakan Node.js 24, npm, PostgreSQL 16 kosong untuk pengembangan, serta bucket Supabase privat untuk unggahan. Docker Compose opsional untuk model lokal dan hosting. Gunakan satu proses web untuk SSE, kuota sementara dan pembatasan unggahan tamu.

## Konfigurasi

Salin hosting.env.example menjadi .env privat. Jangan memasukkan data produksi ke lingkungan uji.

| Variabel | Pemakaian |
|---|---|
| DATABASE_URL | PostgreSQL milik lingkungan tersebut |
| SESSION_SECRET | Rahasia acak unik, setidaknya 32 byte |
| SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | Penyimpanan privat, hanya di server |
| APP_ORIGIN, FORCE_HTTPS, ALLOW_HTTP_SESSION, TRUST_PROXY | Origin dan sesi, percayai hanya proxy yang dikendalikan |
| EMAIL_FROM, BREVO_API_KEY | Pengirim terverifikasi dan kunci pengiriman OTP |
| GOOGLE_CLIENT_ID | Klien Google untuk origin aplikasi |
| SUMUHUN_LOCAL_DOCKER | true untuk layanan mentor-local pada jaringan Docker |
| DOCUMENT_WORKER_SINCE | Batas awal pekerjaan yang diproses worker |
| GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY | Integrasi daring opsional, periksa kuota dan izin pengiriman data |

## Menjalankan

Untuk pengembangan lokal langsung, gunakan APP_ORIGIN=http://localhost:3823, FORCE_HTTPS=false, ALLOW_HTTP_SESSION=true, TRUST_PROXY=false dan SUMUHUN_LOCAL_DOCKER=false. Jalankan dari akar repositori setelah konfigurasi siap.

```sh
npm ci
npx prisma migrate deploy
npm run dev -- -p 3823
```

Jalankan `npm run worker` pada terminal kedua untuk mengolah berkas. Jalankan `npm run build` untuk memeriksa build produksi. Untuk hosting, atur origin HTTPS, nonaktifkan sesi HTTP, buat model tersedia di models/qwen.gguf, atur SUMUHUN_LOCAL_DOCKER=true dan jalankan layanan berikut dengan .env privat serta database yang sudah dimigrasikan.

```sh
docker compose --profile local-ai up -d --build web worker mentor-local
```

Model [Qwen2.5-0.5B-Instruct-GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) varian Q4_K_M disediakan terpisah. Untuk server llama.cpp lokal tanpa Docker, jalankan di loopback port 8091 dengan kunci yang sama seperti models/access.key. Jika model tidak merespons, antarmuka menandai penggunaan aturan cadangan.

## Contoh penggunaan dan akses demo

Buka [dasbor tamu](https://sumuhun.my.id/demo) atau pilih Coba tanpa login. Buka Materi → Selesai untuk membaca contoh, Belajar untuk latihan dan duel bot, atau Plan → Asisten untuk mengajukan sesi. Tinjau lalu tolak atau setujui. Progres tamu sementara selama dua jam dan tidak berpindah ke akun terdaftar. Jika akun sudah aktif, dasbor akun itu dipertahankan.

## Pengujian

```sh
node --conditions=react-server --import tsx --test tests/*.test.cjs
node --import tsx scripts/test-lesson-cleaning.ts
npx tsc --noEmit
```

Tes integrasi memerlukan Docker Linux dan image web yang telah dibangun. Jalankan `IMAGE=sumuhun:local bash scripts/test-mentor.sh` pada host uji. Untuk menguji model aktif, berikan QWEN_NETWORK berisi nama jaringan internal model. Pengujian memakai PostgreSQL sementara dan simulasi pengiriman email. Lihat [arsitektur dan batasan](docs/ARSITEKTUR.md).

## Lisensi dan kredit

Kode dan identitas SUMUHUN milik tim pembuat. Tidak ada lisensi penggunaan ulang kode tim yang diberikan melalui dokumen ini. Dependensi pihak ketiga tunduk pada lisensinya masing-masing. Lihat [daftar komponen](docs/KOMPONEN.md), pemberitahuan font di public dan kartu model Qwen. Bantuan ChatGPT/Codex mencakup implementasi, perbaikan, pengujian dan penyusunan dokumentasi. Tim perlu meninjau hasil dan mendeklarasikan kontribusi dalam dokumen lomba.

## Materi SMK dan arena
Di Materi → Mapel SMK, pilih topik, pelajari contoh, lalu selesaikan dua soal beserta pembahasannya. Progres topik tersimpan per pengguna di browser perangkat ini. Materi rintisan belum dipetakan ke kelas tertentu. Tambahkan objek bertipe LessonSMK ke src/lib/study/smk.ts menggunakan ID baru yang stabil. Ubah ID saat revisi membutuhkan pengulangan topik. Jalankan tests/smk.test.cjs untuk memeriksa struktur.

Di Belajar → Battle soal pilih Tinju, Roket atau Tarik tambang. Bot dan pemain manusia memiliki arena yang sama dengan jumlah soal berbeda. Pemain boleh memilih visual berbeda. Skor duel teman dan publik tersimpan di server per ronde. Peserta bisa mengerjakan pada waktu berbeda selama pertandingan masih aktif.
