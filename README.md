# 📊 Dashboard Kinerja Penjualan Multi-Perusahaan

Sebuah aplikasi web interaktif yang dirancang untuk memantau, menganalisis, dan memvisualisasikan data kinerja penjualan dari berbagai perusahaan (multi-tenant) dalam satu tempat. 

Proyek ini dibuat sebagai **portofolio *Data Analyst* / *Full-Stack Web Developer*** untuk memperlihatkan bagaimana data penjualan yang kompleks dapat diubah menjadi wawasan bisnis (*business insights*) yang intuitif dan mudah dipahami oleh pembuat keputusan.

---

## 💡 Apa Fungsi Dashboard Ini?

Dashboard ini membantu pemilik bisnis atau tim manajemen menjawab **7 pertanyaan kunci** tentang kesehatan usaha mereka melalui visualisasi interaktif:

1. **📈 Ringkasan Bisnis**: Apakah bisnis berjalan sehat dan pertumbuhannya positif?
2. **📦 Performa Produk**: Produk, brand, atau kategori mana yang menjadi *best-seller*?
3. **👥 Analisis Pelanggan**: Siapa pembeli kita, seberapa sering mereka kembali, dan segmen mana yang paling menguntungkan?
4. **📍 Pemetaan Wilayah**: Dari kota/provinsi mana pesanan paling banyak datang, dan wilayah mana yang mengalami kendala pengiriman?
5. **🚚 Efisiensi Operasional**: Seberapa cepat dan andal layanan kurir serta metode pembayaran pilihan pelanggan?
6. **🏷️ Promo & Ulasan**: Apakah diskon promo efektif menaikkan penjualan, dan apakah pelanggan puas dengan produknya?
7. **💡 Rekomendasi & Evaluasi Data**: Apa langkah strategis berikutnya yang harus diambil, serta seberapa akurat data yang dimiliki?

### 🌟 Fitur Utama untuk Pengguna
- **Multi-Perusahaan**: Beralih antara dashboard *Gayanara* dan *Datalaju* dari menu samping (sidebar).
- **Filter Interaktif**: Saring data berdasarkan tahun, wilayah provinsi, jasa kurir, hingga metode pembayaran secara instan tanpa perlu memuat ulang halaman.
- **Tampilan Fleksibel**:
  - *Mode Grafik & Tabel*: Semua grafik statistik dapat diubah menjadi tabel angka jika ingin melihat data detail.
  - *Tema Terang & Gelap*: Tampilan nyaman di mata.
  - *Responsif HP*: Layar dapat menyesuaikan dengan mulus saat diakses via ponsel pintar.

---

## 📂 Apa Saja Isi Repositori Ini?

Repositori ini memuat seluruh kode program (aplikasi penuh) mulai dari tampilan visual hingga sistem pengolahan datanya:

- **Tampilan Visual (`/client`)**: Kode antarmuka dashboard, halaman grafik, filter, dan komponen interaktif yang dilihat oleh pengguna.
- **Sistem Server (`/server`)**: Mesin belakang yang bertugas mengambil data dari database, memproses angka-angka statistik, dan mengirimkannya ke tampilan visual.
- **Contoh Data Bersih (`/server/seed`)**: Dataset fiktif penjualan (*Gayanara*) yang berisi ribuan transaksi pesanan, produk, pelanggan, dan ulasan sebagai contoh nyata penggunaan dashboard.
- **Sistem Pengujian (`/test`)**: Skrip otomatis untuk memastikan perhitungan angka transaksi dan fungsi aplikasi berjalan akurat.

---

## 🛠️ Teknologi yang Digunakan (Tech Stack)

Aplikasi ini dibangun menggunakan kombinasi teknologi modern yang cepat dan efisien:

### 1. Tampilan Utama (Frontend)
- **React 18**: Kerangka kerja JavaScript utama untuk membuat tampilan web yang dinamis dan cepat.
- **Chart.js**: Perpustakaan grafik untuk menampilkan diagram batang, garis, dan lingkaran yang interaktif.
- **Vite**: Alat bantu *build* agar aplikasi web dapat dimuat dengan sangat cepat.

### 2. Sistem Belakang (Backend & Database)
- **Node.js & Express**: Server ringan yang mengelola permintaan data dan menghubungkan database dengan tampilan web.
- **MongoDB (Mongoose)**: Database non-relasional untuk menyimpan informasi perusahaan, daftar transaksi, produk, dan pelanggan.

---

## 🚀 Cara Cepat Mencoba Aplikasi

*(Khusus untuk developer yang ingin menjalankan aplikasi di komputer lokal)*

1. **Pasang dependensi**:
   ```bash
   npm run install:all
   ```
2. **Jalankan database & isi data contoh**:
   ```bash
   npm run seed
   ```
3. **Jalankan aplikasi**:
   ```bash
   npm run dev
   ```
4. Buka peramban (browser) dan akses alamat `http://localhost:5173`.

---

> ℹ️ **Catatan**: Seluruh nama perusahaan, transaksi, dan data pelanggan dalam proyek ini bersifat **fiktif** dan dibuat khusus untuk keperluan demonstrasi portofolio.
## Portofolio publik dan akses admin

### Standar dashboard portofolio

Untuk setiap tab analisis baru, pakai komponen `DecisionSummary` sebelum KPI dan grafik:
**Pertanyaan utama**, **Jawaban singkat** berdasarkan metrik dan cakupan filter, serta
**Yang perlu diperhatikan** untuk risiko keputusan atau batas data.
Tampilkan nominal besar dengan satuan `jt` dan `M`; ekspor CSV tetap berisi nilai mentah.

### Adyaraksa HR (People Analytics)

Impor dengan `npm run seed:adyaraksa --prefix server` dari root proyek. Berkas sumber
berada di `datasets/adyaraksa-hr/hr_dataset.json` (atau path setelah `--`). Impor
hanya memperbarui snapshot Adyaraksa. Dashboard publik menampilkan agregat, tanpa
nama, email, tanggal lahir, catatan atau gaji individu. Kelompok kurang dari lima
karyawan tidak ditampilkan. Buka `/adyaraksa-hr/ringkasan` atau pilih **Adyaraksa HR**
dari sidebar.

### Datalaju (SaaS B2B)

Impor snapshot dengan `npm run seed:datalaju --prefix server` dari root proyek. Perintah
membaca `datasets/datalaju/dataset.json` (atau path yang diberikan setelah `--`) dan
mengganti hanya snapshot Datalaju di koleksi `portfolio_datalaju_snapshots`. Dataset
sumber tidak ikut Git. Nama dan email pengguna tidak ikut diimpor. Buka
`/datalaju/ringkasan` atau pilih **Datalaju** dari sidebar. Gayanara tetap halaman awal.

- Halaman utama langsung membuka Gayanara. Dashboard lain yang sudah diterbitkan tersedia di
  `/contoh`. Tidak ada unggah publik.
- Untuk menerbitkan contoh, isi `ADMIN_KEY` dengan kunci acak yang panjang di lingkungan server
  (atau di `server/.env` untuk lokal). Buka `/admin`, masukkan kunci, pilih model, dan unggah CSV atau JSON.
  Sheet dan kolom dipilih otomatis. Pratinjau tidak disimpan; beri judul dan pilih Terbitkan untuk menyimpannya.
  Gunakan HTTPS di hosting. Jangan masukkan kunci ke konfigurasi Vite.
- Dashboard terbit menampilkan agregat, termasuk label kategori. Periksa label sebelum menerbitkan;
  berkas sumber tidak dikirim ke endpoint publik.
- API perusahaan lama selalu menolak penulisan tanpa kunci admin; `READ_ONLY=true` memblokir
  seluruh penulisan di API lama. Jika kunci kosong, pratinjau admin dan penerbitan dinonaktifkan.
- Cakupan awal: Umum, SaaS, dan Restoran, satu sheet terpilih untuk perhitungan. Grafik memakai
  angka tanpa pemisah ribuan dan tanggal ISO. Ringkasan SaaS belum menghitung churn atau retensi.
