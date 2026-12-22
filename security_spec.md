# Security Specification — PlaySense (真感评测)

## 1. Data Invariants
1. Every document in `users`, `personas`, `reports`, and `calibrations` belongs strictly to one authenticated owner (`uid` / `ownerId == request.auth.uid`).
2. Cross-user reads, lists, updates, and deletes are strictly forbidden. Every `allow list` explicitly evaluates `resource.data.ownerId == request.auth.uid`.
3. All write operations require verified Google accounts (`request.auth.token.email_verified == true`).
4. All document path IDs (`userId`, `personaId`, `reportId`, `calibrationId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
5. `ownerId`, `uid`, and `createdAt` are immutable after creation; `createdAt == request.time` on create, `updatedAt == request.time` on create and update.
6. Every `calibrations` document on create must reference an existing `reports/{reportId}` owned by the same `request.auth.uid` (no orphaned calibration records or cross-tenant references).
7. Every string field is strictly bounded by `.size()` matching `firebase-blueprint.json`, and no shadow/undeclared keys are allowed (`hasAll` + `hasOnly` on create, `diff().affectedKeys().hasOnly(...)` on update).

## 2. Dirty Dozen Malicious Payloads
1. **Unauthenticated read/write**: Calling `create`/`list` on `/personas` without `request.auth`. -> `PERMISSION_DENIED`.
2. **Unverified email write**: `request.auth.token.email_verified == false` attempting to create `/personas`. -> `PERMISSION_DENIED`.
3. **Identity spoofing (create)**: User A submitting `ownerId: "userB"` to `/personas`. -> `PERMISSION_DENIED`.
4. **Shadow field injection (create)**: Adding `{ isAdmin: true }` to `/users/{userA}`. -> `PERMISSION_DENIED`.
5. **Owner reassignment (update)**: User A updating `ownerId` on their own `/reports/{id}` to `"userB"`. -> `PERMISSION_DENIED`.
6. **Immutable timestamp tampering (update)**: Modifying `createdAt` on `/personas/{id}`. -> `PERMISSION_DENIED`.
7. **Client-supplied forged timestamp (create)**: Sending `createdAt: 2020-01-01` instead of `request.time`. -> `PERMISSION_DENIED`.
8. **ID poisoning**: Creating `/personas/<1500-char-junk-id>`. -> `PERMISSION_DENIED`.
9. **Resource exhaustion string**: Sending a 5000-character `name` or `scenarioDescription` exceeding blueprint `maxLength`. -> `PERMISSION_DENIED`.
10. **Value poisoning on update**: Changing `overallScore` on `/reports/{id}` to `"high"` (string) or `999`. -> `PERMISSION_DENIED`.
11. **Orphaned / cross-user calibration**: Creating `/calibrations/{id}` referencing a non-existent or User B's `reportId`. -> `PERMISSION_DENIED`.
12. **Blanket list scraping**: Querying `/reports` without `where('ownerId', '==', uid)`. -> `PERMISSION_DENIED`.
