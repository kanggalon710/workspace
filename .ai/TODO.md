# TODO / Backlog - Optimasi Codebase

## Collection Mitra (2026-10-06) - follow-up
- [x] Fitur inti Collection Mitra (schema, API, worker hook, kanban UI) - selesai & terverifikasi lokal.
- [ ] Commit + push (belum di-commit - menunggu arahan user; branch kerja saat ini `main` lokal).
- [ ] Assignee per kartu mitra (tiru pola `collection_assignees`) - bila finance butuh pembagian PIC.
- [ ] Foto bukti kunjungan di aktivitas mitra (tiru pola `collection_activities.photo_path`).
- [ ] Notifikasi/reminder WA ke PIC mitra menjelang jatuh tempo (template MPWA baru).

## Audit 2026-10-04 - remediation backlog (DIKERJAKAN 2026-10-05, branch feature/audit-remediation-20261004)
- [x] **P0 Security - first-admin credential fallback DIHAPUS.** Password WAJIB dari env
  `ADMIN_DEFAULT_PASSWORD` (fresh install tanpa itu -> server exit 1). Identitas env-driven
  (`ADMIN_USERNAME` default `chief0012`). Logika murni `shared/adminSeed.ts` + 6 test.
  Nilai default lama di-scrub dari docs hidup (.env.example/LOCAL-DEV/CPANEL-SETUP*/CLAUDE.md).
- [x] **P1 Security - session & error handling.** express-session DIHAPUS (terbukti 0 pemakaian;
  lihat DECISIONS). trust proxy=1 hop di production (TRUST_PROXY overridable); kedua getClientIp
  pakai req.ip (XFF mentah tidak dipercaya lagi). Global 500 -> pesan generik, detail hanya log.
- [x] **P1 Security - OTP enumeration + throttling.** Respons request-otp SERAGAM (tanpa
  otpSessionId/phoneMasked); throttle pre-lookup per mitra+IP (10/15m) + per-ID submit (3/15m);
  verify pakai {customerId, code} dgn 1 pesan gagal generik + throttle verify per-IP (15/15m);
  debugOtp hanya `OTP_DEV_EXPOSE=true` + non-production (MPWA mati BUKAN lagi alasan bocor OTP);
  crypto.randomInt. Logika murni `shared/otpPolicy.ts` + 13 test.
- [x] **P1 Context/order - `/api/dev/db-sync`** dipindah ke bawah authMiddleware; authz jalan
  (anon 401 teruji live); `PROD_DB_NAME!` diganti helper tervalidasi (+1 test).
- [x] **P1 Performance - query-in-loop.** Phonebook bulk create/tags/delete, bulkInsertRecipients,
  enrolment broadcast (settings hoist + getCustomersByIds/getResellersByIds), createCard MAX(position),
  setCardValues batch upsert, moveCard append fast-path, campaigns list 3 batch helper. Pola baru:
  multi-row INSERT ber-chunk (shared/batch.ts). Yang SENGAJA tidak dibatch: insert kartu intake
  per-baris (masterCardId self-ref vs asumsi insertId berurutan) - lihat komentar di
  server/pipeline-billing-intake.ts.
- [x] **P1 SEO/status.** `shared/routesManifest.ts` (registry rute + 8 test) -> robots.txt +
  sitemap.xml generated, X-Robots-Tag noindex utk semua path non-indexable, catch-all GET-only
  dgn 404 asli utk path tak dikenal, meta per halaman publik via useDocumentMeta. PERAWATAN:
  route baru di App.tsx WAJIB ditambah ke routesManifest (kalau tidak -> 404).
- [x] **P1 Responsive/a11y.** /coverage-check: 1 h1, label htmlFor, input >=16px (Input variant
  `xl` baru), tombol >=44px. 4 komponen map-overlay: max-md:* -> mobile-first, tombol >=44px,
  aria-label lengkap. Media query max-width di index.css dihapus (dead code). Viewport
  user-scalable=no dihapus (WCAG 1.4.4). Dobel-h1 global: Sidebar/TopBar h1 -> span/div.
  Terverifikasi headless Chrome 360/768/1280 (overflow 0, konsol bersih).
- [x] **P2 DRY/type (scope: file tersentuh saja).** `server/env.ts` boundary env tervalidasi
  (fail-loud; 7 test); `server/rate-limit.ts` limiter bersama; Input variant xl di primitif.
  Sisa ~30 process.env read + 3.7rb `any` lama di luar scope branch ini (tidak disapu mekanis).
- [x] **Dependency advisories.** `npm audit fix` non-breaking: 16 -> 6 advisories (0 critical).
  Sisa 6 butuh MAJOR (lihat backlog di bawah).

## Backlog baru hasil remediasi 2026-10-05
- [ ] **drizzle-orm 0.45.3** (HIGH: SQL injection via improperly escaped identifiers,
  GHSA-gpj5-g38j-94v9). Fix flagged semver-major (0.x). Branch sendiri + regresi penuh
  (typecheck, 488 test, build, smoke CRUD di dev). Eksposur sekarang terbatas (query
  parameterized/sql`` template), tapi jangan ditunda lama.
- [ ] **tailwindcss v4 chain** (braces/chokidar/fast-glob/micromatch HIGH). Major upgrade =
  rewrite toolchain build. Rencanakan terpisah.
- [ ] **Migrasi Google Maps API deprecated** (warning di console dev): legacy `Marker` ->
  `AdvancedMarkerElement` + `Autocomplete` -> `PlaceAutocompleteElement`. Scope: MapPage.tsx
  (8 situs + MarkerClusterer), CanvassingPage.tsx (7 + clusterer), CoverageCheckPage.tsx (1
  Marker + 1 Autocomplete), components/pipelines/CoordinateInput.tsx (1). Prasyarat: `mapId`
  di loader GoogleMapsContext (AdvancedMarker wajib mapId), rework clusterer, styling
  PlaceAutocompleteElement (web component). JANGAN suppress warning tanpa migrasi.
  `PublicCoveragePage.tsx` = dead code tak ter-route (hapus saat migrasi).
- [ ] **Legacy verify-otp `otpSessionId`**: hapus fallback body lama setelah 1 rilis dev->prod
  (klien SPA cache lama saja yang pakai).
- [ ] Sidebar nav rows 36px (<44px touch) - pola repo-wide, keputusan desain terpisah.
- [ ] Unknown non-GET path -> 401 dari globalWriteGuard (bukan 404) - pre-existing, fails closed,
  kosmetik.

## Produksi - butuh aksi manual (2026-09-04)
- [x] **Auto-sync billing dinyalakan di produksi** (2026-09-04 07:28 GMT). Env + restart +
  `billing_sync_nightly_hour=19` (GMT = 02:00 WIB) + cron keep-alive `*/4`. Terverifikasi:
  `/api/billing/sync/status` -> `state:"idle"`, `nextRunAt 2026-09-04T19:00:00Z`.
  - [ ] Follow-up 5 Sep: pastikan run nightly benar-benar terjadi - cek
    `billing_sync_last_success_at` > `2026-09-04T19:00:00Z` TANPA ada yang klik Sync manual.
    Kalau tidak jalan, tersangka utama: Passenger idle spin-down membunuh `setTimeout`
    (mitigasi cron keep-alive baru ditambahkan hari ini, belum teruji semalaman).
- [ ] Deploy fix pengumuman tim (backfill `announcements.team_id` jalan otomatis saat startup).
  Verifikasi sesudahnya: `SELECT id, team_id FROM announcements` -> id 1=2, 2=3, 3=1;
  tab "Pengumuman" tiap tim menampilkan isinya; `/announcements` company-wide tidak lagi
  memuat pengumuman tim (termasuk yang Rahasia).
- [ ] Cek ulang siapa yang sempat membaca pengumuman Rahasia "CETAS" (id 1) selama filter
  kerahasiaan NO-OP - keputusan user apakah perlu tindak lanjut.

## Produksi - butuh aksi manual (2026-09-21)
- [ ] Deploy filter PIC/assignee (lihat PROGRESS 2026-09-21) ke production - sudah di `main`,
  tinggal cPanel pull `deploy` + restart (atau tombol "Update Sekarang"). Sudah dikonfirmasi
  jalan di dev, belum diminta deploy ke prod.
- [ ] Opsional (bukan blocker): kalau daftar lead/collection makin besar dan filtering
  client-side mulai berat, tambahkan param server-side `?assignedTo=id1,id2` di
  `GET /api/marketing/leads` dan `GET /api/collections` (storage.getCollections() saat ini
  cuma exact-match satu `assignedTo`, tidak cek tabel `collectionAssignees`). Tidak perlu untuk
  ukuran data sekarang.


> Roadmap optimasi ber-prioritas. Tiap item mencantumkan **angka hasil audit**
> (grep-verified 2026-08-12) supaya ronde berikutnya langsung ke sasaran. Kerjakan
> per item, verifikasi hijau (typecheck + test + build), lalu update file ini +
> `PROGRESS.md`. **Tanpa memecah stabilitas/fitur** (app LIVE di produksi).

## Izin & fitur (2026-08-15)
- [x] **Level izin "delete" (app-wide) SELESAI** (2026-08-15, di dev): tangga none<read<write<delete;
  gate terpusat di globalWriteGuard cabang DELETE; role editor/user grant dapat opsi "HAPUS"; AssetTable
  + peta (Kabel/POP) hormati canDelete. Migrasi explicit-grant (non-admin kehilangan hapus sampai diberi).
  Lihat PROGRESS + DECISIONS.
  - [ ] Follow-up: setelah deploy, admin perlu buka /roles dan set level "HAPUS" per fitur untuk role
    non-admin yang memang boleh menghapus (mis. operator teknis). Belum ada auto-migrasi (sengaja).
  - [ ] Opsional: unique index DB `(odp_id, port_number)` + FK onDelete cascade utk cable_cores (saat ini
    cascade di app-layer). Belum dikerjakan (data lama bisa duplikat).

## Keamanan lintas-tenant (audit 2026-08-14)
- [x] **A+B SELESAI** (2026-08-14, di dev): mitra-admin over-permit (`isMitraAdmin` tak ter-scope ->
  helper `canAdminMitra`), sink teks `role` client, IDOR child tiket (`loadTicketInTenant` + filter
  mitra storage). Lihat PROGRESS.
- [x] **Group C SELESAI** (2026-08-14, di dev): M1 resolver fallback ter-scope mitra + legacy admin
  hanya mitra 1; M2 updateUser propagasi roleId ter-scope mitra konteks; M5 guard min-System-Admin di
  /users+bulk; M3 promote owner bootstrap-only; M4 blok nama role dicadangkan; M6 repoint cover mitra 1;
  roles CRUD honor ?mitraId utk System-Admin. `canSeeAllData` SENGAJA tetap utk admin tenant (supervisor
  internal, bukan escalation lintas-tenant). Lihat PROGRESS.
- [x] **Settings per-mitra SELESAI** (2026-08-14, di dev): 92 site MPWA/Telegram/Meta/loyalty/collection-SOP
  `getSetting/setSetting` -> `getMitraSetting/setMitraSetting` (fallback global = non-breaking). Status keys
  ikut per-mitra (fix clobber). Platform keys tetap global. Lihat PROGRESS.
- [ ] **`deleteCollection`** hapus child activities sebelum cek parent ter-scope (storage.ts ~1955;
  route sysadmin-only, low); pipeline card sub-entity by bare id (storage.ts ~3192/3300).

## Selesai
- [x] **#1 `<FullBleedPage>`** - ekstrak scaffold full-bleed yang identik di 6 file
  (Users, Roles, Mitra, Announcements, BugReports, PublicApi). Zero visual change.
  (2026-08-12)
- [x] `AGENTS.md` + folder `.ai/` (standar wajib-baca untuk semua AI agent).
- [x] **#2 (inti) `formatRupiah`** - `shared/currency.ts` (+test, 3) menggantikan 8 formatter
  `fmtRp`/`formatRp` inline via delegasi. (2026-08-12)
- [x] **#3 (inti) `<ScrollRow>`** - primitif `ui/scroll-row.tsx` + adopsi di TeamReportPanel
  & AllTasksPage. (2026-08-12)
- [x] **#6 A11y sweep** - 26 tombol ikon diberi `aria-label`; 3 `<img>` diberi `alt`;
  Dashboard alert-row + Phonebook dropzone keyboard-operable; MitraPage/UsersPage row
  `role=button`+keyboard. (2026-08-12)
- [x] **Normalisasi shadow (sebagian):** local `StatusBadge` (CustomersPage, IntegrationPage)
  + `EmptyState` (PortalDashboard) dipindah ke komponen `ui/`. (2026-08-12)

## Prioritas berikutnya (aman, mekanis dulu)
- [ ] **#2 sisa - shadow `StatTile`/`KpiCard` DITAHAN:** LoyaltyAdmin (`KpiCard`,
  filter-tab `StatTile`), TicketsDashboard (`KpiCard`), BugReports (`StatTile`) TIDAK
  dipindah karena punya fitur yang belum ada di `ui/StatTile` (nilai berwarna, pulse
  `urgent`, tab-filter aktif+dot). Butuh ekstensi `ui/StatTile` dulu (lihat DECISIONS).
- [x] **#3 SELESAI - adopsi `<ScrollRow>`:** 8 site pill/chip. SUDAH: TeamReportPanel,
  AllTasksPage, ContactsPage x2, BusinessDecisionPage, LeadPipelinePage, CardDetailModal
  (chip Pindah Stage), BroadcastTargetPage (status tabs). className diteruskan (zero visual).
  Sisa 14 pemakaian idiom `overflow-x-auto no-scrollbar` di codebase SENGAJA tidak dikonversi:
  tab-bar underline (Mitra/Users drawer, TeamModuleNav, SdmPage, SplitterChain, PointConfig),
  segmented `bg-muted/50` (MpwaPage, ReferralsTable), toolbar (PipelineBoard), grid responsif
  (MetricsStrip), gallery snap-x (AssetPhotosGallery), wrapper tabel (BugReports, Announcements,
  TicketCategories) - bukan target ScrollRow.
- [x] **#4 SELESAI (via `.dialog-w`, bukan `dialogSize.ts`)** (2026-08-13): 51 token
  `w-[calc(100vw-2rem)]` di 42 file -> utilitas CSS `.dialog-w` (`w-[calc(100vw-1rem)]
  sm:w-[calc(100vw-2rem)]`) di `index.css`. Tiap dialog tetap pegang `max-w`/`max-h` sendiri
  (TIDAK pakai `dialogSizeClass()` yg mem-bake max-w -> akan regresi desktop; lihat DECISIONS).
  Efek: >=640px pixel-identik, <640px gutter mobile 2rem->1rem (opt-in). 2 cap `min(...)`
  (combobox, PipelinesPage) sengaja tak disentuh. `dialogSizeClass()`/toggle tetap utuh.
- [ ] **#5 Adopsi `<StatTile>` (20+ page) & `<EmptyState>` (sisa ~42 page)** - penggantian
  mekanis markup manual. Portal `EmptyState` sudah (ronde ini). Bukan drop-in murni - butuh
  remap prop + terima pergeseran visual kecil.

## Aksesibilitas & semantik (kecil, tertarget)
- [x] **#6 A11y sweep** - SELESAI (2026-08-12): 26 `aria-label`, 3 `alt`, 2 `div`->`button`,
  2 row `role=button`+keyboard. (Audit awal "21/12" terkoreksi jadi 26/3 setelah cek ulang.)

## Warna token (besar, worst-first) - #7 SEBAGIAN (strategi lihat DECISIONS 2026-08-13)
- [x] **#7a TicketCategoriesPage SELESAI** (2026-08-13): 158 warna (64 arbitrary + 94 palet)
  -> token semantik. Navy brand `#1e40af/#1e3a8a` -> `blue-800/900` (tak ada padanan semantik,
  zero shift). 2 hover-gelap kolaps -> `hover:brightness-95`. 0 arbitrary `[#hex]` tersisa.
- [x] **#7b BroadcastTargetPage SELESAI** (2026-08-13): 76 swap status+neutral->token (page
  TANPA `dark:` = aman). Kategorikal violet/sky/blue ditinggal.
- [x] **#7c PointRedemptionsTab SELESAI** (2026-08-13): page ber-`dark:` pertama via manual
  per-pola (hapus 45 dark: status/neutral + map 79 dasar tint-aware + 3 hover fix). Alat
  `collapse-darkmode.mjs`. Kategorikal sky/violet utuh.
- [x] **#7d PointsTab SELESAI** (2026-08-13): portal, manual per-pola (hapus 28 dark: + map 43).
- [x] **#7e Batch SELESAI** (2026-08-13): BugReportsPage, UsersPage, LeadPipelinePage, RolesPage
  (manual per-pola, 8 hover fix, kategorikal utuh). Alat `collapse-darkmode.mjs` diperbaiki
  (preserve opacity: `bg-rose-500/10`->`bg-destructive/10`, bukan solid).
- [x] **#7f Batch SELESAI** (2026-08-13): MpwaPage, GenieAcsDevicesPage, MonitoringPage,
  AuditLogPage, ProfilePage (manual per-pola, 9 hover fix, kategorikal utuh).
- [x] **#7g Batch 9 SELESAI** (2026-08-13): CoverageCheckPage, loyalty/SummaryTab,
  tickets/panels, loyalty/ReferralsTable, PublicApiPage, customers/IntegrationAuditDialog,
  portal/dashboard/{BillingTab,shared}, customers/CustomerForm. 3 hover fix.
- [x] **#7h Batch 8 SELESAI** (2026-08-13): AppUpdateCard, Customer360Panel, portal/TrafficTab,
  CapacityCalculatorModal, DevDbSyncCard, collection/CollectionDetail, portal/WifiTab,
  MikrotikRoutersPage. 3 hover fix.
- [x] **#7i Batch 4 SELESAI** (2026-08-14): SahabatDetailDrawer, map/CableDetailPanel,
  ActiveSessionsPage, UpdateBanner (status-bersih ber-`dark:`). 5 koreksi manual pasca-alat:
  progress gold `bg-yellow-300`->`bg-warning` (bukan /40 pudar), callout `bg-emerald-50/50`->
  `bg-success/10` (bukan /50 over-saturasi), dot rusak `gray-400`->`bg-muted-foreground` (bukan
  bg-muted nyaris tak terlihat), 2 hover kolaps -> `hover:brightness-95` / drop redundant.
  AnnouncementsPage SENGAJA dilewati: `CATEGORY_CFG`/`SEVERITY_CFG` = palet KATEGORIKAL
  (sky/emerald/indigo/amber/violet per kategori) - harus utuh, bukan status.
- [x] **#7j Batch 3 SELESAI** (2026-08-14): loyalty/DiscountRow, mitra/MitraCard,
  portal/dashboard/TicketsTab. 4 koreksi manual (dot slate-400->muted-foreground, hover fix,
  drop redundant hover:text). loyalty/tiles.tsx DILEWATI: peta aksen kategorikal (indigo).
- [x] **#7k Batch 3 SELESAI** (2026-08-14): collection/PipelineManagerDialog,
  collection/CollectionCard, CanvassingReportsPage. SEVERITY_CFG CanvassingReports
  DIPERTAHANKAN (set severity dg info=blue). 2 hover fix. LoyaltyTab dilewati (gradient reward
  dark-tuned). PermissionMatrixEditor tak ada kelas status.
- [x] **#7l Batch 3 SELESAI** (2026-08-14): CollectionPipelinePage, SlaCalendarPage,
  portal/dashboard/OverviewTab. 6 koreksi manual (2 hover, off-state muted-foreground,
  sky-500->info zero-shift, bg-white dark:slate-900->bg-card). PowerBudgetPage dilewati (meteran
  data-viz).
- [ ] **#7 sisa (MANUAL, batch/ronde).** Tail bersih mid-size HABIS. Yang tersisa = subsistem
  besar KOHEREN atau page flagged - kerjakan sebagai RONDE FOKUS tersendiri, jangan dicicil:
  - **Subsistem tiket** (TicketingPage 60, CreateTicketWizard 29, DetailDialog 28, SlaWidget 17,
    CategoryManagementDialog 14, TicketActionToolbar 13, CreateEditDialog 13, ConfirmStageModal 12,
    ActivityTimeline 12): warna status/prioritas tiket - cek dulu apakah ada helper warna bersama
    supaya konsisten satu skema.
  - **Subsistem WhatsApp** (NomorWhatsappPage 58, PhonebookPage 27, TemplateWhatsappPage 25,
    BroadcastPage 24, broadcast/{TemplateEditor 15,CampaignWizard 11}).
  - **MarketingAdsPage 44, PortalTrackerPage 28, LoyaltyAdminPage 16** (KpiCard shadow ditahan),
    SlaWidget, dst.
  FLAGGED (JANGAN alat buta, penilaian per-pakai): Dashboard (168, 14 famili), IntegrationPage
  (142, brand), CustomersPage (71), CanvassingHistoryPage (62, Terra hangat), SplitterChainPage
  (27, viz), TicketHeatmapPage (21, skala warna), integration/shared (20), NotificationBell (18,
  per tipe), status-badge.tsx (primitif), PowerBudgetPage (18, meteran viz).
  KATEGORIKAL/DEKORATIF (SKIP): AnnouncementsPage (CATEGORY/SEVERITY_CFG), loyalty/tiles.tsx
  (indigo), portal/dashboard/LoyaltyTab (gradient reward), CanvassingReportsPage SEVERITY_CFG.
  BUTUH PENILAIAN TERPISAH (JANGAN alat buta): components/ui/status-badge.tsx (primitif inti),
  TicketHeatmapPage (skala warna), integration/shared + IntegrationPage (domain brand),
  NotificationBell (per tipe notif), CustomersPage (71), Dashboard (168, 14 famili),
  SplitterChainPage (viz splitter).
  HATI-HATI page kategorikal-berat (Dashboard 14 famili, IntegrationPage kartu brand) - butuh
  penilaian per-pakai lebih dalam, JANGAN pakai alat buta. bg-white+dark: -> `bg-card` (cek
  manual per page; PointRedemptions tak ada, page lain mungkin ada).
- [ ] **#7 CanvassingHistoryPage DITUNDA** - sub-tema HANGAT (coklat/taupe #827472/#350800/
  #504442/#755750/#f4f3f2 = warna teks+bg utama). Migrasi = re-tema penuh hangat->dingin,
  koheren hanya all-or-nothing. Keputusan aestetik sendiri (bukan shift kecil) - butuh OK user.
- [ ] **#7c File inline-`style={{}}` DITUNDA (rewrite, bukan swap):** TechnicianWorkPage
  (102 inline hex - SELURUH styling inline), `components/map/MapInfoWindow.tsx` (24). Butuh
  ronde rewrite arsitektur styling + approval sendiri (alat lapangan kritikal). Catatan: hex-nya
  = nilai token `--jbn-*`, alternatif aman low-value = `#hex -> var(--jbn-*)` tanpa rewrite.
- [ ] **#7d sisa:** ~602 kelas palet mentah di page lain + `bg-slate-50/40` di `FullBleedPage`
  -> `bg-muted`. Terapkan strategi map yang sama (DECISIONS): semantik utk yg berpadanan,
  palet-eksak utk navy/warna tanpa padanan, `hover:brightness-95` utk hover-gelap.

## Mobile-first
- [ ] **#8** 12 pemakaian `max-*:` di 4 komponen map-overlay
  (`MapCameraControls`, `MapLayerPanel`, `MapTypeSelector`, `MapMitraSelector`) -> ubah
  ke pola min-width. Juga 2 media query `max-width` di `client/index.css:493,516`.

## Pecah file raksasa (ekstraksi seam bebas-logika, termudah dulu)
- [x] **#9 LoyaltyAdminPage SELESAI** (2026-08-12): 3610 -> 558 baris. 7 file sibling di
  `client/pages/loyalty/` (shared, tiles [KpiCard/TierCard/StatTile], SummaryTab, DiscountRow,
  LeaderboardTable, ReferralsTable, PointRedemptionsTab, PointConfigDialog [+Mikrotik]). Kode
  komponen byte-identik (hanya import + `export`), import di-prune ke yang terpakai saja.
- [x] **CustomersPage SELESAI** (2026-08-12): 2623 -> 1455 baris. 7 file di
  `client/pages/customers/` (shared, CustomerForm, CustomerStatusBadge, DistrictCard,
  CustomerLocalEditForm, IntegrationAuditDialog, CustomerCommunication). Dead code `SyncModal`
  (~99 baris, 0 referensi) dihapus. Sisa: ganti `<table>` mentah -> `<DataTable>` +
  ekstrak 3 dialog inline (butuh prop-threading) = follow-up terpisah.
- [x] **IntegrationPage SELESAI** (2026-08-13): 3032 -> 2290 baris. 2 file di
  `client/pages/integration/` (shared [tipe + 7 komponen daun + data + getSettingValue],
  OmnichannelIntegrationCard [card Chatwoot mandiri]). Card berstate (`allSettings` dibaca
  banyak card) DITAHAN di main - ekstraksi butuh prop/context threading (risiko regresi).
- [x] **PortalDashboardPage SELESAI** (2026-08-13): 2227 -> 242 baris. Folder
  `client/pages/portal/dashboard/` (shared [FEATURE flag + 9 leaf helper] + 7 file tab:
  Overview/Traffic[+fmt]/Billing/Wifi[+WifiInterfaceCard]/Tickets/Points/Loyalty). Byte-identik,
  import di-prune. Customer-facing tapi zero-behavior (reorganisasi murni).
- [x] **TicketingPage SELESAI** (2026-08-13): 2064 -> 646 baris. 4 file di
  `client/components/tickets/` (konvensi repo yg sudah ada): panels (5 panel + 2 helper +
  2 interface), CreateEditDialog, DetailDialog, CategoryManagementDialog. Byte-identik, prune.
- [x] **CollectionPipelinePage SELESAI** (2026-08-13): 2020 -> 719 baris. Folder
  `client/pages/collection/` (shared [helper+tipe+context StageCtx/useStages], CollectionCard,
  CollectionDetail, AssigneePicker[+body], CollectionSettingsDialog, PipelineManagerDialog
  [+StageDeleteDialog]). Dead code StatCard+MiniStat dihapus. Byte-identik, prune.
- [x] **TechnicianWorkPage SELESAI** (2026-08-13): 1819 -> 162 baris. Folder
  `client/pages/technician/` (shared [tipe+helper+9 leaf], ActiveMode, CompletedMode,
  CancelledMode, StageExecutionScreen). Byte-identik, prune (prune.mjs kini simpan doc-comment).
- [x] **MitraPage SELESAI** (2026-08-13): 1266 -> 249 baris. Folder `client/pages/mitra/`
  (shared [tipe+helper+5 leaf+consts], MitraCard, MitraDetailDrawer[+3 tab], MitraCreateDialog).
  Byte-identik, prune (prune.mjs kini dukung namespace import `import * as X`).
- [x] **CanvassingPage SELESAI** (2026-08-13): 1296 -> 810 baris. Folder
  `client/pages/canvassing/` (shared [Terra token+tipe+helper], ConfirmDialog, OdpInfoCard,
  AddLeadForm, FieldReportForm). Byte-identik, prune. Terra token terpusat -> kandidat #7.
- [x] **MapPage SELESAI** (2026-08-13): 1379 -> 946 baris. Folder `client/pages/map/`
  (shared [const+geo helper+tipe], AssetQuickForm, CableQuickForm, CableDetailPanel).
  Byte-identik, prune. Main masih besar (peta 1 komponen kompleks - sisa butuh threading state).
- [ ] **STOP split file besar:** GenieAcs (1449) & Dashboard (1428) = 1 komponen monolitik,
  ROI rendah (ekstraksi hanya tipe/leaf, main tetap ~1250). Kerjakan hanya bila diminta khusus.
  Semua file frontend >=1266 baris (13 file) sudah dipecah. Fokus berikutnya: #7 warna token
  (Canvassing/Terra sudah terpusat), #4 dialogSize, #5 StatTile/EmptyState, #10 backend.

## Terpisah - RISIKO TINGGI (butuh rencana + persetujuan sendiri)
- [ ] **#10 Pecah `server/routes.ts` (16.972) & `server/storage.ts` (16.045)** jadi
  modul per-domain. JANGAN dikerjakan di dalam sweep umum. App LIVE - butuh strategi
  bertahap, test, dan approval eksplisit.

## Security audit 2026-12 - tindak lanjut (butuh manusia / persetujuan)
- [ ] Set env produksi sebelum deploy: META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, TIKTOK_WEBHOOK_TOKEN, TELEGRAM_WEBHOOK_SECRET; isi webhook secret Chatwoot di /integrations. Tanpa itu webhook terkait menolak semua request (disengaja). Daftarkan ulang Telegram setWebhook dengan `secret_token` yang sama.
- [ ] ROTASI password DB cPanel, passphrase SSH key, dan password SSH legacy (nilai lama ada di riwayat git dan di docs lama). Hapus riwayat `legacy-data.db` hanya dengan persetujuan (force-push).
- [ ] CSP: pasang Report-Only dulu (Google Maps JS, tile Leaflet, inline style) sebelum enforce.
- [ ] Hapus penerimaan hash SHA-256 legacy (routes.ts `verifyPassword`): hitung user dengan hash 64 hex, paksa reset bagi yang tidak login 30 hari, lalu hapus cabang.
- [ ] `globalWriteGuard` masih allow-by-default untuk ~187 endpoint tak ter-map (teamspace, hr, loyalty, broadcast, whatsapp, ...); semuanya sudah wajib login dan mayoritas punya guard internal. Petakan per keluarga dengan test sebelum balik ke deny-by-default.
- [ ] Sisa advisory: drizzle-orm (<0.45.2) dan zod (<4.6.6) butuh major/minor besar.

## Security audit 2026-12-04 follow-ups
- [ ] Before updating the server set META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, TIKTOK_WEBHOOK_TOKEN (header X-Webhook-Token), TELEGRAM_WEBHOOK_SECRET (re-run setWebhook with the same secret_token) and the Chatwoot secret; until then those webhooks reject everything.
- [ ] Owner must name the username(s) to reset: no chief0012 row exists in jabnet_workspace_main (bcrypt cost 10).
- [ ] Ask GitHub Support to purge old commit SHAs and refs/pull/*, and rotate every secret that was in the old history.
- [ ] Drop the legacy SHA-256 password path after migration; globalWriteGuard leaves 187 write routes unmapped.
- [ ] Rotate the credentials listed in the audit report that belong to this app (see report).

## WhatsApp broadcast buttons (2026-12-19)
- [ ] Owner: kirim broadcast uji ke HP (teks, gambar saja, gambar + tombol) dan konfirmasi ketiganya tampil di aplikasi WA HP.
- [ ] Jalankan `qa-audit`/`qa-visual` pada halaman template WhatsApp (360/768/1280/1920); belum dilakukan.
- [ ] Hapus setting tak terpakai `mpwa_button_endpoint` dan `wa_default_button_image` dari UI /integrations bila ada.
- [ ] Cek apakah `paru-sukawarga10` dan `stai-sukawarga` (`app/Services/MpwaService.php`, endpoint `/send-button-message`) punya masalah yang sama; belum diverifikasi.

