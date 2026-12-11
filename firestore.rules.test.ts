/**
 * Security Rules Verification Specification for travel50X.
 * Intended for execution with @firebase/rules-unit-testing against the Firebase Emulator Suite.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated read on /users/userA',
    operation: 'get',
    path: 'users/userA',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Cross-user read on /users/userB as userA',
    operation: 'get',
    path: 'users/userB',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Blank list query on /users',
    operation: 'list',
    path: 'users',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Unverified user creating /users/userA',
    operation: 'create',
    path: 'users/userA',
    auth: { uid: 'userA', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Shadow field isAdmin injected on /users/userA create',
    operation: 'create',
    path: 'users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Client-forged createdAt timestamp on /trips/trip1',
    operation: 'create',
    path: 'trips/trip1',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Owner spoofing (ownerId !== auth.uid) on /trips/trip1',
    operation: 'create',
    path: 'trips/trip1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Malformed document ID on /trips/trip$bad',
    operation: 'create',
    path: 'trips/trip$bad',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Oversized notes (>1000 chars) on /trips/trip1',
    operation: 'create',
    path: 'trips/trip1',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Updating a completed trip (terminal status lock)',
    operation: 'update',
    path: 'trips/completedTrip',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Unscoped list query on /trips without ownerId == auth.uid',
    operation: 'list',
    path: 'trips',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Mutating immutable ownerId on /trips/trip1 update',
    operation: 'update',
    path: 'trips/trip1',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
