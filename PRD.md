# PRD Assessment Tracker · FS-033

## Hari 1 · Pemetaan sebelum development

**Tujuan produk.** Dalam satu sesi demo, evaluator dapat menugaskan assessment ke peserta fiktif, mencatat tautan pengumpulan pada penugasan tersebut, dan menemukan kedua data itu setelah refresh. Prototipe berdiri sendiri di komputer lokal dengan satu operator simulasi. Peserta dipilih dari daftar fiktif. Operator yang sama mencatat tautan. Mode satu operator membuat scope sesuai dengan dua proses yang dinilai.

1. **Petakan alur penugasan.** Buka daftar assessment → pilih **Assign task** → isi judul dan pilih peserta → simpan → lihat baris berstatus **Awaiting submission**.
2. **Petakan alur pengumpulan.** Pilih **Record link** pada baris → isi URL HTTP atau HTTPS → simpan → lihat status **Submitted** serta tautan yang dapat dibuka. Gunakan **Edit link** untuk mengoreksi tautan.
3. **Tetapkan keadaan layar.** Saat belum ada penugasan, tampilkan petunjuk dan tombol **Assign task**. Jika daftar gagal dimuat, tampilkan tindakan **Retry**. Dialog penugasan dan pengumpulan menampilkan error di kolom terkait dan mempertahankan isian saat gagal.
4. **Tetapkan skema.** Tabel `assignees` memiliki `id`, `name`, dan `initials`. Tabel `assignments` memiliki `id`, `title`, `assignee_id` (foreign key), `assigned_at` (UTC), serta `submission_url` dan `submitted_at` (keduanya kosong sebelum tautan tersimpan). Status dihitung dari keberadaan tautan.
5. **Tetapkan kontrak API.**

   | Aksi | Masukan | Respons berhasil |
   | --- | --- | --- |
   | `GET /api/assignees` | — | `200` dan daftar peserta |
   | `GET /api/assignments` | — | `200` dan daftar penugasan, terbaru di atas |
   | `POST /api/assignments` | `title`, `assigneeId` | `201` dan penugasan baru |
   | `PUT /api/assignments/:id/submission` | `submissionUrl` | `200` dan penugasan terbaru |

   Judul wajib 1–120 karakter setelah trim. Peserta harus ada di daftar. URL wajib HTTP/HTTPS yang valid, maksimal 2.048 karakter, dan tanpa kredensial. Backend menolak payload tidak valid dengan `400` dan ID penugasan yang tidak dikenal dengan `404`.
6. **Siapkan skenario demo.** Seed default berisi empat peserta fiktif dan tanpa penugasan untuk menguji tampilan kosong. Seed demo opsional mengisi contoh menunggu tautan dan contoh sudah dikumpulkan. Tautan contoh menggunakan `example.com`.
7. **Susun layar.** Header memuat identitas tracker. Area kerja menggabungkan ringkasan status dan daftar assessment. Tombol utama berada di header area kerja. Pada layar sempit, setiap baris menampilkan informasi dan tindakan dalam satu kartu. Tampilan memakai biru tinta, indigo, hijau lembut untuk status terkumpul, dan tipografi sistem yang bisa dimuat offline.

## Hari 2 · Implementasi

1. Siapkan `package.json` dan `backend/store.mjs`. Gunakan Node.js 24 dan SQLite lokal, foreign key, serta parameter SQL untuk menerima input.
2. Sajikan hasil build frontend dan API dari `backend/server.mjs` pada origin yang sama. Ikat server ke loopback, tangani respons gagal, dan batasi ukuran body JSON.
3. Bagikan aturan validasi melalui `frontend/validation.mjs`. Server memeriksa peserta dan penugasan melalui database.
4. Bangun antarmuka React di `frontend/` dan kompilasi dengan Vite. Hubungkan keadaan kosong, form penugasan, penyimpanan tautan, koreksi tautan, dan penyegaran daftar dengan API.
5. Jalankan proyek lokal. Buat penugasan, simpan tautan, lalu refresh dan lihat kembali hasilnya.

## Hari 3 · Verifikasi dan pengumpulan

1. Uji database kosong, seed opsional, judul kosong, peserta tak dikenal, URL tidak valid, ID penugasan tak dikenal, dan data setelah restart server.
2. Uji di browser dari daftar kosong sampai **Submitted**. Kirim input salah dari form, perbaiki, simpan, lalu muat ulang. Periksa layar sempit dan navigasi keyboard.
3. Tulis `README.md` berisi setup, pendekatan, stack, batas akses demo, API, dan urutan demo.
4. Siapkan source code untuk GitHub dan verifikasi commit. PowerPoint dikerjakan pada tahap terpisah sesuai arahan.

**Sumber:** [Brief FS-033](https://storage.googleapis.com/crearemind-media-prod/intern-task-images/tasks/FS-033_mxhqekbu_55.webp). Tenggat tertulis 13 Desember 2026 pukul 23.59 IST, setara 14 Desember 2026 pukul 01.29 WIB jika IST berarti India Standard Time.
