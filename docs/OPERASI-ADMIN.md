# SUMUHUN · Admin dan pemulihan dokumen

## Hak akses

Masuk dengan akun terverifikasi yang memiliki peran ADMIN. Di produksi ID akun harus sama dengan ADMIN_USER_ID. Buka /dashboard/admin dan masukkan kode enam angka dari aplikasi autentikator. Halaman siswa tetap bisa dipakai setelah login biasa. Gerbang kedua melindungi panel admin dan fungsi requireAdmin.

Operator menyiapkan ADMIN_TOTP_SECRET dari 20 byte acak yang dikodekan sebagai Base32 tanpa padding. Pasang hanya di proses web lewat konfigurasi runtime privat. Daftarkan ke perangkat pemilik lewat saluran terpisah. Gunakan TOTP standar 30 detik, SHA-1 dan enam angka. Jangan masukkan kunci atau gambar QR ke repositori, tiket atau tangkapan layar. Jika perangkat hilang, operator mengganti kunci, membuat ulang proses web dengan konfigurasi baru dan memasangkan ulang perangkat. Jangan menonaktifkan pemeriksaan identitas.

Setiap kode berlaku untuk satu langkah waktu dan hanya bisa diterima sekali. Lima percobaan per lima menit per admin. Akses panel berlaku 15 menit per sesi. Keluar membatalkan akses. Riwayat menampilkan 100 kejadian terakhir selama 30 hari dengan referensi akun yang disamarkan. Jumlah sesi mencakup tab atau perangkat yang memiliki sesi berbeda dan belum kedaluwarsa. Ini tidak menunjukkan jumlah orang yang sedang melihat halaman. Panel tidak melacak kunjungan profil.

## Uji terisolasi

Jalankan dari host Docker pengujian dengan image aplikasi dan postgres:17-bookworm tersedia. Gunakan Bash dan Python 3. Database sementara dan web dijalankan di jaringan internal tanpa port publik. Jangan memberikan kredensial produksi. Nama kontainer uji harus kosong sebelum mulai.

```bash
SUMUHUN_QA_IMAGE=sumuhun:local bash scripts/test-admin-isolated.sh
```

Simulasi membuat kode email sendiri, memeriksa status verifikasi dan penghapusan kode, menguji dua sesi admin, pengguna biasa, tamu, dan 400 pembacaan dokumen. Pengiriman email dan persetujuan Google perlu pengujian interaktif tersendiri.

## Backup Storage

Operator menjalankan scripts/storage-backup.py melalui systemd dengan umask 0077, direktori BACKUP_DIR khusus root, dan jalur RECOVERY_CERT serta RECOVERY_KEY. Python 3.10+, Docker dan OpenSSL diperlukan. Proses menggunakan koneksi aplikasi sumuhun-smk. Jadwalkan terpisah dari backup PostgreSQL. Aktifkan peringatan untuk kegagalan layanan dan periksa kapasitas disk. Audit kembali bila bucket lain ditambahkan.

Setiap snapshot memuat indeks terenkripsi bucket study-documents. Objek yang belum berubah dipakai ulang. Jangan menghapus objek hanya karena tanggalnya lama. Snapshot baru mungkin masih merujuknya. Jika daftar berubah saat penyalinan, tugas gagal tanpa menerbitkan indeks dan perlu dijalankan ulang. Retensi otomatis dan salinan luar host belum disediakan. Simpan kunci pemulihan terpisah dari arsip.

Untuk memeriksa snapshot, pasang variabel jalur kunci dan sertifikat dalam sesi operator. Jalankan pemeriksaan terhadap berkas indeks yang dipilih.

```bash
python3 scripts/check-storage-backup.py "$BACKUP_DIR/snapshot-YYYYMMDDTHHMMSSZ.cms"
```

Pemeriksaan mendekripsi seluruh isi di memori dan mencocokkan ukuran serta SHA-256 masing-masing objek. Tidak ada penulisan ke bucket aktif. Pemulihan ke bucket uji dan pencocokan dengan referensi database perlu dijadwalkan terpisah.

## Mengelola jadwal di dashboard

Masuk sebagai admin, buka Keamanan admin, lalu verifikasi kode autentikator. Bagian Backup otomatis memperlihatkan jadwal database pukul 10.15 WIB dan dokumen pukul 10.35 WIB. Waktu cadangan terakhir berasal dari berkas hasil di VPS. Status diperbarui sekitar satu menit sekali. Muat ulang halaman untuk mengambil status terbaru.

Pilih Nonaktifkan dan konfirmasikan hanya saat diperlukan. Tombol berlaku untuk satu jenis backup dan tidak menghentikan proses yang sudah berjalan. Pilih Aktifkan untuk kembali mengikuti jadwal berikutnya. Tidak ada pencadangan susulan langsung. Jeda berlangsung sampai diaktifkan lagi. Tidak ada berkas yang dihapus oleh tombol. Peringatan database yang lama tidak dicadangkan tetap berlaku meskipun dijeda.

Kebijakan tersimpan di SQLite bersama riwayat admin. Kedua timer systemd tetap aktif. Setiap layanan memeriksa scripts/backup-condition.sh lewat ExecCondition saat dimulai, termasuk saat dijalankan manual melalui systemctl. Jika pembacaan kebijakan gagal, proses dilanjutkan sebagai pengaman. scripts/backup-status.py menulis metadata ke direktori privat operator yang dipasang hanya baca di /backup-status pada web. Web tidak mendapatkan akses Docker atau direktori cadangan. Instalasi baru perlu memasang dua skrip, konfigurasi systemd dan mount tersebut seperti pada VPS.
