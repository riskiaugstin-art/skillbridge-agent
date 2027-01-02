export type LessonSMK = {
 id:string; subject:string; title:string; icon:string; intro:string; concept:string;
 term:string; definition:string; example:string; steps:string[];
 checks:{prompt:string; choices:string[]; answer:number; why:string}[]
};
// Stable IDs store progress. Add an entry with a new ID for each new topic.
export const smk:LessonSMK[]=[
 {id:"mtk-diskon",subject:"Matematika",title:"Menghitung diskon",icon:"%",
 intro:"Di kasir toko, jaket seharga Rp200.000 mendapat diskon 15%. Berapa uang yang perlu kamu siapkan?",
 concept:"Persen berarti per seratus. Untuk mencari potongan, kalikan harga awal dengan persentase diskon dibagi 100. Kurangi harga awal dengan hasilnya untuk menemukan jumlah yang dibayar.",
 term:"Harga akhir",definition:"Jumlah yang dibayar setelah potongan. Contoh ini mengabaikan pajak dan ongkir.",
 example:"Jaket di etalase",steps:["10% dari Rp200.000 adalah Rp20.000.","5% adalah separuhnya, yaitu Rp10.000. Total potongan 15% menjadi Rp30.000.","Rp200.000 − Rp30.000 = Rp170.000. Itulah yang dibayar."],
 checks:[{prompt:"Sepatu Rp150.000 mendapat diskon 20%. Berapa potongannya?",choices:["Rp20.000","Rp30.000","Rp120.000"],answer:1,why:"20% sama dengan seperlima. Rp150.000 dibagi 5 menghasilkan Rp30.000."},{prompt:"Tas Rp80.000 didiskon 25%. Berapa yang dibayar?",choices:["Rp60.000","Rp20.000","Rp55.000"],answer:0,why:"Potongannya seperempat harga, yaitu Rp20.000. Kurangi dari Rp80.000."}]},
 {id:"en-help",subject:"Bahasa Inggris",title:"Menawarkan bantuan",icon:"Aa",
 intro:"Seorang pengunjung tampak bingung di depan meja layanan. Bagaimana kamu menawarkan bantuan dalam bahasa Inggris?",
 concept:"Gunakan “Can I help you?” untuk membuka percakapan. Untuk bantuan yang spesifik, gunakan “Can I” diikuti kata kerja dasar. Tunggu jawaban sebelum bertindak.",
 term:"Offer",definition:"Tawaran. Pembicara menyatakan kesediaan untuk melakukan sesuatu.",
 example:"Di meja layanan",steps:["Petugas bertanya, “Can I help you find the meeting room?” Artinya, boleh saya membantu Anda mencari ruang rapat?","Pengunjung menerima dengan “Yes, please.” Ia juga boleh menolak dengan “No, thank you.”","Jika tawaran diterima, petugas bisa berkata, “Please follow me.” Artinya, silakan ikuti saya."],
 checks:[{prompt:"Pilih tawaran untuk membantu membawa kotak.",choices:["Can you carry this box?","I need a box.","Can I carry this box for you?"],answer:2,why:"“Can I carry…” menawarkan tindakan oleh pembicara. “Can you…” meminta orang lain melakukannya."},{prompt:"Pengunjung berkata “No, thank you.” Apa maksudnya?",choices:["Menolak dengan sopan","Menerima bantuan","Meminta petunjuk"],answer:0,why:"Kata “No” menandai penolakan. “Thank you” menunjukkan penghargaan atas tawaran."}]},
 {id:"info-if",subject:"Informatika",title:"Percabangan jika–maka",icon:"{ }",
 intro:"Aplikasi gudang harus memberi peringatan ketika stok tersisa lima unit atau kurang. Bagaimana mengubah aturan ini menjadi logika program?",
 concept:"Percabangan memilih tindakan berdasarkan kondisi bernilai benar atau salah. Tuliskan kondisi, tentukan tindakan jika benar, lalu tentukan tindakan alternatif jika salah.",
 term:"Operator ≤",definition:"Kurang dari atau sama dengan. Dalam banyak bahasa pemrograman ditulis <=.",
 example:"Peringatan stok",steps:["Jika stok ≤ 5, tampilkan “Pesan ulang”. Selain itu tampilkan “Stok cukup”.","Stok 3 memenuhi kondisi. Stok 8 tidak memenuhinya.","Uji juga stok 5. Nilai batas ini masih harus memicu peringatan."],
 checks:[{prompt:"Apa keluaran untuk stok 5?",choices:["Stok cukup","Pesan ulang","Kedua pesan"],answer:1,why:"Lima sama dengan batas sehingga kondisi ≤ 5 benar."},{prompt:"Jika syarat diubah menjadi stok < 5, nilai mana yang berubah hasilnya?",choices:["4","6","5"],answer:2,why:"Angka 5 sama dengan batas, sehingga gagal memenuhi syarat kurang dari 5."}]},
 {id:"pai-amanah",subject:"PAI",title:"Amanah dalam praktik kerja",icon:"✓",
 intro:"Teman menitipkan alat ukur milik bengkel sekolah kepadamu. Saat akan dikembalikan, kamu melihat ada bagian yang retak. Apa tanggung jawabmu?",
 concept:"Amanah berarti menjaga kepercayaan dan menunaikan tanggung jawab. Dalam praktik kerja, amanah mencakup menjaga barang, mengikuti batas izin dan melaporkan kondisi barang dengan jujur.",
 term:"Amanah",definition:"Kepercayaan yang perlu ditunaikan kepada pihak yang berhak. Baca juga QS An-Nisa ayat 58 bersama guru.",
 example:"Mengembalikan alat",steps:["Hentikan pemakaian alat yang rusak dan simpan di tempat aman.","Laporkan retakan kepada pembimbing. Jelaskan apa yang kamu amati tanpa menuduh siapa pun.","Kembalikan alat sesuai prosedur dan catat kondisinya."],
 checks:[{prompt:"Kamu menemukan kerusakan tanpa tahu penyebabnya. Apa yang kamu laporkan?",choices:["Kondisi yang diamati","Dugaan pelaku sebagai fakta","Bahwa alat baik-baik saja"],answer:0,why:"Laporan jujur membedakan keadaan yang diamati dari dugaan."},{prompt:"Teman meminta membawa pulang alat titipan tanpa izin. Apa tindakanmu?",choices:["Meminjamkan diam-diam","Meminta izin penanggung jawab dahulu","Meninggalkan alat di meja"],answer:1,why:"Menjaga titipan juga berarti menghormati batas wewenang peminjam."}]},
 {id:"indo-observasi",subject:"Bahasa Indonesia",title:"Fakta dalam laporan observasi",icon:"¶",
 intro:"Dua siswa melihat antrean yang sama. Satu menulis “pelayanan buruk”, satu lagi mencatat waktu tunggu. Mana yang bisa diperiksa ulang?",
 concept:"Laporan observasi menyajikan hasil pengamatan secara objektif. Cantumkan objek, waktu, cara mengamati dan hasil. Pisahkan penilaian pribadi dari data yang bisa diperiksa.",
 term:"Objektif",definition:"Berdasarkan bukti yang dapat diperiksa dan tidak bergantung pada selera penulis.",
 example:"Mengamati loket sekolah",steps:["Tentukan objek dan waktu. Amati loket pada pukul 08.00–08.10.","Catat jumlah orang yang dilayani. Selama sepuluh menit, petugas melayani enam orang.","Batasi kesimpulan pada waktu pengamatan. Satu pengamatan belum mewakili seluruh hari."],
 checks:[{prompt:"Kalimat mana yang menyampaikan fakta terukur?",choices:["Loket itu paling nyaman.","Antreannya terasa lama.","Ada enam orang di antrean pukul 08.00."],answer:2,why:"Jumlah dan waktu dapat dibandingkan dengan catatan pengamatan."},{prompt:"Pengamatan hanya dilakukan selama sepuluh menit. Pilih kesimpulan yang tepat.",choices:["Loket selalu ramai.","Enam orang dilayani selama pengamatan.","Semua pelanggan puas."],answer:1,why:"Kesimpulan itu sesuai dengan data dan tidak melampaui waktu pengamatan."}]}
]