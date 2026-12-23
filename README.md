# Pasar Arjawinangun

Aplikasi toko dan e-commerce berbasis web untuk **Pasar Arjawinangun** yang dibangun menggunakan TypeScript, frontend web modern, dan backend terintegrasi Supabase.

---

## Fitur Utama

- Katalog produk, pencarian, dan navigasi belanja
- Keranjang belanja dan alur checkout pesanan
- Autentikasi dan manajemen akun pengguna (Supabase Auth)
- Kategori feedback & adapter ekosistem data
- Panel pengelolaan produk, pesanan, dan pengguna
- Penyimpanan data fleksibel dengan Supabase dan local storage

## Tech Stack

- **Bahasa:** TypeScript (92.9%), CSS (5.7%)
- **Frontend:** Web app (`frontend/web`)
- **Backend:** Server module & autentikasi (`backend`)
- **Database & Auth:** Supabase (`supabase`)
- **Package Manager / Runtime:** Bun (`bun.lock`) / Node.js (`start-dev.js`)
- **CI/CD:** GitHub Actions (`.github/workflows`)

## Struktur Folder

```text
pasar-arjawinangun/
├── .github/workflows/     # Konfigurasi build & workflow GitHub Actions
├── backend/               # Modul server backend & autentikasi Supabase
├── frontend/web/          # Aplikasi web frontend
├── public/assets/         # Aset statis publik
├── src/assets/images/     # Aset gambar sumber
├── supabase/              # Konfigurasi & skema Supabase
├── .env.example           # Contoh konfigurasi environment variable
├── LICENSE.md             # Lisensi MIT
├── package.json           # Dependensi & script proyek
└── start-dev.js           # Script untuk menjalankan development server
