# Firestore Security Specification (`travel50X`)

## 1. Data Invariants

1. **Identity Ownership**: Every `/users/{userId}` document may only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId` and `data.uid == request.auth.uid`.
2. **PII Isolation**: User profiles containing `email` and `fullName` do not permit `list` queries and reject any `get` from non-owners.
3. **Trip Ownership & Terminal Lock**: Every `/trips/{tripId}` document must bind `ownerId == request.auth.uid`, enforce valid `YYYY-MM-DD` dates, allowlisted `transportMode` and `status`, and lock updates once `status == 'completed'`.
4. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on write, `createdAt` and `ownerId`/`uid` are immutable on update, and shadow keys are rejected via `hasAll` + `hasOnly`.
5. **Contact Message Scoping**: `/contactMessages/{messageId}` documents are write-once per verified owner (`ownerId == request.auth.uid`) and cannot be read or listed by other users.

## 2. The "Dirty Dozen" Payloads

1. Unauthenticated read on `/users/user123` -> `PERMISSION_DENIED`.
2. Cross-user `get` on `/users/otherUser` by authenticated `userA` -> `PERMISSION_DENIED`.
3. Blank `list` query on `/users` -> `PERMISSION_DENIED`.
4. Unverified email user (`email_verified: false`) creating `/users/userA` -> `PERMISSION_DENIED`.
5. Shadow field (`isAdmin: true`) injected during `/users/userA` create -> `PERMISSION_DENIED`.
6. Client-forged `createdAt` timestamp (not `request.time`) on `/trips/trip1` create -> `PERMISSION_DENIED`.
7. Owner spoofing (`ownerId: "victimUid"`) on `/trips/trip1` create -> `PERMISSION_DENIED`.
8. Oversized path ID (`> 128` chars or invalid characters like `trip$bad`) on `/trips/{tripId}` -> `PERMISSION_DENIED`.
9. Oversized `notes` string (`> 1000` chars) on `/trips/trip1` create or update -> `PERMISSION_DENIED`.
10. Updating a terminal trip (`status == 'completed'`) -> `PERMISSION_DENIED`.
11. Unscoped `list` query on `/trips` without matching `ownerId == request.auth.uid` -> `PERMISSION_DENIED`.
12. Mutating immutable `ownerId` or `createdAt` during `/trips/trip1` update -> `PERMISSION_DENIED`.
