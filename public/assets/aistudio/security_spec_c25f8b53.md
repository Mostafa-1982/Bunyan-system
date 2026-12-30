# Security Specification: Sharjah Plots Firestore ABAC

## 1. Data Invariants
1. **User Identity Isolation & Verified Email Gate:** All plot records and user preferences are scoped under `/users/{userId}/...` where `request.auth.uid == userId` AND `request.auth.token.email_verified == true`. No user can read, list, create, update, or delete another user's plot or settings data, and no client-side admin role bypass exists.
2. **Immutable Ownership & Identity Keys:** On `Plot`, `userId`, `id`, and `createdAt` are immutable upon update, enforced alongside `affectedKeys().hasOnly(...)`.
3. **Idempotent Document IDs:** All path variables `{userId}` and `{plotId}` must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`) with a maximum length of 128 characters to prevent path traversal or Denial-of-Wallet attacks. Settings document ID is restricted to `preferences`.
4. **Field Boundaries, Coordinate Bounds & Classification:** All string fields enforce `.size() <= MAX`. Latitudes must be between `22.0` and `26.5`, longitudes between `51.0` and `57.0` (excluding `(0, 0)`), and `classification` must be explicitly `'cadastral_plot'` or `'community_centroid'` (`'search_failure'` is never persisted with coordinates).
5. **No Blanket Reads:** Listing is strictly scoped to `/users/{userId}/plots`, `/users/{userId}/municipalityReferencePoints`, and `/users/{userId}/coordinateChangeLog` for the verified owner, and `/test/connection` allows single-document `get` only (`list` and `write` denied).
6. **Default-Deny Catch-All:** Any unmatched collections or documents in the root are blocked with `allow read, write: if false;`.
7. **Append-Only Coordinate Audit Trail (`coordinateChangeLog`):** Updates and deletes on `/users/{userId}/coordinateChangeLog/{logId}` are explicitly forbidden (`allow update, delete: if false;`), and creates require verified owner authentication plus strict WGS84 bounds on both `previous` and `new` coordinates. Reverts append a new log entry with `actionType: 'revert'` without deleting history.
8. **Municipality Reference Isolation:** `/users/{userId}/municipalityReferencePoints/{refId}` restricts `refId` strictly to the 9 canonical municipality reference IDs and prevents any user override from replacing parcel coordinates or impersonating official cadastral authority (`sourceStatus == 'google_maps_link_matched'`).

## 2. The "Dirty Dozen" Malicious Payloads

1. **Payload 1 (Ghost Field / Shadow Field Injection):**
   ```json
   {
     "id": "plot-123",
     "plotNumber": "783",
     "municipality": "الشارقة",
     "community": "المعامير",
     "lat": 25.27,
     "lng": 55.69,
     "userId": "attacker-uid",
     "createdAt": "2026-11-01T00:00:00Z",
     "updatedAt": "2026-11-01T00:00:00Z",
     "isAdmin": true
   }
   ```
   *Expected:* REJECTED by strict key whitelist (`data.keys().hasOnly(...)`).

2. **Payload 2 (Cross-User Write Attack):**
   Attempt by `userA` to write into `/users/victimB/plots/plot-1` with `userId: "victimB"`.
   *Expected:* PERMISSION_DENIED because `request.auth.uid != userId`.

3. **Payload 3 (Identity Spoofing in Document Body):**
   `userA` writes to `/users/userA/plots/plot-1` with `userId: "victimB"`.
   *Expected:* PERMISSION_DENIED because `data.userId != request.auth.uid`.

4. **Payload 4 (Owner Tampering on Update):**
   `userA` updates existing plot and attempts to reassign `userId: "userC"`.
   *Expected:* PERMISSION_DENIED because `incoming().userId == existing().userId` is violated.

5. **Payload 5 (Path Traversal / ID Poisoning):**
   Attempt to write to `/users/userA/plots/../../evil-doc` or a 2KB string document ID.
   *Expected:* PERMISSION_DENIED by `isValidId(plotId)`.

6. **Payload 6 (Oversized Contractor Note Denial-of-Wallet):**
   Attempt to write `contractorNotes` of length 50,000 characters.
   *Expected:* PERMISSION_DENIED by `contractorNotes.size() <= 1000`.

7. **Payload 7 (Unauthenticated Read Attempt):**
   Unauthenticated user sends `get` request to `/users/userA/plots/plot-1`.
   *Expected:* PERMISSION_DENIED by `isSignedIn()`.

8. **Payload 8 (Coordinate Out-of-Bounds Poisoning):**
   Attempt to store latitude `999.9` or string `"not_a_number"`.
   *Expected:* PERMISSION_DENIED by coordinate numeric and geographic range guards.

9. **Payload 9 (Settings Hijacking with Arbitrary Language):**
   Attempt to write `language: "sql-injection-attack"` or `theme: "malicious"`.
   *Expected:* PERMISSION_DENIED by enum validation `['ar', 'en']` and `['light', 'dark']`.

10. **Payload 10 (Direct Modification of Catch-All / Root Collection):**
    Attempt to create document in `/plots/hack` or `/admins/hack`.
    *Expected:* PERMISSION_DENIED by default deny-all root rule `match /{document=**} { allow read, write: if false; }`.

11. **Payload 11 (Unauthenticated List Query Scraping):**
    Querying `/users/{userId}/plots` without authentication token.
    *Expected:* PERMISSION_DENIED.

12. **Payload 12 (Missing Required Keys on Create):**
    Attempt to create a plot document omitting `plotNumber` or `municipality`.
    *Expected:* PERMISSION_DENIED by `hasAll(...)` check.
