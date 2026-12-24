# Pasar Arjawinangun Firestore Security Specification

## 1. Data Invariants
1. **Master Source of Truth**: Every user account lives at `/users/{userId}` where `userId == request.auth.uid`. Admin privileges come exclusively from `/admins/{uid}` or the bootstrapped verified admin email (`agengdiva@gmail.com` with `email_verified == true`), never from client fields like `role` or `isAdmin`.
2. **PII Isolation**: `/users/{userId}` contains `email` and `phone`, so `get` and `write` are restricted strictly to the owner (`request.auth.uid == userId`) or verified admin; `list` on `/users` is admin-only.
3. **Public Catalog vs Private Transactions**: `/shops`, `/products`, and `/services` are publicly readable catalogs; writes require a verified signed-in owner (or admin) and strict ownership immutability (`ownerId` / `providerId` cannot change).
4. **COD & Single-Skill Integrity**:
   - `/orders` only allows `paymentMethod == 'COD (Bayar di Tempat)'` and non-negative numeric amounts. Terminal statuses (`selesai`, `dibatalkan`) cannot be updated except by admin.
   - `/deliveries` strictly enforces the 6-stage courier workflow (`siap_ambil` → `menuju_toko` → `diambil_toko` → `diantar` → `sudah_sampai` → `dibayar`) and terminal-locks `dibayar` for non-admins.
   - `/services` requires a single `skillCategory` string (never an array).
5. **Kotak Saran & Laporan**: `/feedbacks` lets verified signed-in users create submissions strictly under their own `userId` with initial status `baru`. Only admin can change `status` or `adminNote`.
6. **Account Deletion**: Users can delete their own `/users/{userId}` and `/loyalty/{userId}` records when authenticated as owner.

## 2. Dirty Dozen Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Role Self-Escalation on Create**: Creating `/users/u1` with `{ role: "admin", isAdmin: true }`.
2. **Shadow Field Injection on Shop**: Creating `/shops/s1` with `{ ghostFlag: true }`.
3. **ID Poisoning**: Creating `/products/` with an ID longer than 128 characters or containing spaces/`$`.
4. **Owner Spoofing on Product**: Creating `/products/p1` with `ownerId: "someone-else"`.
5. **Cross-Tenant Order Read**: Reading `/orders/o1` where `resource.data.buyerId != request.auth.uid`.
6. **Unbounded List Scrape on Orders**: Listing `/orders` without `where('buyerId', '==', uid)` by a non-admin.
7. **PII Leak on Users**: Reading `/users/otherUid` by a non-owner, non-admin user.
8. **Courier State Shortcut**: Updating `/deliveries/d1` from `siap_ambil` directly to `dibayar`.
9. **Terminal State Mutation**: Updating `/deliveries/d1` after `status == 'dibayar'` by a non-admin.
10. **Feedback Status Tampering**: Creating `/feedbacks/f1` with `status: "selesai"` or updating `adminNote` as non-admin.
11. **Service Array Skill Injection**: Creating `/services/sv1` with `skillCategory: ["AC", "Listrik"]`.
12. **Client-Spoofed Timestamp**: Creating `/feedbacks/f2` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time`.
