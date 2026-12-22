# Product Requirement Document (PRD) & Technical Specification

## Platform Sistem Manajemen & Penilaian Lomba Tingkat 1 (LT-1) Pramuka Islamiyah

## 1. Ringkasan Proyek (Executive Summary)

Platform ini adalah sistem berbasis *web cloud* yang dirancang untuk mengelola, memantau, mendigitalisasi penilaian, serta menerbitkan sertifikat dan lencana secara otomatis pada kegiatan Lomba Tingkat 1 (LT-1) Pramuka Islamiyah.

### Target Operasional

* **Biaya Infrastruktur**: Rp 0 (100% Menggunakan Layanan *Free Tier*).

* **Arsitektur Utama**: Cloud-based Web Application (Serverless & Backend-as-a-Service).

* **Fokus Utama**: Transparansi nilai, akurasi rekapitulasi, penghematan waktu panitia, penerbitan sertifikat peserta, dan apresiasi berbasis gamifikasi.

## 2. Pemetaan Peran & Hak Akses (User Roles & Permissions)

| Peran | ENUM Role | Deskripsi Hak Akses & Tanggung Jawab | 
| ----- | ----- | ----- | 
| **Operator Pusat** | `operator` | Mengelola akun (membuat, menghapus, menonaktifkan, menetapkan role, memetakan anggota ke regu, memfilter daftar menurut role, mengunduh daftar XLS per role, dan memulai reset kata sandi melalui alur aman), data pangkalan dan regu, mata lomba, kuota peserta per regu, kriteria beserta bobot (total bobot harus 100), serta penugasan Panitia dan Juri. Meninjau nilai dengan menyetujui atau meminta revisi, menetapkan urutan regu bila nilai seri, menerbitkan hasil tiap mata lomba dan leaderboard juara umum, serta mengelola penerbitan dan arsip sertifikat. Pengelolaan akun harus menggunakan backend tepercaya; secret key Supabase tidak boleh dikirim ke peramban. |
| **Panitia** | `panitia` | Pada pos/mata lomba yang ditugaskan Operator, memulai dan menutup sesi. Untuk lomba selain CBT, mencatat kehadiran dengan memilih regu dari seluruh daftar regu; plotting peserta tidak menjadi syarat untuk memulai sesi. Untuk CBT, menampilkan QR sesi yang dipindai akun Pendamping Regu; scan otomatis mencatat hadir dan memulai timer. Panitia juga memantau status pengumpulan tugas. |
| **Juri** | `juri` | Pada mata lomba yang ditugaskan, memilih regu yang sudah ditandai hadir, memberi nilai per kriteria sesuai bobot (total maksimal 100), menyimpan draf, memberi catatan, dan mengirim nilai kepada Operator untuk ditinjau. Setiap Juri menyimpan penilaiannya sendiri; nilai yang disetujui dari beberapa Juri dijumlahkan untuk hasil akhir dan rincian tiap Juri tetap tersedia bagi Operator. Juri dapat memperbarui nilai sampai disetujui. |
| **Peserta** | `peserta` | Melihat tugas dan progres regu, mengoleksi lencana, melihat nilai regu setelah disetujui, serta mengunduh sertifikat pribadi setelah operator menerbitkannya melalui Ruang Kerja Sertifikat. Hasil tiap mata lomba dan leaderboard juara umum hanya terlihat setelah diterbitkan Operator. Dapat memperbarui profil sendiri dan memilih pangkalan dari daftar yang tersedia, tetapi tidak dapat mengubah role atau keanggotaan regu. Untuk tugas non-CBT, hanya Pinru yang dapat mengirim atau memperbarui tugas atas nama regu; anggota lain hanya melihat status. |
| **Pendamping Regu** | `pendamping_regu` | Dibuat dan ditugaskan Operator ke satu regu serta pangkalan. Hanya pada regu tersebut, mendaftarkan peserta dengan nama lengkap melalui ruang kerja Pendaftaran Peserta dan mengatur roster per mata lomba secara terpisah melalui ruang kerja Plotting Lomba; sistem membuat ID login dan kata sandi sementara untuk tiap peserta. Untuk CBT, Pendamping memindai QR sesi Panitia atas nama regunya; scan mencatat kehadiran dan langsung memulai timer. Pendamping membagikan kredensial secara privat, dapat mengunduh sertifikat pribadinya melalui Ruang Kerja Sertifikat setelah diterbitkan, dan tidak dapat mengakses regu lain atau mengubah data peserta setelah akun dibuat. |

### Aturan Otorisasi yang Berlaku

* Penugasan membatasi akses Panitia ke pos/mata lomba dan akses Juri ke mata lomba yang ditugaskan. Operator mengelola penugasan tersebut.
* Panitia tidak dapat mengubah isi instruksi, mengelola akun atau data master, menginput nilai, maupun mengesahkan nilai.
* Juri tidak dapat mengesahkan nilai atau menerbitkan leaderboard/sertifikat. Setelah Operator menyetujui nilai, nilai terkunci bagi Juri.
* Pendamping Regu hanya dapat melihat satu regu yang ditugaskan Operator dan mendaftarkan akun Peserta ke regu tersebut. Pangkalan peserta mengikuti pangkalan pada akun Pendamping. Pendamping tidak dapat membuat/menetapkan regu, membuat akun non-Peserta, atau mengakses regu lain.
* Nilai berstatus `approved` dapat dilihat anggota regu sebelum leaderboard dipublikasikan. Operator menerbitkan leaderboard per mata lomba secara terpisah dari leaderboard juara umum dan sertifikat.
* Peringkat mata lomba dihitung dari nilai akhir yang disahkan, dipisah Putra dan Putri. Nilai seri harus diurutkan Operator sebelum hasil mata lomba dapat diterbitkan; regu tanpa nilai disahkan tidak masuk peringkat.
* Juara umum dihitung per kategori dari poin medali setiap hasil mata lomba yang telah diterbitkan: emas 5, perak 2, perunggu 1. Pemecah seri berurutan adalah jumlah emas, perak, perunggu, lalu akumulasi nilai juri seluruh mata lomba.
* Hak akses wajib ditegakkan pada backend dan kebijakan Row Level Security (RLS), bukan hanya dengan menyembunyikan navigasi atau tombol di UI.

## 3. Arsitektur & Spesifikasi Teknologi (Tech Stack Rp 0)

```
[ Frontend & UI Framework ]  : Next.js (App Router) + Tailwind CSS + Lucide Icons + Shadcn UI
[ Backend & Database ]       : Supabase (PostgreSQL Database, Auth, & Row Level Security)
[ Berkas Storage ]           : Supabase Storage + External Link Embed (YouTube Unlisted / Google Drive)
[ Image Rendering Engine ]   : Node.js Serverless Canvas (@napi-rs/canvas atau Satori)
[ Certificate Output ]        : Pre-signed template, generated PDF, issuance archive
[ Hosting & Deployment ]     : Vercel Hobby Tier (SSL Gratis, Bandwidth 100GB/bulan)

```

### Strategi Penghematan Kuota Storage (Cloud Efficiency)

1. **Pengumpulan Tugas Berkas Besar (Video/Dokumen)**: Peserta menyetor tautan (*link*) YouTube (mode *Unlisted*) atau Google Drive.

2. **Pengumpulan Berkas Ringkas (Foto)**: Batas kompresi otomatis di sisi peramban pengguna hingga maksimal 2 MB per file.

3. **Generasi Sertifikat & Lencana**: PDF dibuat saat diunduh dari template tetap dan snapshot penerbitan. Arsip menyimpan nomor, penerima, regu, predikat nilai, waktu terbit, dan riwayat penggantian; berkas PDF tidak disimpan di basis data.

## 4. Alur Kerja Utama Sistem (Core Workflows)

```
                  +-----------------------------------+
                  | Operator Buat Akun & Tetapkan Role |
                  +-----------------+-----------------+
                                    |
                                    v
                  +-----------------------------------+
                  | Operator Pemetaan Akun -> Regu    |
                  |  & Penentuan Pangkalan (MI/MTs)   |
                  +-----------------+-----------------+
                                    |
                                    v
                  +-----------------------------------+
                  | Operator Siapkan Instruksi Tugas  |
                  +-----------------+-----------------+
                                    |
                                    v
                  | Panitia Rilis pada Penugasan      |
                  +-----------------+-----------------+
                                    |
                                    v
                  +-----------------------------------+
                  | Pendamping Scan CBT / Pinru Upload  |
                  +-----------------+-----------------+
                                    |
                                    v
                  +-----------------------------------+
                  | Juri Penilaian -> Input Skor      |
                  +-----------------+-----------------+
                                    |
                                    v
                  +-----------------------------------+
                  | Status: Pending Review Operator   |
                  +-----------------+-----------------+
                                    |
            +-----------------------+-----------------------+
            |                                               |
            v                                               v
  [ Operator Approve ]                            [ Operator Revision ]
            |                                               |
            v                                               v
 Status: Approved (Locked)                       Status: Revision Needed
  (Nilai Regu Terlihat)                            (Juri Perbarui & Kirim Ulang)
            |
            v
 +------------------------------------------------------------+
 |  PDF Certificate Generation from a Fixed Signed Template   |
 |  with Unique Serial Numbers and Issuance Archive             |
 +------------------------------------------------------------+

```

### Alur Penugasan, Kehadiran, QR CBT, dan Penilaian Regu

1. Operator merilis mata lomba, menentukan kuota peserta per regu, menetapkan apakah mata lomba hanya untuk Pinru, mengatur kriteria penilaian dengan bobot yang berjumlah tepat 100, lalu menugaskan Panitia dan satu atau lebih Juri.
2. Pendamping Regu memplot peserta untuk setiap mata lomba. Peserta dapat ditugaskan pada lebih dari satu mata lomba. Plotting tetap mengikuti kuota, aturan Pinru-only, dan penguncian roster setelah sesi dimulai, tetapi roster yang belum lengkap tidak menghalangi Panitia memulai sesi.
3. Pada ruang kerja pos kegiatan, Panitia memilih mata lomba yang ditugaskan dan menekan **Mulai**. Untuk lomba selain CBT, sesi dimulai tanpa QR; setelah mulai, Panitia dapat mencentang semua regu dalam acara yang hadir. Pilihan dapat diperbarui selama sesi aktif, tetapi penghapusan kehadiran diblokir setelah regu mulai memiliki nilai. Regu yang dicentang muncul secara realtime pada daftar Juri untuk sesi terbaru.
4. Untuk CBT, setelah Panitia memulai sesi, sistem menampilkan QR yang dapat dibuka kembali selama sesi aktif dan berhenti berlaku ketika sesi ditutup. Akun Pendamping Regu yang ditugaskan memindai QR atas nama regunya; kehadiran tercatat dan percobaan CBT serta timer dimulai langsung dalam transaksi yang sama. CBT dikerjakan melalui akun Pendamping Regu, bukan melalui akun peserta yang diplot.
5. Juri membuka mata lomba dari daftar penugasannya, memilih regu yang sudah ditandai hadir (atau hadir melalui scan QR untuk CBT), mengisi nilai tiap kriteria sampai batas bobotnya, lalu menyimpan draf atau mengirimkannya kepada Operator. Juri hanya dapat membuat atau memperbarui nilai untuk regu yang hadir pada sesi terbaru.
6. Operator meninjau tiap pengajuan Juri dan menyetujui atau meminta revisi. Setelah disetujui, nilai Juri terkunci. Nilai akhir regu adalah jumlah nilai dari penilaian para Juri yang disetujui; rincian skor tiap Juri tetap dapat ditinjau Operator.

Operator dapat mereset data uji coba untuk satu mata lomba dari ruang kerja
Peninjauan Nilai. Sebelum menghapus, sistem menampilkan jumlah nilai Juri,
percobaan CBT, kiriman tugas, kehadiran, check-in QR, dan sesi QR yang akan
dihapus serta meminta konfirmasi. Reset hanya menghapus data-data operasional
tersebut; roster, pengaturan mata lomba, akun/regu, dan penugasan tetap
dipertahankan.

## 5. Persyaratan Skema & Otorisasi Basis Data

Migration dalam folder [`supabase/migrations`](./supabase/migrations) adalah sumber skema yang dapat dieksekusi dan lebih otoritatif daripada contoh DDL lama di bawah. **Jangan menyalin atau menjalankan DDL lama ini**; setiap perubahan skema harus dibuat sebagai migration baru.

Skema dan kebijakan akses wajib mendukung hal-hal berikut:

* Penugasan Panitia per pos/mata lomba yang dikelola Operator. Panitia hanya boleh merilis instruksi, mencatat kehadiran, dan melihat pengumpulan pada penugasan tersebut.
* Penugasan Juri per mata lomba yang dikelola Operator. Juri hanya boleh membaca, membuat, dan memperbarui nilai untuk mata lomba yang ditugaskan.
* Roster per mata lomba tetap mengikuti kuota dan aturan Pinru-only, tetapi kelengkapan roster bukan syarat memulai sesi. Untuk lomba selain CBT, Panitia dapat mencatat kehadiran seluruh regu selama sesi aktif; untuk CBT, akun Pendamping Regu yang ditugaskan harus memindai QR sesi aktif untuk mencatat hadir dan memulai timer.
* Juri hanya boleh mengakses atau mengubah nilai regu yang sudah hadir pada sesi terbaru di mata lomba terkait; bobot kriteria harus berjumlah 100 dan nilai tiap kriteria tidak boleh melampaui bobotnya.
* Reset data uji coba hanya dapat dijalankan Operator dan harus dibatasi pada satu mata lomba yang dipilih; reset tidak boleh menghapus roster atau pengaturan mata lomba.
* Otorisasi pengiriman tugas non-CBT per regu yang memastikan hanya anggota dengan `is_pinru = true` yang dapat membuat atau memperbarui kiriman. CBT hanya dapat dimulai oleh Pendamping Regu yang ditugaskan melalui scan QR sesi aktif; timer dimulai dalam transaksi yang sama. Anggota regu lain tetap dapat membaca status tugas sesuai kebijakan akses.
* Juri dapat menyimpan/mengirim nilai sesuai status `draft`, `pending_review`, atau `revision_needed`; setelah `approved`, hanya Operator yang dapat mengubah nilai atau status.
* Anggota regu dapat membaca nilai `approved` regunya tanpa publikasi leaderboard. Akses publik dan sertifikat tetap mengikuti kontrol publikasi tersendiri.
* Pembuatan, penonaktifan, dan perubahan role akun hanya dilakukan Operator melalui backend tepercaya dengan secret Supabase privat. Secret/service-role key tidak boleh diekspos di kode klien atau variabel `NEXT_PUBLIC_*`.
* Pengujian RLS harus mencakup akses yang diizinkan dan ditolak untuk setiap role, termasuk akses lintas penugasan, lintas regu, perubahan role sendiri, submit non-Pinru, dan perubahan nilai setelah persetujuan.

### Status Penerapan Hak Akses

Implementasi aplikasi dan migration
[`20261102014824_enforce_role_permissions.sql`](./supabase/migrations/20261102014824_enforce_role_permissions.sql)
telah menambahkan penugasan Panitia, pemeriksaan akun aktif, pembatasan operasi Panitia/Juri,
pengiriman tugas khusus Pinru, alur perubahan nilai Juri sebelum persetujuan, serta visibilitas
nilai yang disetujui untuk regu. Manajemen akun Operator berjalan melalui endpoint server dan
membutuhkan secret Supabase privat pada environment server.

Role Pendamping Regu ditambahkan melalui migration
[`20261103015923_add_pendamping_regu_role.sql`](./supabase/migrations/20261103015923_add_pendamping_regu_role.sql)
dan
[`20261103015929_assign_pendamping_to_teams.sql`](./supabase/migrations/20261103015929_assign_pendamping_to_teams.sql).
Operator menetapkan satu regu dan pangkalan untuk tiap pendamping; pendamping membuat akun
peserta melalui endpoint server, dengan kredensial sementara yang ditampilkan satu kali.

Migration role dan alur lomba terbaru, termasuk
[`20261207014241_competition_rosters_qr_sessions_and_score_weights.sql`](./supabase/migrations/20261207014241_competition_rosters_qr_sessions_and_score_weights.sql),
[`20261218092743_manual_team_checkins_and_companion_cbt.sql`](./supabase/migrations/20261218092743_manual_team_checkins_and_companion_cbt.sql),
**belum diterapkan atau diuji pada database dalam sesi implementasi** karena database Supabase
lokal/staging tidak tersedia. Sebelum dipakai pada kegiatan sungguhan, jalankan seluruh migration
berurutan dan uji akses RLS positif/negatif untuk
setiap role, termasuk akses lintas penugasan, lintas regu, submit non-Pinru, pendaftaran peserta
oleh pendamping yang tidak ditugaskan, penonaktifan akun, serta perubahan nilai setelah persetujuan.
Sampai validasi tersebut selesai, jangan menganggap aturan database sudah aktif pada proyek
Supabase.

### DDL Versi Lama (Referensi Non-Eksekusi)

```
-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUM TYPES
CREATE TYPE user_role AS ENUM ('operator', 'panitia', 'juri', 'peserta', 'pendamping_regu');
CREATE TYPE team_category AS ENUM ('putra', 'putri');
CREATE TYPE task_type AS ENUM ('cbt', 'upload', 'live');
CREATE TYPE score_status AS ENUM ('draft', 'pending_review', 'approved', 'revision_needed');

-- 3. SCHOOLS / PANGKALAN TABLE (Master Data Sekolah & Penandatangan)
CREATE TABLE public.schools (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_name VARCHAR(150) NOT NULL, -- Contoh: 'MI Ma'arif NU Islamiyah', 'MTs Ma'arif 28 Islamiyah'
    headmaster_name VARCHAR(150) NOT NULL, -- Nama Kepala Madrasah
    headmaster_title VARCHAR(100) DEFAULT 'Kepala Madrasah / Ka Mabigus',
    pembina_name VARCHAR(150) NOT NULL, -- Nama Pembina Pramuka
    pembina_title VARCHAR(100) DEFAULT 'Pembina Pramuka',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. PROFILES TABLE (Linked with Supabase Auth)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name VARCHAR(150) NOT NULL,
    role user_role NOT NULL DEFAULT 'peserta',
    school_id UUID REFERENCES public.schools(id) ON DELETE SET NULL,
    phone_number VARCHAR(30),
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. TEAMS TABLE
CREATE TABLE public.teams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_name VARCHAR(100) NOT NULL,
    category team_category NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. TEAM MEMBERS TABLE (Mapping Users to Teams)
CREATE TABLE public.team_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    is_pinru BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id) -- One user can only belong to one team
);

-- 7. COMPETITIONS TABLE
CREATE TABLE public.competitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(150) NOT NULL,
    description TEXT,
    task_type task_type NOT NULL,
    max_score NUMERIC(5,2) DEFAULT 100.00,
    badge_icon_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 8. SUBMISSIONS TABLE (For Upload/Link Tasks)
CREATE TABLE public.submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    submission_url TEXT,
    notes TEXT,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(competition_id, team_id)
);

-- 9. SCORES TABLE
CREATE TABLE public.scores (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    juri_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    score_value NUMERIC(5,2) DEFAULT 0.00,
    status score_status DEFAULT 'draft',
    feedback_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(competition_id, team_id)
);

-- 10. USER BADGES TABLE (Gamification Output)
CREATE TABLE public.user_badges (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
    score_achieved NUMERIC(5,2) NOT NULL,
    earned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, competition_id)
);

-- 11. TRIGGER TO AUTO CREATE PROFILE ON SIGNUP
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'Peserta Baru'),
        'peserta'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 12. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

-- Basic RLS Policies
CREATE POLICY "Public Read Schools" ON public.schools FOR SELECT USING (true);
CREATE POLICY "Public Read Active Competitions" ON public.competitions FOR SELECT USING (is_active = true);
CREATE POLICY "Users Can View Own Profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users Can Update Own Profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

```

## 6. Arsitektur Antarmuka (UI/UX Flow & Wireframe Plan)

### A. Dashboard Peserta (`/dashboard`)

* **Header**: Identitas Peserta, Nama Regu, Pangkalan/Sekolah (MI/MTs), Kategori (PA/PI).

* **Section 1 - Lemari Lencana (Badge Showcase)**: Grid ikon lencana. Lencana yang sudah diraih berwarna terang dengan batas skor; yang belum diraih berwarna abu-abu (*grayscale*).

* **Section 2 - Daftar Mata Lomba & Status**: Tabel/Kartu status pengerjaan tugas (`Belum Dikerjakan`, `Menunggu Penilaian`, `Selesai`). Nilai regu ditampilkan setelah disetujui; leaderboard mengikuti publikasi Operator.

* **Hak kirim tugas**: Pinru dapat mengirim dan memperbarui tugas regu. Anggota regu lain hanya dapat melihat tugas dan statusnya.

* **Ruang Kerja Sertifikat (`/certificates`)**: Menampilkan dan mengunduh sertifikat peserta setelah operator menerbitkannya. Pendamping regu mendapat ruang kerja yang sama pada akunnya.

### B. Dashboard Juri (`/juri`)

* **Filter Pos/Mata Lomba**: Hanya menampilkan mata lomba yang ditugaskan kepada Juri.

* **Tabel Input Nilai**: List Regu Peserta + Form Input Nilai (0-100) + Catatan Evaluasi.

* **Aksi**: Tombol `Simpan Draft` dan `Kirim ke Operator`.

* **Perubahan nilai**: Juri dapat memperbarui nilai selama belum disetujui. Nilai yang dikirim ulang masuk kembali ke `Pending Review`; nilai `Approved` terkunci bagi Juri.

### C. Dashboard Panitia (`/panitia`)

* **Cakupan penugasan**: Hanya menampilkan pos/mata lomba yang ditugaskan kepada Panitia.

* **Instruksi**: Panitia dapat membuka atau menyampaikan instruksi yang disiapkan Operator, tetapi tidak dapat mengubah isinya.

* **Operasional**: Mencatat kehadiran regu pada penugasan dan memantau status pengumpulan tugas. Panitia tidak memiliki aksi pengelolaan akun, data master, atau nilai.

### D. Dashboard Operator Pusat (`/operator`)

* **Statistik Cepat**: Total Peserta, Total Regu, Total Lomba, Status Verifikasi Nilai.

* **Manajemen Akun**: Membuat/menghapus/menonaktifkan akun, menetapkan role, memetakan anggota ke regu, memfilter daftar menurut role, mengunduh XLS dengan sheet per role yang berisi nama lengkap, ID pengguna, password baru, regu, dan Pinru untuk peserta. Unduhan mereset password seluruh akun dan memerlukan konfirmasi eksplisit karena password lama tersimpan sebagai hash dan tidak dapat ditampilkan kembali; file harus dibagikan secara privat.

* **Manajemen Pangkalan/Sekolah (`/operator/schools`)**: Pengaturan data MI Ma'arif NU Islamiyah & MTs Ma'arif 28 Islamiyah beserta nama Kepala Madrasah dan Pembina untuk tanda tangan sertifikat.

* **Manajemen Regu & Peserta**: Menambahkan regu tanpa pangkalan, membuat akun peserta dengan pangkalan pada profil peserta, memetakan peserta ke regu, dan menetapkan Pinru untuk setiap regu.

* **Manajemen Penugasan**: Menetapkan Panitia pada pos/mata lomba dan Juri pada mata lomba. Perubahan penugasan segera membatasi data yang terlihat dan aksi yang dapat dilakukan.

* **Manajemen Lomba & Instruksi**: Operator mengelola mata lomba, kriteria penilaian, dan isi instruksi tugas; Panitia hanya merilis/menyampaikan instruksi yang telah disiapkan. Setiap kriteria dinilai 0–100.

* **Penilaian Juri**: Juri memberi nilai 0–100 pada setiap kriteria. Nilai tiap juri adalah akumulasi kriterianya; akumulasi nilai juri yang disetujui menjadi nilai mata lomba regu. Operator dapat meninjau rincian nilai setiap juri dan kriterianya.

* **Peninjauan Nilai (Review Pipeline)**:

  * Filter status (`Pending Review`, `Approved`, `Needs Revision`).

  * Modal konfirmasi: `Setujui Nilai` atau `Minta Revisi`.

* **Publikasi Hasil**: Kontrol publikasi *Leaderboard Juara Umum* dan hasil setiap mata lomba.

### E. Arsip Sertifikat Operator (`/operator/certificates`)

* **Penerbitan**: Operator dapat menerbitkan sertifikat untuk peserta dan pendamping regu setelah setiap regu memiliki nilai pada seluruh mata lomba dan semua nilai yang masuk telah disahkan. Setiap nilai juri yang masuk dihitung; seluruh juri yang ditugaskan tidak wajib memberi nilai pada setiap regu.

* **Isi**: Desain sertifikat tetap; sistem mengisi nomor seri tiga digit dengan font Lato ukuran 12, nama penerima, nama regu, dan predikat tiap mata lomba. Titik dua pada kolom nama dan regu tidak dicetak ulang.

* **Predikat nilai**: Rata-rata nilai juri yang disahkan dibulatkan ke bilangan terdekat: 0–65 `Cukup`, 66–80 `Baik`, 81–100 `Sangat Baik`.

* **Nomor dan arsip**: Nomor seri berurutan dialokasikan secara atomik. Arsip menyimpan snapshot data dan status; penerbitan ulang menandai sertifikat sebelumnya sebagai diganti.

* **Pemantauan dan unduh**: Arsip melaporkan penerima yang belum memiliki sertifikat per regu dan menyediakan unduhan PDF satuan maupun ZIP untuk semua sertifikat aktif.

## 7. Generator dan Arsip Sertifikat PDF

PDF dibuat di sisi peramban menggunakan desain PNG yang disediakan, lalu diunduh dari Ruang Kerja Sertifikat atau Arsip Sertifikat Operator. Database hanya menyimpan metadata dan snapshot penerbitan, bukan berkas PDF.

### Data yang diisi

1. Nomor seri tiga digit pada format `/SRT/PRAMUKA-ISLAMIYAH/XII/2026`, dengan serial unik.

2. Nama peserta atau pendamping regu.

3. Nama regu penerima.

4. Predikat nilai untuk 10 mata lomba yang tercetak pada template:
   Tapak Tenda, Kreasi PBB, Semaphore Dance, Senam Pramuka Jilid 2, Pionering,
   Menaksir Luas, Mini Pionering, Smart Scout Competition, Sandi Morse dan
   Semaphore, serta Sandi LEMDIKARNU.

Nama lomba pada template dipetakan ke konfigurasi database. Contohnya: `PBB
Variasi` → `Kreasi PBB`, `Menaksir` → `Menaksir Luas`, `SSC` → `Smart Scout
Competition`, dan `SMS` → `Sandi Morse dan Semaphore`.

Nilai tiap baris adalah rata-rata nilai juri yang sudah disahkan untuk regu dan
mata lomba tersebut, dibulatkan ke bilangan terdekat sebelum dikonversi menjadi
predikat. Template, tanda tangan, stempel, dan tata letak lainnya tidak diubah
oleh generator.

## 8. Rencana Eksekusi Langkah Demi Langkah untuk AI Agent

Instruksi untuk AI Coding Agent (Cursor / v0 / Claude Dev / Windsurf):

```
[Langkah 1: Setup Proyek & Database]
1. Inisialisasi Next.js 14+ (App Router) dengan Tailwind CSS dan Shadcn UI.
2. Hubungkan ke Supabase menggunakan @supabase/ssr package.
3. Terapkan migration dalam `supabase/migrations` sesuai urutan; jangan menjalankan DDL lama yang disertakan sebagai referensi di Bagian 5.

[Langkah 2: Autentikasi, Akun & Manajemen Master Data]
1. Buat halaman Login. Pendaftaran mandiri tidak tersedia; Operator membuat dan mengelola akun melalui backend tepercaya.
2. Terapkan proteksi rute dan otorisasi server/database berbasis role (operator, juri, panitia, peserta); middleware/UI bukan satu-satunya lapisan keamanan.
3. Buat manajemen akun Operator untuk membuat/menonaktifkan akun, menetapkan role, dan memulai reset kata sandi secara aman, tanpa mengekspos secret key Supabase.
4. Buat CRUD Master Sekolah/Pangkalan (/operator/schools) untuk mengisi data MI Ma'arif NU Islamiyah & MTs Ma'arif 28 Islamiyah (termasuk nama Kepala Madrasah & Pembina).
5. Buat modul Operator (/operator/teams) untuk memetakan user dan Pinru ke regu serta pangkalan sekolah.
6. Buat manajemen penugasan Panitia per pos/mata lomba dan Juri per mata lomba; tegakkan cakupan penugasan pada kebijakan RLS.

[Langkah 3: Modul Penugasan & Penilaian]
1. Batasi submit/update tugas regu (/dashboard/submit/[competitionId]) untuk Pinru; anggota lain hanya dapat membaca status.
2. Buat UI Panitia untuk membuka instruksi Operator, mencatat kehadiran, dan memantau pengumpulan hanya pada penugasan yang dimiliki.
3. Buat UI Input Nilai Juri (/juri/scoring) yang hanya menampilkan penugasan Juri tersebut.
4. Izinkan Juri memperbarui nilai sebelum disetujui; pengiriman ulang masuk `pending_review`; nilai `approved` terkunci untuk Juri.
5. Buat UI Verifikasi Operator (/operator/scores) dengan tombol Approve dan Request Revision. Nilai `approved` dapat dibaca anggota regu tanpa menunggu publikasi leaderboard.
6. Tambahkan pengujian RLS positif dan negatif untuk seluruh role, batas penugasan, Pinru, dan perubahan nilai pascapersetujuan.

[Langkah 4: Penerbitan dan Arsip Sertifikat PDF]
1. Buat arsip sertifikat dengan RLS agar operator melihat semua riwayat, sedangkan peserta dan pendamping hanya melihat sertifikat aktif miliknya.
2. Terbitkan sertifikat secara massal hanya setelah nama mata lomba cocok persis dan seluruh nilai regu disahkan.
3. Simpan nomor seri unik, penerima, regu, predikat nilai, waktu terbit, dan versi template; dukung penandaan sertifikat lama sebagai diganti.
4. Sediakan Ruang Kerja Sertifikat untuk peserta dan pendamping, serta unduhan individual dan ZIP dari Arsip Sertifikat operator.
5. Deploy proyek ke Vercel dan hubungkan domain/environment variables Supabase.

```

## 9. Status Dokumen

* \[x\] Pemetaan Alur & Peran Sistem

* \[x\] Pemilihan Tech Stack Gratis (Supabase + Vercel)

* \[x\] Konsep Gamifikasi Lencana & Sertifikat Potret

* \[x\] Template sertifikat bertanda tangan, PDF, nomor seri unik, dan arsip penerbitan

* \[x\] Detail Rancangan Basis Data PostgreSQL (DDL / SQL Script dengan Tabel `schools`)

* \[x\] Perancangan Wireframe & Layout Antarmuka (UI/UX Flow)

* \[x\] Panduan Implementasi Kode (Step-by-Step Development Roadmap)