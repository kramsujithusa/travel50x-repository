# Firestore Security Specification (`travel50X`)

## 1. Data Invariants

1. **Identity Ownership**: Every `/users/{userId}` document may only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId` and `data.uid == request.auth.uid`, or viewed/managed by the verified administrator (`ramsujithkandula8177@gmail.com` with `email_verified == true`).
2. **PII Isolation**: Non-admin users cannot execute `list` queries on `/users` and are rejected on cross-user `get` reads. Only the verified administrator can list `/users` for administration.
3. **Trip Ownership & Terminal Lock**: Every `/trips/{tripId}` document must bind `ownerId == request.auth.uid` on create, enforce valid `YYYY-MM-DD` dates, allowlisted `transportMode` and `status`, and lock updates once `status == 'completed'` unless overridden by `isAdmin()`.
4. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on write, `createdAt` and `ownerId`/`uid` are immutable on update, and shadow keys are rejected via `hasAll` + `hasOnly`.
5. **Contact Message Scoping**: `/contactus/{messageId}` documents are write-once (`allow update: if false`) for guests or signed-in users, readable only by their owner or `isAdmin()`, and deletable only by `isAdmin()`.
6. **Spoof-Proof Admin Gate**: `isAdmin()` strictly requires `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'ramsujithkandula8177@gmail.com'`.

## 2. The "Dirty Dozen" Payloads

1. Unauthenticated read on `/users/user123` -> `PERMISSION_DENIED`.
2. Cross-user `get` on `/users/otherUser` by non-admin `userA` -> `PERMISSION_DENIED`.
3. `list` query on `/users` by non-admin `userA` -> `PERMISSION_DENIED`.
4. Spoofed admin email with `email_verified: false` reading `/users` or `/contactus` -> `PERMISSION_DENIED`.
5. Shadow field (`isAdmin: true`) injected during `/users/userA` create -> `PERMISSION_DENIED`.
6. Client-forged `createdAt` timestamp (not `request.time`) on `/trips/trip1` create -> `PERMISSION_DENIED`.
7. Owner spoofing (`ownerId: "victimUid"`) on `/trips/trip1` create -> `PERMISSION_DENIED`.
8. Oversized path ID (`> 128` chars or invalid characters like `trip$bad`) on `/trips/{tripId}` -> `PERMISSION_DENIED`.
9. Oversized `notes` string (`> 1000` chars) on `/trips/trip1` create or update -> `PERMISSION_DENIED`.
10. Non-admin updating a terminal trip (`status == 'completed'`) -> `PERMISSION_DENIED`.
11. Non-admin unscoped `list` query on `/trips` without matching `ownerId == request.auth.uid` -> `PERMISSION_DENIED`.
12. Non-admin deleting a `/contactus/{messageId}` inquiry -> `PERMISSION_DENIED`.
