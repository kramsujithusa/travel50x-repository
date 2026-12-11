import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Compass,
  LayoutDashboard,
  Mail,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { isAdminUser } from '../lib/admin';
import {
  deleteContactInquiryAdmin,
  deleteTripPlan,
  deleteUserProfileAdmin,
  subscribeToAllInquiriesAdmin,
  subscribeToAllTripsAdmin,
  subscribeToAllUsersAdmin,
  updateTripStatus,
  updateUserTravelerType,
} from '../services/travelService';
import type {
  AdminUserRecord,
  ContactInquiry,
  PageRoute,
  SessionUser,
  TransportMode,
  TravelerSegment,
  TripPlan,
  TripStatus,
} from '../types';

interface AdminDashboardPageProps {
  currentUser: SessionUser;
  authReady: boolean;
  onNavigate: (page: PageRoute) => void;
  onSignOut: () => Promise<void>;
}

type AdminTab = 'trips' | 'users' | 'inquiries';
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

const TAB_TITLES: Record<AdminTab, string> = {
  trips: 'All Trips',
  users: 'Registered Users',
  inquiries: 'Contact Inquiries',
};

function formatPermissionNotice(rawError: string): string {
  if (rawError.toLowerCase().includes('permission') || rawError.toLowerCase().includes('insufficient')) {
    return 'Firestore denied admin list access. Ensure the latest firestore.rules are deployed and you are signed in with your verified administrator email.';
  }
  return rawError;
}

export function AdminDashboardPage({
  currentUser,
  authReady,
  onNavigate,
  onSignOut,
}: AdminDashboardPageProps) {
  const authorized = isAdminUser(currentUser);

  const [activeTab, setActiveTab] = useState<AdminTab>('trips');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');

  const [trips, setTrips] = useState<TripPlan[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [tripsError, setTripsError] = useState('');

  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(true);
  const [inquiriesError, setInquiriesError] = useState('');

  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!authReady || !authorized) return;

    setUsersLoading(true);
    setUsersError('');
    const unsubUsers = subscribeToAllUsersAdmin(
      (items) => {
        setUsers(items);
        setUsersLoading(false);
      },
      (err) => {
        setUsersError(formatPermissionNotice(err.message));
        setUsersLoading(false);
      }
    );

    setTripsLoading(true);
    setTripsError('');
    const unsubTrips = subscribeToAllTripsAdmin(
      (items) => {
        setTrips(items);
        setTripsLoading(false);
      },
      (err) => {
        setTripsError(formatPermissionNotice(err.message));
        setTripsLoading(false);
      }
    );

    setInquiriesLoading(true);
    setInquiriesError('');
    const unsubInquiries = subscribeToAllInquiriesAdmin(
      (items) => {
        setInquiries(items);
        setInquiriesLoading(false);
      },
      (err) => {
        setInquiriesError(formatPermissionNotice(err.message));
        setInquiriesLoading(false);
      }
    );

    return () => {
      unsubUsers();
      unsubTrips();
      unsubInquiries();
    };
  }, [authReady, authorized]);

  const userLookup = useMemo(() => {
    const map = new Map<string, AdminUserRecord>();
    for (const u of users) {
      map.set(u.uid, u);
    }
    return map;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trips.filter((trip) => {
      const owner = userLookup.get(trip.ownerId);
      const matchesStatus = statusFilter === 'all' || trip.status === statusFilter;
      const matchesQuery =
        !q ||
        trip.title.toLowerCase().includes(q) ||
        trip.destination.toLowerCase().includes(q) ||
        trip.ownerId.toLowerCase().includes(q) ||
        (owner?.email.toLowerCase().includes(q) ?? false) ||
        (owner?.fullName.toLowerCase().includes(q) ?? false);
      return matchesStatus && matchesQuery;
    });
  }, [trips, statusFilter, searchQuery, userLookup]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return inquiries;
    return inquiries.filter(
      (item) =>
        item.fullName.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
    );
  }, [inquiries, searchQuery]);

  const activeTripCount = useMemo(
    () => trips.filter((t) => t.status === 'planned' || t.status === 'booked').length,
    [trips]
  );

  if (!authorized) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Administrator Access Restricted
        </h1>
        <p className="text-sm text-slate-600">
          This workspace is reserved strictly for the travel50X project administrator.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
        >
          Return to My Dashboard
        </button>
      </section>
    );
  }

  const sidebarItems: { id: AdminTab; label: string; icon: typeof Compass; count: number }[] = [
    { id: 'trips', label: 'All Trips', icon: Compass, count: trips.length },
    { id: 'users', label: 'Users', icon: Users, count: users.length },
    { id: 'inquiries', label: 'Inquiries', icon: Mail, count: inquiries.length },
  ];

  const handleStatusChange = async (tripId: string, nextStatus: TripStatus) => {
    setActionError('');
    try {
      await updateTripStatus(tripId, nextStatus);
    } catch (err) {
      setActionError(err instanceof Error ? formatPermissionNotice(err.message) : 'Failed to update trip status.');
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    setActionError('');
    try {
      await deleteTripPlan(tripId);
    } catch (err) {
      setActionError(err instanceof Error ? formatPermissionNotice(err.message) : 'Failed to delete trip.');
    }
  };

  const handleSegmentUpdate = async (user: AdminUserRecord, nextSegment: TravelerSegment) => {
    setActionError('');
    try {
      await updateUserTravelerType(user.uid, user.fullName, nextSegment);
    } catch (err) {
      setActionError(err instanceof Error ? formatPermissionNotice(err.message) : 'Failed to update user segment.');
    }
  };

  const handleDeleteUser = async (uid: string) => {
    if (uid === currentUser.uid) return;
    setActionError('');
    try {
      await deleteUserProfileAdmin(uid);
    } catch (err) {
      setActionError(err instanceof Error ? formatPermissionNotice(err.message) : 'Failed to delete user profile.');
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    setActionError('');
    try {
      await deleteContactInquiryAdmin(id);
    } catch (err) {
      setActionError(err instanceof Error ? formatPermissionNotice(err.message) : 'Failed to delete inquiry.');
    }
  };

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          {/* Left Admin Sidebar */}
          <aside className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="pb-3 border-b border-slate-200 space-y-1">
              <div className="flex items-center gap-2 text-blue-700">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wide">Owner Admin</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 truncate">
                {currentUser.fullName}
              </p>
              <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
            </div>

            <nav aria-label="Admin Sections" className="flex lg:flex-col gap-1 overflow-x-auto">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSearchQuery('');
                      setActionError('');
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center justify-between gap-2.5 px-3 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-xs font-mono tabular-nums opacity-75">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="hidden lg:block pt-3 border-t border-slate-200 space-y-1">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="w-full flex items-center gap-2.5 text-left px-3 min-h-[40px] text-sm font-medium text-blue-700 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>My Travel Dashboard</span>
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

          {/* Main Admin Viewport */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  travel50X / Admin / {TAB_TITLES[activeTab]}
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  Admin Console — {TAB_TITLES[activeTab]}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="lg:hidden inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg cursor-pointer self-start"
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                <span>My Dashboard</span>
              </button>
            </div>

            {/* Live KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-slate-500">Registered Users</p>
                <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {users.length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-slate-500">Total Trips</p>
                <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {trips.length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-slate-500">Active / Booked</p>
                <p className="font-display text-2xl font-bold text-blue-700 mt-1 tabular-nums">
                  {activeTripCount}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-slate-500">Contact Inquiries</p>
                <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {inquiries.length}
                </p>
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
              >
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            )}

            {/* Main List Card */}
            <div className="bg-white border border-slate-200 rounded-xl">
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
                    placeholder={`Search ${TAB_TITLES[activeTab].toLowerCase()}`}
                    aria-label={`Search ${TAB_TITLES[activeTab].toLowerCase()}`}
                    className="w-full min-h-[40px] pl-10 pr-3.5 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                {activeTab === 'trips' && (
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
                )}
              </div>

              {/* TAB 1: ALL TRIPS */}
              {activeTab === 'trips' && (
                <div>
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
                    <p className="p-6 text-sm text-slate-600">Loading trips across travel50X...</p>
                  ) : filteredTrips.length === 0 ? (
                    <div className="py-12 px-6 text-center text-sm text-slate-600">
                      {trips.length === 0 ? 'No trips recorded yet.' : 'No trips match your filter.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {filteredTrips.map((trip) => {
                        const owner = userLookup.get(trip.ownerId);
                        return (
                          <div
                            key={trip.id}
                            className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                          >
                            <div className="space-y-1 min-w-0">
                              <h2 className="font-display text-base font-semibold text-slate-900">
                                {trip.title}
                              </h2>
                              <p className="text-xs sm:text-sm text-slate-500 tabular-nums">
                                {trip.destination} · {trip.departureDate} to {trip.returnDate} ·{' '}
                                {TRANSPORT_LABELS[trip.transportMode]}
                              </p>
                              <p className="text-xs text-slate-500">
                                Owner: {owner ? `${owner.fullName} (${owner.email})` : trip.ownerId}
                              </p>
                              {trip.notes && (
                                <p className="text-sm text-slate-700 pt-1">{trip.notes}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <label className="sr-only" htmlFor={`admin-trip-status-${trip.id}`}>
                                Status for {trip.title}
                              </label>
                              <select
                                id={`admin-trip-status-${trip.id}`}
                                value={trip.status}
                                onChange={(e) =>
                                  void handleStatusChange(trip.id, e.target.value as TripStatus)
                                }
                                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                              >
                                <option value="planned">Planned</option>
                                <option value="booked">Booked</option>
                                <option value="completed">Completed</option>
                              </select>
                              <button
                                type="button"
                                aria-label={`Delete ${trip.title}`}
                                onClick={() => void handleDeleteTrip(trip.id)}
                                className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: REGISTERED USERS */}
              {activeTab === 'users' && (
                <div>
                  {usersError && (
                    <div
                      role="alert"
                      className="m-5 flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                    >
                      <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{usersError}</span>
                    </div>
                  )}

                  {usersLoading ? (
                    <p className="p-6 text-sm text-slate-600">Loading registered users...</p>
                  ) : filteredUsers.length === 0 ? (
                    <div className="py-12 px-6 text-center text-sm text-slate-600">
                      {users.length === 0 ? 'No user profiles recorded yet.' : 'No users match your search.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {filteredUsers.map((user) => {
                        const isSelf = user.uid === currentUser.uid;
                        return (
                          <div
                            key={user.uid}
                            className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                          >
                            <div className="space-y-1 min-w-0">
                              <h2 className="font-display text-base font-semibold text-slate-900">
                                {user.fullName}{' '}
                                {isSelf && (
                                  <span className="text-xs font-medium text-blue-700">(You)</span>
                                )}
                              </h2>
                              <p className="text-xs sm:text-sm text-slate-600">
                                {user.email} · {TRAVELER_LABELS[user.travelerType]}
                              </p>
                              <p className="text-xs font-mono text-slate-400 truncate">
                                UID: {user.uid}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <label className="sr-only" htmlFor={`admin-user-seg-${user.uid}`}>
                                Traveler type for {user.fullName}
                              </label>
                              <select
                                id={`admin-user-seg-${user.uid}`}
                                value={user.travelerType}
                                onChange={(e) =>
                                  void handleSegmentUpdate(user, e.target.value as TravelerSegment)
                                }
                                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                              >
                                <option value="students">Student</option>
                                <option value="employees">Employee</option>
                                <option value="everyone">Everyday Traveler</option>
                              </select>
                              {!isSelf && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${user.fullName}`}
                                  onClick={() => void handleDeleteUser(user.uid)}
                                  className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: CONTACT INQUIRIES */}
              {activeTab === 'inquiries' && (
                <div>
                  {inquiriesError && (
                    <div
                      role="alert"
                      className="m-5 flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                    >
                      <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{inquiriesError}</span>
                    </div>
                  )}

                  {inquiriesLoading ? (
                    <p className="p-6 text-sm text-slate-600">Loading contact inquiries...</p>
                  ) : filteredInquiries.length === 0 ? (
                    <div className="py-12 px-6 text-center text-sm text-slate-600">
                      {inquiries.length === 0 ? 'No inquiries submitted yet.' : 'No inquiries match your search.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {filteredInquiries.map((item) => (
                        <div
                          key={item.id}
                          className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <h2 className="font-display text-base font-semibold text-slate-900">
                              {item.subject}
                            </h2>
                            <p className="text-xs text-slate-500">
                              {item.fullName} · {item.email} · {TRAVELER_LABELS[item.travelerType]} · Source:{' '}
                              {item.ownerId === 'guest' ? 'Guest visitor' : item.ownerId}
                            </p>
                            <p className="text-sm text-slate-700 pt-1">{item.message}</p>
                          </div>

                          <button
                            type="button"
                            aria-label={`Delete inquiry ${item.subject}`}
                            onClick={() => void handleDeleteInquiry(item.id)}
                            className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
