import type { TransportMode, TravelerSegment, TripStatus } from '../types';

export const BLUEPRINT_LIMITS = {
  uid: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  fullName: { min: 1, max: 100 },
  email: { min: 3, max: 160, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  title: { min: 2, max: 120 },
  destination: { min: 2, max: 120 },
  date: { length: 10, pattern: /^\d{4}-\d{2}-\d{2}$/ },
  notes: { min: 0, max: 1000 },
  subject: { min: 1, max: 140 },
  message: { min: 10, max: 2000 },
} as const;

export const ALLOWED_TRAVELER_TYPES: TravelerSegment[] = ['students', 'employees', 'everyone'];
export const ALLOWED_TRANSPORT_MODES: TransportMode[] = ['flight', 'rail', 'bus', 'car'];
export const ALLOWED_TRIP_STATUSES: TripStatus[] = ['planned', 'booked', 'completed'];

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}
