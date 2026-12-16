# Security Specification — Ministério Reavivamento – Cura e Libertação

## 1. Data Invariants
1. **Default Deny**: All unmatched paths in Firestore default to `allow read, write: if false;`.
2. **PII Isolation on Prayer Requests (`/prayer_requests/{requestId}`)**: Visitors may submit prayer requests (`create` only with `status == 'pending'`, `consentAccepted == true`, `createdAt == request.time`), but `get`, `list`, `update`, and `delete` are strictly restricted to verified administrators (`isAdmin()`).
3. **Moderated Testimonies (`/testimonies/{testimonyId}`)**: Visitors may submit testimonies (`create` only with `status == 'pending'`, `createdAt == request.time`). Public `get` and `list` MUST only return documents where `resource.data.status == 'approved'`. Only verified administrators can read pending/rejected testimonies or approve/reject/delete them.
4. **Verified Admin Gate (`isAdmin()`)**: Requires `request.auth != null && request.auth.token.email_verified == true` AND either the bootstrapped admin email (`carthagemauricio@gmail.com`) or existence of `/admins/$(request.auth.uid)`.
5. **Path ID & Payload Boundary Guards**: All single-document operations validate `isValidId(docId)` (`^[a-zA-Z0-9_-]+$`, `<= 128`), enforce `keys().hasAll(...)` and `keys().hasOnly(...)` on create, validate every string length and field type via standalone `isValid*()` helpers on both `create` and `update`, and preserve immutable `createdAt` and server `request.time`.
6. **Public Institutional Content**: `/site_content`, `/ministries`, `/church_schedules`, `/announcements`, `/sermons`, and `/events` are readable by website visitors (`get` and `list` only where published/valid) and writable exclusively by verified administrators.
7. **Digital Library & Stored PDFs (`/books/{bookId}`, `/book_files/{fileId}`, `/book_files/{fileId}/chunks/{chunkId}`)**: Visitors can only read published books (`isPublished == true`) and PDF file chunks whose parent `/book_files/{fileId}` has `isPublished == true`. Only verified administrators can upload, edit, publish, unpublish, or delete books and file chunks.
8. **Original Media Assets (`/media_assets/{assetId}`, `/media_assets/{assetId}/chunks/{chunkId}`)**: Visitors and church members can only read published image metadata (`status == 'published'` / `isPublished == true`) and image binary chunks whose parent `/media_assets/{assetId}` has `isPublished == true`. Draft (`draft`) and archived (`archived`) images remain strictly hidden from non-admins. Any verified administrator (`isAdmin()`) can read, upload, edit, replace, publish, unpublish, archive, or delete all media assets, including those created by other authorized content managers.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/prayer_requests/req_1`**: Visitor attempts `get` on confidential prayer request -> DENIED (`!isAdmin()`).
2. **Unauthenticated list of `/prayer_requests`**: Visitor attempts `list` query on `prayer_requests` -> DENIED (`!isAdmin()`).
3. **Unauthenticated list of pending `/testimonies`**: Visitor queries `testimonies` without `where('status', '==', 'approved')` -> DENIED (`resource.data.status != 'approved'`).
4. **Self-approved testimony creation**: Visitor creates `/testimonies/t_1` with `{ status: 'approved', ... }` -> DENIED (`incoming().status == 'pending'`).
5. **Prayer request without privacy consent**: Visitor creates `/prayer_requests/req_2` with `{ consentAccepted: false, ... }` -> DENIED (`consentAccepted == true`).
6. **Spoofed timestamp on prayer request**: Visitor creates `/prayer_requests/req_3` with `{ createdAt: "2020-01-01T00:00:00Z" }` instead of `request.time` -> DENIED (`createdAt == request.time`).
7. **Shadow ghost field injection on testimony**: Visitor creates `/testimonies/t_2` with extra field `isAdminVerified: true` -> DENIED (`keys().hasOnly(...)`).
8. **Unverified email claiming bootstrapped admin**: Signed-in user with `email: "carthagemauricio@gmail.com"` and `email_verified: false` writes to `/site_content/main` -> DENIED (`email_verified == true`).
9. **Non-admin privilege escalation**: Normal signed-in user writes to `/admins/{uid}` -> DENIED (`!isSuperAdmin()`).
10. **ID poisoning attack**: Request targets `/ministries/` + 500-char invalid ID containing `$` or `/` -> DENIED (`isValidId()`).
11. **Denial-of-Wallet oversized string**: Visitor submits `/prayer_requests/req_4` with `requestText` > 3000 chars -> DENIED (`requestText.size() <= 3000`).
12. **Public write to sermons**: Non-admin user attempts to create or update `/sermons/s_1` -> DENIED (`!isAdmin()`).
