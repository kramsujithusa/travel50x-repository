import type { SessionUser } from '../types';

export const ADMIN_EMAIL = 'ramsujithkandula8177@gmail.com';

export function isAdminUser(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  return (
    user.emailVerified === true &&
    user.email.trim().toLowerCase() === ADMIN_EMAIL
  );
}
