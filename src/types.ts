export type PageRoute =
  | 'home'
  | 'about'
  | 'contact'
  | 'assistant'
  | 'signin'
  | 'signup'
  | 'dashboard'
  | 'admin';

export type TravelerSegment = 'students' | 'employees' | 'everyone';

export type TransportMode = 'flight' | 'rail' | 'bus' | 'car';

export type TripStatus = 'planned' | 'booked' | 'completed';

export interface SessionUser {
  uid: string;
  fullName: string;
  email: string;
  travelerType: TravelerSegment;
  emailVerified: boolean;
}

export interface AdminUserRecord {
  uid: string;
  fullName: string;
  email: string;
  travelerType: TravelerSegment;
}

export interface TripPlan {
  id: string;
  ownerId: string;
  title: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  transportMode: TransportMode;
  status: TripStatus;
  notes: string;
}

export interface TripDraft {
  title: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  transportMode: TransportMode;
  notes: string;
}

export interface RagSource {
  id: string;
  title: string;
  category: string;
}

export interface RagKnowledgeDoc {
  id: string;
  title: string;
  category: string;
  content: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  ragUsed?: boolean;
  isRelevant?: boolean;
  sources?: RagSource[];
}

export interface ContactInquiry {
  id: string;
  ownerId: string;
  fullName: string;
  email: string;
  travelerType: TravelerSegment;
  subject: string;
  message: string;
}
