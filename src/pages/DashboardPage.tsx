import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Compass,
  Edit3,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { isAdminUser } from '../lib/admin';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import {
  createTripPlan,
  deleteTripPlan,
  subscribeToUserInquiries,
  subscribeToUserTrips,
  updateTripDetails,
  updateTripStatus,
  updateUserTravelerType,
} from '../services/travelService';
import type {
  ContactInquiry,
  PageRoute,
  SessionUser,
  TransportMode,
  TravelerSegment,
  TripPlan,
  TripStatus,
} from '../types';

interface DashboardPageProps {
  currentUser: SessionUser;
  authReady: boolean;
  onProfileUpdated: (updated: SessionUser) => void;
  onNavigate: (page: PageRoute) => void;
  onSignOut: () => Promise<void>;
}

type DashboardTab = 'trips' | 'itineraries' | 'inquiries' | 'profile';
type StatusFilter = 'all' | TripStatus;

const TRAVELER_LABELS: Record<TravelerSegment, string> = {
  students: 'Student',
  employees: 'Employee',
  everyone: 'Everyday Traveler',
};

const TRANSPORT_LABELS: Record<TransportMode, string> = {
  flight: 'Flight',
  rail: 'Rail',
  bus: 'Bus',
  car: 'Car',
};

const STATUS_LABELS: Record<TripStatus, string> = {
  planned: 'Planned',
  booked: 'Booked',
  completed: 'Completed',
};

const TAB_TITLES: Record<DashboardTab, string> = {
  trips: 'Overview & Trips',
  itineraries: 'Itineraries',
  inquiries: 'Inquiries',
  profile: 'Profile',
};

export function DashboardPage({
  currentUser,
  authReady,
  onProfileUpdated,
  onNavigate,
  onSignOut,
}: DashboardPageProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('trips');

  // Firestore trips state
  const [trips, setTrips] = useState<TripPlan[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');

  // Firestore inquiries state
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(true);
  const [inquiriesError, setInquiriesError] = useState('');

  // Search & status filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Create / Edit Trip modal/drawer inline state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [transportMode, setTransportMode] = useState<TransportMode>('flight');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [savingTrip, setSavingTrip] = useState(false);

  // Profile editor state
  const [profileName, setProfileName] = useState(currentUser.fullName);
  const [profileSegment, setProfileSegment] = useState<TravelerSegment>(currentUser.travelerType);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setProfileName(currentUser.fullName);
    setProfileSegment(currentUser.travelerType);
  }, [currentUser.fullName, currentUser.travelerType]);

  useEffect(() => {
    if (!authReady || !currentUser.uid) return;

    setTripsLoading(true);
    setTripsError('');
    const unsubscribeTrips = subscribeToUserTrips(
      currentUser.uid,
      (items) => {
        setTrips(items);
        setTripsLoading(false);
      },
      (err) => {
        setTripsError(err.message);
        setTripsLoading(false);
      }
    );

    setInquiriesLoading(true);
    setInquiriesError('');
    const unsubscribeInquiries = subscribeToUserInquiries(
      currentUser.uid,
      (items) => {
        setInquiries(items);
        setInquiriesLoading(false);
      },
      (err) => {
        setInquiriesError(err.message);
        setInquiriesLoading(false);
      }
    );

    return () => {
      unsubscribeTrips();
      unsubscribeInquiries();
    };
  }, [authReady, currentUser.uid]);

  const counts = useMemo(() => {
    return {
      total: trips.length,
      planned: trips.filter((t) => t.status === 'planned').length,
      booked: trips.filter((t) => t.status === 'booked').length,
      completed: trips.filter((t) => t.status === 'completed').length,
    };
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const queryLower = searchQuery.trim().toLowerCase();
    return trips.filter((trip) => {
      const matchesStatus = statusFilter === 'all' || trip.status === statusFilter;
      const matchesQuery =
        !queryLower ||
        trip.title.toLowerCase().includes(queryLower) ||
        trip.destination.toLowerCase().includes(queryLower);
      return matchesStatus && matchesQuery;
    });
  }, [trips, searchQuery, statusFilter]);

  const activeItineraries = useMemo(
    () => trips.filter((t) => t.status !== 'completed'),
    [trips]
  );

  const openCreateForm = () => {
    setEditingTripId(null);
    setTitle('');
    setDestination('');
    setDepartureDate('');
    setReturnDate('');
    setTransportMode('flight');
    setNotes('');
    setFormError('');
    setIsFormOpen(true);
    setActiveTab('trips');
  };

  const openEditForm = (trip: TripPlan) => {
    setEditingTripId(trip.id);
    setTitle(trip.title);
    setDestination(trip.destination);
    setDepartureDate(trip.departureDate);
    setReturnDate(trip.returnDate);
    setTransportMode(trip.transportMode);
    setNotes(trip.notes);
    setFormError('');
    setIsFormOpen(true);
    setActiveTab('trips');
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingTripId(null);
    setFormError('');
  };

  const handleSaveTrip = async (event: FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanDest = destination.trim();

    if (
      cleanTitle.length < BLUEPRINT_LIMITS.title.min ||
      cleanTitle.length > BLUEPRINT_LIMITS.title.max
    ) {
      setFormError(
        `Trip title must be between ${BLUEPRINT_LIMITS.title.min} and ${BLUEPRINT_LIMITS.title.max} characters.`
      );
      return;
    }
    if (
      cleanDest.length < BLUEPRINT_LIMITS.destination.min ||
      cleanDest.length > BLUEPRINT_LIMITS.destination.max
    ) {
      setFormError(
        `Destination must be between ${BLUEPRINT_LIMITS.destination.min} and ${BLUEPRINT_LIMITS.destination.max} characters.`
      );
      return;
    }
    if (
      !BLUEPRINT_LIMITS.date.pattern.test(departureDate) ||
      !BLUEPRINT_LIMITS.date.pattern.test(returnDate)
    ) {
      setFormError('Please select valid departure and return dates.');
      return;
    }
    if (returnDate < departureDate) {
      setFormError('Return date cannot be earlier than departure date.');
      return;
    }
    if (notes.trim().length > BLUEPRINT_LIMITS.notes.max) {
      setFormError(`Notes cannot exceed ${BLUEPRINT_LIMITS.notes.max} characters.`);
      return;
    }

    setFormError('');
    setSavingTrip(true);
    try {
      if (editingTripId) {
        await updateTripDetails(editingTripId, {
          title: cleanTitle,
          destination: cleanDest,
          departureDate,
          returnDate,
          transportMode,
          notes: notes.trim(),
        });
      } else {
        await createTripPlan(currentUser.uid, {
          title: cleanTitle,
          destination: cleanDest,
          departureDate,
          returnDate,
          transportMode,
          notes: notes.trim(),
        });
      }
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save trip.');
    } finally {
      setSavingTrip(false);
    }
  };

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = profileName.trim();
    if (!trimmedName || trimmedName.length > BLUEPRINT_LIMITS.fullName.max) {
      setProfileFeedback({
        type: 'error',
        text: `Full name must be 1–${BLUEPRINT_LIMITS.fullName.max} characters.`,
      });
      return;
    }

    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await updateUserTravelerType(currentUser.uid, trimmedName, profileSegment);
      onProfileUpdated({
        ...currentUser,
        fullName: trimmedName,
        travelerType: profileSegment,
      });
      setProfileFeedback({
        type: 'success',
        text: 'Profile saved to Firestore.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const sidebarItems: { id: DashboardTab; label: string; icon: typeof Compass }[] = [
    { id: 'trips', label: 'Overview & Trips', icon: Compass },
    { id: 'itineraries', label: 'Itineraries', icon: Calendar },
    { id: 'inquiries', label: 'Inquiries', icon: Mail },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          {/* Left Workspace Sidebar (240px–260px on desktop) */}
          <aside className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="pb-3 border-b border-slate-200 space-y-0.5">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {currentUser.fullName}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {TRAVELER_LABELS[currentUser.travelerType]} · {currentUser.email}
              </p>
            </div>

            <nav aria-label="Dashboard Sections" className="flex lg:flex-col gap-1 overflow-x-auto">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center gap-2.5 px-3 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="hidden lg:block pt-3 border-t border-slate-200 space-y-1">
              {isAdminUser(currentUser) && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="w-full flex items-center gap-2.5 text-left px-3 min-h-[40px] text-sm font-semibold text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>Admin Dashboard</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="w-full flex items-center gap-2.5 text-left px-3 min-h-[40px] text-sm font-medium text-blue-700 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>AI Travel Assistant</span>
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full text-left px-3 min-h-[40px] text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </aside>

          {/* Main Dashboard Viewport */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* Workspace Top Bar */}
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  travel50X / Dashboard / {TAB_TITLES[activeTab]}
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {TAB_TITLES[activeTab]}
                </h1>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {activeTab === 'inquiries' ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('contact')}
                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>New Inquiry</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={isFormOpen ? closeForm : openCreateForm}
                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>{isFormOpen ? 'Close Form' : 'Plan New Trip'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Real Metrics Strip (derived strictly from live Firestore trips) */}
            {activeTab === 'trips' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Total Trips</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {counts.total}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Planned</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {counts.planned}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Booked</p>
                  <p className="font-display text-2xl font-bold text-blue-700 mt-1 tabular-nums">
                    {counts.booked}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Completed</p>
                  <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                    {counts.completed}
                  </p>
                </div>
              </div>
            )}

            {/* Create / Edit Trip Form */}
            {isFormOpen && activeTab === 'trips' && (
              <form
                onSubmit={handleSaveTrip}
                noValidate
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {editingTripId ? 'Edit Trip Details' : 'Create Digital Trip'}
                  </h2>
                  <button
                    type="button"
                    onClick={closeForm}
                    className="text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="dash-trip-title" className="block text-sm font-medium text-slate-800 mb-1">
                      Trip Title
                    </label>
                    <input
                      id="dash-trip-title"
                      type="text"
                      value={title}
                      maxLength={BLUEPRINT_LIMITS.title.max}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Trip title"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div>
                    <label htmlFor="dash-trip-dest" className="block text-sm font-medium text-slate-800 mb-1">
                      Destination
                    </label>
                    <input
                      id="dash-trip-dest"
                      type="text"
                      value={destination}
                      maxLength={BLUEPRINT_LIMITS.destination.max}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="City or airport"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="dash-trip-depart" className="block text-sm font-medium text-slate-800 mb-1">
                      Departure Date
                    </label>
                    <input
                      id="dash-trip-depart"
                      type="date"
                      value={departureDate}
                      onChange={(e) => setDepartureDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div>
                    <label htmlFor="dash-trip-return" className="block text-sm font-medium text-slate-800 mb-1">
                      Return Date
                    </label>
                    <input
                      id="dash-trip-return"
                      type="date"
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div>
                    <label htmlFor="dash-trip-mode" className="block text-sm font-medium text-slate-800 mb-1">
                      Transport
                    </label>
                    <select
                      id="dash-trip-mode"
                      value={transportMode}
                      onChange={(e) => setTransportMode(e.target.value as TransportMode)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    >
                      <option value="flight">Flight</option>
                      <option value="rail">Rail</option>
                      <option value="bus">Bus</option>
                      <option value="car">Car</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="dash-trip-notes" className="block text-sm font-medium text-slate-800 mb-1">
                    Itinerary Notes
                  </label>
                  <textarea
                    id="dash-trip-notes"
                    rows={3}
                    value={notes}
                    maxLength={BLUEPRINT_LIMITS.notes.max}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Booking confirmation numbers, check-in details, or schedule notes"
                    className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="min-h-[40px] px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingTrip}
                    className="min-h-[40px] px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {savingTrip ? 'Saving...' : editingTripId ? 'Save Changes' : 'Save Trip'}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 1: Overview & Trips */}
            {activeTab === 'trips' && (
              <div className="bg-white border border-slate-200 rounded-xl">
                {/* Search + Filter Toolbar */}
                <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="relative flex-1 max-w-sm">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search trips or destinations"
                      aria-label="Search trips or destinations"
                      className="w-full min-h-[40px] pl-10 pr-3.5 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div
                    role="tablist"
                    aria-label="Filter trips by status"
                    className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
                  >
                    {(['all', 'planned', 'booked', 'completed'] as StatusFilter[]).map((status) => {
                      const active = statusFilter === status;
                      const label = status === 'all' ? 'All' : STATUS_LABELS[status];
                      return (
                        <button
                          key={status}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setStatusFilter(status)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {tripsError && (
                  <div
                    role="alert"
                    className="m-5 flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{tripsError}</span>
                  </div>
                )}

                {tripsLoading ? (
                  <div className="divide-y divide-slate-200" aria-label="Loading trips">
                    {[1, 2, 3].map((row) => (
                      <div key={row} className="p-5 flex items-center justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div className="h-4 w-48 bg-slate-200 rounded animate-pulse" />
                          <div className="h-3 w-72 bg-slate-100 rounded animate-pulse" />
                        </div>
                        <div className="h-9 w-24 bg-slate-100 rounded-lg animate-pulse" />
                      </div>
                    ))}
                  </div>
                ) : trips.length === 0 ? (
                  <div className="py-14 px-6 text-center space-y-4">
                    <Compass className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
                    <div className="space-y-1.5">
                      <h2 className="font-display text-lg font-semibold text-slate-900">
                        No trips planned yet
                      </h2>
                      <p className="text-sm text-slate-600 max-w-md mx-auto">
                        Your scheduled trips, transport details, and itinerary notes will appear here as soon as you create your first trip.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Plan First Trip</span>
                    </button>
                  </div>
                ) : filteredTrips.length === 0 ? (
                  <div className="py-12 px-6 text-center space-y-3">
                    <p className="text-sm font-medium text-slate-900">
                      No trips match your current filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                      }}
                      className="text-sm font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4 cursor-pointer"
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {filteredTrips.map((trip) => (
                      <div
                        key={trip.id}
                        className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900">
                            {trip.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-500 tabular-nums">
                            {trip.destination} · {trip.departureDate} to {trip.returnDate} ·{' '}
                            {TRANSPORT_LABELS[trip.transportMode]} · Status:{' '}
                            <span
                              className={`font-medium ${
                                trip.status === 'completed'
                                  ? 'text-emerald-700'
                                  : trip.status === 'booked'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {STATUS_LABELS[trip.status]}
                            </span>
                          </p>
                          {trip.notes && (
                            <p className="text-sm text-slate-700 pt-1">{trip.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {trip.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => openEditForm(trip)}
                              className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          )}
                          {trip.status === 'planned' && (
                            <button
                              type="button"
                              onClick={() => void updateTripStatus(trip.id, 'booked')}
                              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Mark Booked
                            </button>
                          )}
                          {trip.status === 'booked' && (
                            <button
                              type="button"
                              onClick={() => void updateTripStatus(trip.id, 'completed')}
                              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Mark Completed
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete ${trip.title}`}
                            onClick={() => void deleteTripPlan(trip.id)}
                            className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Itineraries Timeline */}
            {activeTab === 'itineraries' && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
                <div className="border-b border-slate-200 pb-4">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Active Travel Timeline
                  </h2>
                  <p className="text-sm text-slate-600">
                    Upcoming planned and booked trips sorted chronologically by departure date.
                  </p>
                </div>

                {tripsLoading ? (
                  <p className="text-sm text-slate-600 py-6">Loading itinerary timeline...</p>
                ) : activeItineraries.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <Calendar className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-900">
                      No upcoming itineraries
                    </p>
                    <p className="text-sm text-slate-600 max-w-md mx-auto">
                      Add a trip with planned or booked status to view your chronological itinerary here.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Plan New Trip</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                    {activeItineraries.map((trip, index) => (
                      <div
                        key={trip.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <p className="text-xs font-mono text-slate-500 tabular-nums">
                            {String(index + 1).padStart(2, '0')}. {trip.departureDate} → {trip.returnDate}
                          </p>
                          <h3 className="font-display text-base font-semibold text-slate-900">
                            {trip.title} — {trip.destination}
                          </h3>
                          <p className="text-sm text-slate-600">
                            {TRANSPORT_LABELS[trip.transportMode]} · {STATUS_LABELS[trip.status]}
                          </p>
                          {trip.notes && (
                            <p className="text-sm text-slate-700 pt-1">{trip.notes}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditForm(trip)}
                          className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Edit Itinerary
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Contact Us Inquiries */}
            {activeTab === 'inquiries' && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
                <div className="border-b border-slate-200 pb-4">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Your Submitted Inquiries
                  </h2>
                  <p className="text-sm text-slate-600">
                    Messages you submitted through the Contact Us form stored in Firestore.
                  </p>
                </div>

                {inquiriesError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{inquiriesError}</span>
                  </div>
                )}

                {inquiriesLoading ? (
                  <p className="text-sm text-slate-600 py-6">Loading your inquiries...</p>
                ) : inquiries.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <Mail className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-900">
                      No inquiries submitted yet
                    </p>
                    <p className="text-sm text-slate-600 max-w-md mx-auto">
                      Questions sent via the Contact Us page while signed in will appear here.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('contact')}
                      className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                    >
                      Go to Contact Us
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                    {inquiries.map((item) => (
                      <div key={item.id} className="p-5 space-y-1.5">
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          {item.subject}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {item.fullName} · {item.email} · {TRAVELER_LABELS[item.travelerType]}
                        </p>
                        <p className="text-sm text-slate-700 pt-1">{item.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: Profile Settings */}
            {activeTab === 'profile' && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 max-w-xl space-y-5">
                <div className="border-b border-slate-200 pb-4">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Account Profile
                  </h2>
                  <p className="text-sm text-slate-600">
                    Update how your name and traveler profile are stored in Firestore.
                  </p>
                </div>

                {profileFeedback && (
                  <div
                    role="status"
                    className={`flex items-start gap-2.5 p-3.5 text-sm rounded-lg border ${
                      profileFeedback.type === 'success'
                        ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                        : 'text-red-800 bg-red-50 border-red-200'
                    }`}
                  >
                    {profileFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span>{profileFeedback.text}</span>
                  </div>
                )}

                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div>
                    <label htmlFor="profile-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={profileName}
                      maxLength={BLUEPRINT_LIMITS.fullName.max}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-email" className="block text-sm font-medium text-slate-800 mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={currentUser.email}
                      disabled
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-500 bg-slate-100 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-segment" className="block text-sm font-medium text-slate-800 mb-1.5">
                      Traveler Category
                    </label>
                    <select
                      id="profile-segment"
                      value={profileSegment}
                      onChange={(e) => setProfileSegment(e.target.value as TravelerSegment)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    >
                      <option value="students">Student</option>
                      <option value="employees">Employee</option>
                      <option value="everyone">Everyday Traveler</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
