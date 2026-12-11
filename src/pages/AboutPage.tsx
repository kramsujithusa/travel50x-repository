import { ArrowRight } from 'lucide-react';
import { MediaFrame } from '../components/MediaFrame';
import type { PageRoute } from '../types';

interface AboutPageProps {
  onNavigate: (page: PageRoute) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div>
      {/* Header & Mission Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <p className="text-xs font-medium text-blue-700">
                About travel50X · Travel Planner
              </p>
              <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.1] tracking-tight text-slate-900 text-balance">
                Built to replace physical travel agency queues with mobile clarity.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                For years, booking multi-part trips and managing itineraries meant visiting a travel agency in person, waiting for manual confirmations, and carrying printed schedules that became outdated the moment a plan shifted.
              </p>
              <p className="text-base text-slate-600 leading-relaxed">
                travel50X was created as a digital travel planning mobile app so students, employees, and travelers anywhere in the world can book trips and manage their complete itinerary straight from their phone.
              </p>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[260px] sm:min-h-[340px]">
                <MediaFrame
                  src="/src/assets/images/about_digital_planning_1796790715002.jpg"
                  alt="Smartphone displaying flight itinerary next to a passport and boarding pass on a stone surface"
                  caption="Digital itinerary management beside essential travel documents"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Principles & Audience */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-20">
          <div className="max-w-2xl space-y-2 mb-12">
            <p className="text-xs font-medium text-blue-700">How We Approach Travel Planning</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Three practical standards behind every trip.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                01. Self-Serve Booking
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Students, employees, and independent travelers should be able to book flights, rail, and stays directly without relying on an agency desk.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                02. One Live Itinerary
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Every booking confirmation, departure time, and accommodation address belongs in a single mobile timeline rather than buried across emails.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                03. Accessible Anywhere
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Designed for people all over—whether coordinating a campus break, a company trip, or an international holiday across time zones.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Action */}
      <section className="bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Have questions about travel50X?
            </h2>
            <p className="text-base text-slate-600">
              Create your account or send a message directly to our team.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('signup')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Contact Us
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
