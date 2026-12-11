import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import { submitContactInquiry } from '../services/travelService';
import type { PageRoute, SessionUser, TravelerSegment } from '../types';

interface ContactFormProps {
  currentUser: SessionUser | null;
  onNavigate?: (page: PageRoute) => void;
  showHomeReturn?: boolean;
}

interface ContactFormErrors {
  fullName?: string;
  email?: string;
  subject?: string;
  message?: string;
  submit?: string;
}

export function ContactForm({
  currentUser,
  onNavigate,
  showHomeReturn = false,
}: ContactFormProps) {
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [travelerType, setTravelerType] = useState<TravelerSegment>(
    currentUser?.travelerType || 'students'
  );
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Synchronous ref guard prevents rapid double-clicks before React re-renders
  const submittingLockRef = useRef(false);

  useEffect(() => {
    if (currentUser) {
      setFullName((prev) => prev || currentUser.fullName);
      setEmail((prev) => prev || currentUser.email);
      setTravelerType(currentUser.travelerType);
    }
  }, [currentUser]);

  const validate = (): ContactFormErrors => {
    const nextErrors: ContactFormErrors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName) {
      nextErrors.fullName = 'Full name is required.';
    } else if (trimmedName.length > BLUEPRINT_LIMITS.fullName.max) {
      nextErrors.fullName = `Full name must be ${BLUEPRINT_LIMITS.fullName.max} characters or fewer.`;
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (
      trimmedEmail.length > BLUEPRINT_LIMITS.email.max ||
      !BLUEPRINT_LIMITS.email.pattern.test(trimmedEmail)
    ) {
      nextErrors.email = 'Please enter a valid email address (for example, name@domain.com).';
    }

    if (!trimmedSubject) {
      nextErrors.subject = 'Subject is required.';
    } else if (trimmedSubject.length > BLUEPRINT_LIMITS.subject.max) {
      nextErrors.subject = `Subject must be ${BLUEPRINT_LIMITS.subject.max} characters or fewer.`;
    }

    if (!trimmedMessage) {
      nextErrors.message = 'Message is required.';
    } else if (trimmedMessage.length < BLUEPRINT_LIMITS.message.min) {
      nextErrors.message = `Please enter at least ${BLUEPRINT_LIMITS.message.min} characters.`;
    } else if (trimmedMessage.length > BLUEPRINT_LIMITS.message.max) {
      nextErrors.message = `Message must be ${BLUEPRINT_LIMITS.message.max} characters or fewer.`;
    }

    return nextErrors;
  };

  const clearFieldError = (field: keyof ContactFormErrors) => {
    setErrors((prev) => {
      if (!prev[field] && !prev.submit) return prev;
      const next = { ...prev };
      delete next[field];
      delete next.submit;
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    // Prevent duplicate clicks or concurrent submissions
    if (submittingLockRef.current || isSubmitting || submitted) {
      return;
    }

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    submittingLockRef.current = true;
    setErrors({});
    setIsSubmitting(true);

    try {
      await submitContactInquiry(currentUser?.uid ?? null, {
        fullName: fullName.trim(),
        email: email.trim(),
        travelerType,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubmitted(true);
    } catch (err) {
      let readable = 'Unable to send your message right now.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          readable = parsed.error || err.message;
        } catch {
          readable = err.message;
        }
      }
      setErrors({
        submit: readable,
      });
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    submittingLockRef.current = false;
    setFullName(currentUser?.fullName || '');
    setEmail(currentUser?.email || '');
    setTravelerType(currentUser?.travelerType || 'students');
    setSubject('');
    setMessage('');
    setErrors({});
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div role="status" className="py-8 text-center space-y-4">
        <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" aria-hidden="true" />
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Message Sent Successfully
        </h2>
        <p className="text-base text-slate-600 max-w-md mx-auto">
          Thank you, {fullName.trim()}. Your inquiry regarding{' '}
          <span className="font-medium text-slate-900">{subject.trim()}</span> has been saved for{' '}
          {email.trim()}.
        </p>
        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Send Another Message
          </button>
          {showHomeReturn && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Back to Home
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {errors.submit && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errors.submit}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="contact-name" className="block text-sm font-medium text-slate-800 mb-1.5">
            Full Name
          </label>
          <input
            id="contact-name"
            type="text"
            value={fullName}
            maxLength={BLUEPRINT_LIMITS.fullName.max}
            onChange={(e) => {
              setFullName(e.target.value);
              clearFieldError('fullName');
            }}
            placeholder="Your full name"
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'contact-name-error' : undefined}
            className={`w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border rounded-lg focus:outline-none focus:ring-2 ${
              errors.fullName
                ? 'border-red-600 focus:ring-red-600 focus:border-red-600'
                : 'border-slate-300 focus:ring-blue-700 focus:border-blue-700'
            }`}
          />
          {errors.fullName && (
            <p id="contact-name-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.fullName}</span>
            </p>
          )}
        </div>

        <div>
          <label htmlFor="contact-email" className="block text-sm font-medium text-slate-800 mb-1.5">
            Email Address
          </label>
          <input
            id="contact-email"
            type="email"
            value={email}
            maxLength={BLUEPRINT_LIMITS.email.max}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError('email');
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            className={`w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border rounded-lg focus:outline-none focus:ring-2 ${
              errors.email
                ? 'border-red-600 focus:ring-red-600 focus:border-red-600'
                : 'border-slate-300 focus:ring-blue-700 focus:border-blue-700'
            }`}
          />
          {errors.email && (
            <p id="contact-email-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.email}</span>
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="contact-role" className="block text-sm font-medium text-slate-800 mb-1.5">
            Traveler Category
          </label>
          <select
            id="contact-role"
            value={travelerType}
            onChange={(e) => setTravelerType(e.target.value as TravelerSegment)}
            className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
          >
            <option value="students">Student</option>
            <option value="employees">Employee</option>
            <option value="everyone">Everyday Traveler</option>
          </select>
        </div>

        <div>
          <label htmlFor="contact-subject" className="block text-sm font-medium text-slate-800 mb-1.5">
            Subject
          </label>
          <input
            id="contact-subject"
            type="text"
            value={subject}
            maxLength={BLUEPRINT_LIMITS.subject.max}
            onChange={(e) => {
              setSubject(e.target.value);
              clearFieldError('subject');
            }}
            placeholder="Trip booking or itinerary question"
            aria-invalid={Boolean(errors.subject)}
            aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
            className={`w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border rounded-lg focus:outline-none focus:ring-2 ${
              errors.subject
                ? 'border-red-600 focus:ring-red-600 focus:border-red-600'
                : 'border-slate-300 focus:ring-blue-700 focus:border-blue-700'
            }`}
          />
          {errors.subject && (
            <p id="contact-subject-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.subject}</span>
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-sm font-medium text-slate-800 mb-1.5">
          Message
        </label>
        <textarea
          id="contact-message"
          rows={5}
          value={message}
          maxLength={BLUEPRINT_LIMITS.message.max}
          onChange={(e) => {
            setMessage(e.target.value);
            clearFieldError('message');
          }}
          placeholder="How can we help with your travel planning?"
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : undefined}
          className={`w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border rounded-lg focus:outline-none focus:ring-2 ${
            errors.message
              ? 'border-red-600 focus:ring-red-600 focus:border-red-600'
              : 'border-slate-300 focus:ring-blue-700 focus:border-blue-700'
          }`}
        />
        {errors.message && (
          <p id="contact-message-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.message}</span>
          </p>
        )}
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full sm:w-auto px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          {isSubmitting ? 'Sending...' : 'Send Message'}
        </button>
      </div>
    </form>
  );
}
