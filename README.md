# hapChatAI — GitHub Pages package

Paket ini berisi file yang siap di-upload ke GitHub Pages untuk demo chat + video call menggunakan Firebase.

## Isi paket
- `index.html` — UI utama
- `style.css` — styling modern
- `script.js` — logika: Firebase Auth, Firestore chat, WebRTC signaling via Firestore
- `README.md` — (file ini)

## Persiapan Firebase
1. Buka https://console.firebase.google.com/ dan pilih project (`continue-85620` sudah dipakai).
2. Pastikan **Authentication > Sign-in method** sudah mengaktifkan **Email/Password**.
3. Aktifkan **Firestore** (Start in test mode sementara development).
4. Di **Authentication > Settings > Authorized domains** tambahkan `USERNAME.github.io` (ganti USERNAME dengan akun GitHub kamu) agar login dari GitHub Pages tidak diblok.

## Cara deploy ke GitHub Pages
1. Buat repository baru di GitHub.
2. Upload semua file (`index.html`, `style.css`, `script.js`, `README.md`) ke root repository.
3. Di repo → Settings → Pages → Source: pilih branch `main` dan folder `/ (root)`. Save.
4. Tunggu beberapa menit, kemudian buka `https://USERNAME.github.io/REPO_NAME/`

## Catatan penting
- Untuk prototipe, Firestore di-set ke test mode mudah. **Jangan** biarkan aturan test mode terlalu lama di production.
- WebRTC menggunakan STUN publik Google. Jika koneksi antar pengguna selalu gagal (NAT/Firewall ketat), pertimbangkan menambahkan TURN server.
- API key yang ada di `script.js` berasal dari konfigurasi frontend Firebase — ini normal untuk aplikasi web, tetapi jangan letakkan credential backend sensitif di sini.

Selamat! Kalau butuh saya bisa bantu langkah deploy atau setting Firebase secara remote (panduan step-by-step).