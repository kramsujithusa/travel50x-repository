import { useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { ContactForm } from '../components/ContactForm';
import { MediaFrame } from '../components/MediaFrame';
import type { PageRoute, SessionUser, TravelerSegment } from '../types';

interface HomePageProps {
  onNavigate: (page: PageRoute) => void;
  currentUser: SessionUser | null;
}

const AUDIENCE_DETAILS: Record<
  TravelerSegment,
  {
    label: string;
    heading: string;
    summary: string;
    points: string[];
  }
> = {
  students: {
    label: 'Students',
    heading: 'Academic breaks, study abroad, and group trips handled in one place.',
    summary:
      'Skip off-campus agency visits between lectures. Search student-friendly routes, book tickets directly, and share live itineraries with classmates.',
    points: [
      'Book rail, flight, and hostel stays directly from mobile',
      'Share one live trip schedule with study or travel companions',
      'Access tickets and check-in details offline on arrival',
    ],
  },
  employees: {
    label: 'Employees',
    heading: 'Business travel booked and adjusted without waiting on an agency desk.',
    summary:
      'Keep every flight leg, hotel reservation, and transfer organized on your phone so schedule changes never derail a work trip.',
    points: [
      'Consolidate flight, rail, and hotel confirmations in one timeline',
      'Update dates or departure legs directly from the app',
      'Keep digital booking records ready for travel reimbursement',
    ],
  },
  everyone: {
    label: 'People All Over',
    heading: 'Everyday vacations and international travel without paperwork.',
    summary:
      'Whether planning a weekend visit or a multi-city family trip, travel50X puts clear trip booking and itinerary control in your hands.',
    points: [
      'Plan solo, couple, or family itineraries day by day',
      'Eliminate printed folders and scattered confirmation emails',
      'Manage bookings anytime across time zones from mobile',
    ],
  },
};

export function HomePage({ onNavigate, currentUser }: HomePageProps) {
  const [selectedSegment, setSelectedSegment] = useState<TravelerSegment>('students');
  const activeAudience = AUDIENCE_DETAILS[selectedSegment];

  const scrollToProblemSolution = () => {
    const el = document.getElementById('problem-solution');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div>
      {/* 1. Hero Proposition Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium tracking-wide text-slate-500">
                travel50X · Mobile Travel Planner
              </p>

              <h1 className="font-display text-[clamp(2.25rem,4vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-slate-900 text-balance">
                Skip the travel agency. Book and manage every trip on your phone.
              </h1>

              <p className="text-base sm:text-lg leading-relaxed text-slate-600 max-w-xl">
                People shouldn&apos;t have to visit physical travel agencies just to book tickets or adjust a schedule. travel50X is a digital mobile travel planning app built for students, employees, and travelers everywhere.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                  >
                    <span>Open Dashboard</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('signup')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                  >
                    <span>Get Started Free</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={scrollToProblemSolution}
                  className="inline-flex items-center justify-center px-4 py-3 min-h-[44px] text-sm font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-lg"
                >
                  See How It Works
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px] sm:min-h-[360px]">
                <MediaFrame
                  src="/src/assets/images/hero_mobile_travel_1796790713656.jpg"
                  alt="Traveler reviewing a digital trip itinerary on a smartphone inside a sunlit modern airport lounge"
                  caption="Digital trip booking and itinerary management on mobile"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Problem Statement vs. Digital Solution */}
      <section id="problem-solution" className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-xs font-medium text-blue-700">
              Problem &amp; Solution
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Replacing physical travel agency visits with instant mobile control.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Managing travel through brick-and-mortar desks slows down simple bookings and makes last-minute itinerary changes difficult. travel50X moves the entire workflow onto your phone.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5 pb-4 border-b border-slate-200">
                <p className="text-xs font-medium text-slate-500">The Problem</p>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Going to Physical Travel Agencies
                </h3>
              </div>
              <ul className="space-y-3.5 text-sm sm:text-base text-slate-600">
                <li className="flex items-start gap-3">
                  <X className="w-4 h-4 text-slate-500 shrink-0 mt-1" aria-hidden="true" />
                  <span>Requires commuting to an agency office during limited daytime hours to book trips.</span>
                </li>
                <li className="flex items-start gap-3">
                  <X className="w-4 h-4 text-slate-500 shrink-0 mt-1" aria-hidden="true" />
                  <span>Waiting on third-party agents for simple ticket comparisons or itinerary updates.</span>
                </li>
                <li className="flex items-start gap-3">
                  <X className="w-4 h-4 text-slate-500 shrink-0 mt-1" aria-hidden="true" />
                  <span>Printed receipts and scattered confirmation emails that easily get misplaced in transit.</span>
                </li>
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5 pb-4 border-b border-slate-200">
                <p className="text-xs font-medium text-blue-700">The travel50X Solution</p>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Digital Mobile Trip Planning
                </h3>
              </div>
              <ul className="space-y-3.5 text-sm sm:text-base text-slate-700">
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-blue-700 shrink-0 mt-1" aria-hidden="true" />
                  <span>Search routes, book stays and transport, and confirm trips anytime from your phone.</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-blue-700 shrink-0 mt-1" aria-hidden="true" />
                  <span>Organize departures, transfers, and check-ins in one live day-by-day mobile itinerary.</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-blue-700 shrink-0 mt-1" aria-hidden="true" />
                  <span>Edit plans directly and keep confirmations available even when offline.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Target Users Interactive Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[260px] sm:min-h-[340px]">
                <MediaFrame
                  src="/src/assets/images/travelers_worldwide_1796790714777.jpg"
                  alt="University student with a backpack and business employee with carry-on walking through a sunlit transit station"
                  caption="Built for students, employees, and travelers everywhere"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-blue-700">Who It Is Built For</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                  Designed for students, employees, and travelers all over.
                </h2>
              </div>

              {/* Functional Segmented Filter Buttons */}
              <div
                role="tablist"
                aria-label="Traveler categories"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start"
              >
                {(Object.keys(AUDIENCE_DETAILS) as TravelerSegment[]).map((segment) => {
                  const isSelected = selectedSegment === segment;
                  return (
                    <button
                      key={segment}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setSelectedSegment(segment)}
                      className={`px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                        isSelected
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {AUDIENCE_DETAILS[segment].label}
                    </button>
                  );
                })}
              </div>

              <div role="tabpanel" className="space-y-4 pt-1">
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  {activeAudience.heading}
                </h3>
                <p className="text-base text-slate-600 leading-relaxed">
                  {activeAudience.summary}
                </p>
                <ul className="space-y-2.5 pt-1">
                  {activeAudience.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm sm:text-base text-slate-700">
                      <Check className="w-4 h-4 text-blue-700 shrink-0 mt-1" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Asymmetric Bento Grid of Core Features */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-xs font-medium text-blue-700">Core Features</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Everything required to book and manage a trip digitally.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
              <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
                01. Direct Digital Trip Booking
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Search available flights, rail connections, and stays straight from the mobile app and confirm reservations without visiting a physical travel agency counter or filling out paper forms.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
              <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
                02. Unified Day-by-Day Itinerary
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Keep departure times, hotel check-ins, and local transit segments arranged in one chronological mobile timeline.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
              <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
                03. Self-Serve Updates &amp; Offline Access
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Adjust trip dates or add stops directly in the app, with saved itinerary details accessible even without mobile reception.
              </p>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
              <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
                04. Shared Schedules for Groups and Teams
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Send a clean digital itinerary to classmates, project teammates, or family members so everyone sees the latest booking details without forwarding fragmented email threads.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Contact Us Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-medium text-blue-700">Contact Us</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Questions about trip booking or digital itineraries?
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                Send a message directly to the travel50X team. Every inquiry is validated and saved straight to our support inbox.
              </p>
            </div>

            <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-8">
              <ContactForm currentUser={currentUser} onNavigate={onNavigate} />
            </div>
          </div>
        </div>
      </section>

      {/* 6. Final CTA Section */}
      <section className="bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-20">
          <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-12 md:p-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div className="space-y-3 max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Plan your next trip without stepping into a travel agency.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Create your travel50X account to manage bookings and itineraries digitally on mobile.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate(currentUser ? 'contact' : 'signup')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              >
                <span>{currentUser ? 'Contact Our Team' : 'Sign Up Now'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center justify-center px-4 py-3 min-h-[44px] text-sm font-medium text-slate-300 hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Read About travel50X
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
