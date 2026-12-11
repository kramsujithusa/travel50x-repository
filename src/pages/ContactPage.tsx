import { Mail, MapPin } from 'lucide-react';
import { ContactForm } from '../components/ContactForm';
import type { PageRoute, SessionUser } from '../types';

interface ContactPageProps {
  onNavigate: (page: PageRoute) => void;
  currentUser: SessionUser | null;
}

export function ContactPage({ onNavigate, currentUser }: ContactPageProps) {
  return (
    <section className="bg-slate-50 py-12 md:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Guidance Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-blue-700">Contact travel50X</p>
              <h1 className="font-display text-[clamp(2rem,3.5vw,2.75rem)] font-bold leading-[1.1] tracking-tight text-slate-900 text-balance">
                Reach out to the travel planner team.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                Whether you are a student planning group travel, an employee coordinating business trips, or a traveler with questions about digital itineraries, send us a note.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900">Direct Support</h2>
                  <a
                    href="mailto:support@travel50x.app"
                    className="text-sm text-slate-600 hover:text-blue-700 underline underline-offset-4"
                  >
                    support@travel50x.app
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-3 border-t border-slate-200">
                <MapPin className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900">Availability</h2>
                  <p className="text-sm text-slate-600">
                    Digital support for travelers everywhere—no local agency visit required.
                  </p>
                </div>
              </div>
            </div>

            {!currentUser && (
              <p className="text-sm text-slate-600">
                Want to save inquiries and trip plans to your account?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('signup')}
                  className="font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4 cursor-pointer"
                >
                  Create an account
                </button>
                .
              </p>
            )}
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <ContactForm
                currentUser={currentUser}
                onNavigate={onNavigate}
                showHomeReturn
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
