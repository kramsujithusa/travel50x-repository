import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ALLOWED_TRANSPORT_MODES,
  ALLOWED_TRAVELER_TYPES,
  BLUEPRINT_LIMITS,
  sanitizeText,
} from '../lib/validation';
import type {
  ContactInquiry,
  SessionUser,
  TransportMode,
  TravelerSegment,
  TripPlan,
  TripStatus,
} from '../types';

export async function ensureUserProfile(
  firebaseUser: User,
  preferredSegment?: TravelerSegment,
  preferredFullName?: string
): Promise<SessionUser> {
  const path = `users/${firebaseUser.uid}`;
  const docRef = doc(db, 'users', firebaseUser.uid);

  const fallbackName = sanitizeText(
    preferredFullName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Traveler',
    BLUEPRINT_LIMITS.fullName.max
  );
  const safeEmail = sanitizeText(firebaseUser.email || '', BLUEPRINT_LIMITS.email.max);
  const safeSegment: TravelerSegment =
    preferredSegment && ALLOWED_TRAVELER_TYPES.includes(preferredSegment)
      ? preferredSegment
      : 'everyone';

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as {
        fullName?: string;
        email?: string;
        travelerType?: TravelerSegment;
      };
      const nextName = preferredFullName ? fallbackName : data.fullName || fallbackName;
      const nextSegment = preferredSegment || data.travelerType || 'everyone';

      if (
        (preferredSegment && data.travelerType !== preferredSegment) ||
        (preferredFullName && data.fullName !== fallbackName)
      ) {
        await updateDoc(docRef, {
          fullName: nextName,
          travelerType: nextSegment,
          updatedAt: serverTimestamp(),
        });
      }
      return {
        uid: firebaseUser.uid,
        fullName: nextName,
        email: data.email || safeEmail,
        travelerType: nextSegment,
        emailVerified: firebaseUser.emailVerified,
      };
    }

    if (safeEmail && BLUEPRINT_LIMITS.email.pattern.test(safeEmail)) {
      await setDoc(docRef, {
        uid: firebaseUser.uid,
        fullName: fallbackName,
        email: safeEmail,
        travelerType: safeSegment,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid: firebaseUser.uid,
      fullName: fallbackName,
      email: safeEmail,
      travelerType: safeSegment,
      emailVerified: firebaseUser.emailVerified,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserTravelerType(
  uid: string,
  fullName: string,
  travelerType: TravelerSegment
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: sanitizeText(fullName, BLUEPRINT_LIMITS.fullName.max) || 'Traveler',
      travelerType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToUserTrips(
  uid: string,
  onTrips: (trips: TripPlan[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'trips';
  const tripsQuery = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(50)
  );

  return onSnapshot(
    tripsQuery,
    (snapshot) => {
      const items: TripPlan[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Omit<TripPlan, 'id'>;
        return {
          id: docSnap.id,
          ownerId: data.ownerId,
          title: data.title,
          destination: data.destination,
          departureDate: data.departureDate,
          returnDate: data.returnDate,
          transportMode: data.transportMode,
          status: data.status,
          notes: data.notes,
        };
      });
      items.sort((a, b) => a.departureDate.localeCompare(b.departureDate));
      onTrips(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createTripPlan(
  uid: string,
  input: {
    title: string;
    destination: string;
    departureDate: string;
    returnDate: string;
    transportMode: TransportMode;
    notes: string;
  }
): Promise<void> {
  const path = 'trips';
  const safeMode: TransportMode = ALLOWED_TRANSPORT_MODES.includes(input.transportMode)
    ? input.transportMode
    : 'flight';

  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      title: sanitizeText(input.title, BLUEPRINT_LIMITS.title.max),
      destination: sanitizeText(input.destination, BLUEPRINT_LIMITS.destination.max),
      departureDate: input.departureDate,
      returnDate: input.returnDate,
      transportMode: safeMode,
      status: 'planned',
      notes: sanitizeText(input.notes, BLUEPRINT_LIMITS.notes.max),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTripDetails(
  tripId: string,
  input: {
    title: string;
    destination: string;
    departureDate: string;
    returnDate: string;
    transportMode: TransportMode;
    notes: string;
  }
): Promise<void> {
  const path = `trips/${tripId}`;
  const safeMode: TransportMode = ALLOWED_TRANSPORT_MODES.includes(input.transportMode)
    ? input.transportMode
    : 'flight';

  try {
    await updateDoc(doc(db, 'trips', tripId), {
      title: sanitizeText(input.title, BLUEPRINT_LIMITS.title.max),
      destination: sanitizeText(input.destination, BLUEPRINT_LIMITS.destination.max),
      departureDate: input.departureDate,
      returnDate: input.returnDate,
      transportMode: safeMode,
      notes: sanitizeText(input.notes, BLUEPRINT_LIMITS.notes.max),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTripStatus(tripId: string, status: TripStatus): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await updateDoc(doc(db, 'trips', tripId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTripPlan(tripId: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await deleteDoc(doc(db, 'trips', tripId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitContactInquiry(
  uid: string | null,
  input: {
    fullName: string;
    email: string;
    travelerType: TravelerSegment;
    subject: string;
    message: string;
  }
): Promise<void> {
  const path = 'contactus';
  try {
    await addDoc(collection(db, path), {
      ownerId: uid || 'guest',
      fullName: sanitizeText(input.fullName, BLUEPRINT_LIMITS.fullName.max),
      email: sanitizeText(input.email, BLUEPRINT_LIMITS.email.max),
      travelerType: input.travelerType,
      subject: sanitizeText(input.subject, BLUEPRINT_LIMITS.subject.max),
      message: sanitizeText(input.message, BLUEPRINT_LIMITS.message.max),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserInquiries(
  uid: string,
  onInquiries: (items: ContactInquiry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'contactus';
  const inquiriesQuery = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(50)
  );

  return onSnapshot(
    inquiriesQuery,
    (snapshot) => {
      const items: ContactInquiry[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Omit<ContactInquiry, 'id'>;
        return {
          id: docSnap.id,
          ownerId: data.ownerId,
          fullName: data.fullName,
          email: data.email,
          travelerType: data.travelerType,
          subject: data.subject,
          message: data.message,
        };
      });
      onInquiries(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllUsersAdmin(
  onUsers: (items: { uid: string; fullName: string; email: string; travelerType: TravelerSegment }[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'users';
  const usersQuery = query(collection(db, path), limit(100));

  return onSnapshot(
    usersQuery,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as {
          uid?: string;
          fullName?: string;
          email?: string;
          travelerType?: TravelerSegment;
        };
        return {
          uid: data.uid || docSnap.id,
          fullName: data.fullName || 'Traveler',
          email: data.email || '',
          travelerType: data.travelerType || 'everyone',
        };
      });
      items.sort((a, b) => a.fullName.localeCompare(b.fullName));
      onUsers(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllTripsAdmin(
  onTrips: (trips: TripPlan[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'trips';
  const tripsQuery = query(collection(db, path), limit(100));

  return onSnapshot(
    tripsQuery,
    (snapshot) => {
      const items: TripPlan[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Omit<TripPlan, 'id'>;
        return {
          id: docSnap.id,
          ownerId: data.ownerId,
          title: data.title,
          destination: data.destination,
          departureDate: data.departureDate,
          returnDate: data.returnDate,
          transportMode: data.transportMode,
          status: data.status,
          notes: data.notes,
        };
      });
      items.sort((a, b) => a.departureDate.localeCompare(b.departureDate));
      onTrips(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllInquiriesAdmin(
  onInquiries: (items: ContactInquiry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'contactus';
  const inquiriesQuery = query(collection(db, path), limit(100));

  return onSnapshot(
    inquiriesQuery,
    (snapshot) => {
      const items: ContactInquiry[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Omit<ContactInquiry, 'id'>;
        return {
          id: docSnap.id,
          ownerId: data.ownerId,
          fullName: data.fullName,
          email: data.email,
          travelerType: data.travelerType,
          subject: data.subject,
          message: data.message,
        };
      });
      onInquiries(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function deleteContactInquiryAdmin(messageId: string): Promise<void> {
  const path = `contactus/${messageId}`;
  try {
    await deleteDoc(doc(db, 'contactus', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteUserProfileAdmin(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
