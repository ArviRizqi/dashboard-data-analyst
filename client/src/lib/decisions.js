export const datalajuDecisions = {
  ringkasan: ['Seberapa sehat pendapatan berulang Datalaju?', [0, 2, 4], 'MRR historis mengikuti tanggal kontrak; KPI pada akhir snapshot mengikuti status langganan. Selisihnya dijelaskan pada tab Tindakan.',
    ([mrr, accounts, churn]) => `Datalaju mencatat MRR aktif ${mrr} dari ${accounts} akun dengan langganan aktif. Proporsi langganan berstatus churned adalah ${churn}.`],
  penagihan: ['Berapa kas yang benar-benar masuk, dan tagihan mana yang perlu ditindaklanjuti?', [0, 1, 2], 'Kas masuk hanya berasal dari pembayaran sukses. Data 2025 baru mencakup Januari–Februari.'],
  pelanggan: ['Segmen pelanggan mana yang paling bernilai, dan seberapa terkonsentrasi MRR?', [0, 1], 'Perhatikan jumlah sampel sebelum membandingkan churn antar kanal.'],
  langganan: ['Seberapa banyak langganan berhenti, dan apa penyebabnya?', [1, 2, 3], 'Proporsi churn pada snapshot bukan tingkat churn bulanan. Bulan kohort yang belum teramati tidak dihitung.'],
  penggunaan: ['Akun mana yang masih memakai produk, dan mana yang mulai menghilang?', [1, 2], 'Event terkonsentrasi di akhir periode; pola ini tidak membuktikan pertumbuhan penggunaan.'],
  pengguna: ['Berapa pengguna yang benar-benar aktif dibandingkan status di profil?', [0, 1, 2], 'Aktif berarti mencatat minimal satu event dalam 30 hari, bukan sekadar berstatus active.'],
  tindakan: ['Akun mana yang perlu ditangani lebih dulu, dan seberapa andal datanya?', [0, 2], 'Prioritas berbasis MRR dan skor kesehatan adalah heuristik, bukan prediksi churn.'],
};

export const adyaraksaDecisions = {
  ringkasan: ['Seberapa sehat tenaga kerja Adyaraksa, dan apa yang perlu diperiksa lebih dulu?', [0, 1, 2], 'Proporsi keluar adalah potret status. Kehadiran hanya sampel, bukan rekap lengkap.',
    ([headcount, attrition, score]) => `Ada ${headcount} karyawan aktif atau cuti. Sebanyak ${attrition} dari catatan karyawan berstatus keluar, sementara rata-rata skor keseluruhan adalah ${score} dari 5.`],
  organisasi: ['Bagaimana tenaga kerja tersebar, dan di mana struktur atasan perlu ditinjau?', [0, 1], 'Anggaran departemen belum tentu anggaran gaji. Jangan menafsirkan rasio payroll sebagai pemborosan.'],
  atrisi: ['Kelompok mana yang memiliki proporsi karyawan keluar paling tinggi?', [0, 1, 2], 'Tidak ada tanggal keluar. Data tidak mendukung tren atrisi, tingkat tahunan, atau masa kerja saat keluar.'],
  kehadiran: ['Di mana keterlambatan dan absensi menonjol?', [0, 1, 2], 'Persentase dihitung dari baris sampel Oktober–Desember 2024. Status terlambat mulai pukul 09.15.'],
  kinerja: ['Bagaimana distribusi kinerja, dan apakah cakupan penilaiannya memadai?', [0, 1, 2], 'Skor keseluruhan bukan rata-rata KPI dan sikap. Catatan PIP yang bertentangan dengan skor harus ditinjau, bukan dipakai untuk keputusan otomatis.'],
  kompensasi: ['Berapa payroll dan bagaimana perbedaan gaji antar kelompok?', [0, 1, 2], 'Nominal diasumsikan bulanan. Perbandingan gender belum dikontrol posisi atau level, sehingga bukan bukti ketidakadilan.',
    ([payroll, salary, raise]) => `Perkiraan payroll bulanan adalah ${payroll}, dengan median gaji terkini ${salary}. Median perubahan gaji pokok antarcatatan adalah ${raise}.`],
  tindakan: ['Masalah data mana yang harus dibereskan sebelum mengambil keputusan HR?', [0, 1, 2], 'Tindakan ditampilkan sebagai agregat; identitas, catatan individu, dan gaji per orang tidak disajikan.'],
};
