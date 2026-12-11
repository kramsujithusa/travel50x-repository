import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Database,
  FileDown,
  FileText,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ALLOWED_TRANSPORT_MODES, BLUEPRINT_LIMITS } from '../lib/validation';
import { createTripPlan, subscribeToUserTrips } from '../services/travelService';
import type {
  AssistantMessage,
  PageRoute,
  RagKnowledgeDoc,
  RagSource,
  SessionUser,
  TransportMode,
  TravelerSegment,
  TripDraft,
  TripPlan,
} from '../types';

interface AssistantPageProps {
  currentUser: SessionUser | null;
  authReady: boolean;
  onNavigate: (page: PageRoute) => void;
}

type AssistantMode = 'chat' | 'draft' | 'knowledge';

const STARTER_PROMPTS = [
  {
    title: 'Student travel options',
    prompt: 'How does travel50X help students plan academic breaks and group trips without an agency?',
  },
  {
    title: 'Compare transport modes',
    prompt: 'Compare flight, rail, bus, and car options in travel50X and arrival windows.',
  },
  {
    title: 'Pre-departure checklist',
    prompt: 'What documents, packing items, and arrival transfers should I prepare before departure?',
  },
  {
    title: 'Employee business trips',
    prompt: 'How can employees manage conference trips and reimbursement records in travel50X?',
  },
];

function getDefaultDates(): { depart: string; ret: string } {
  const start = new Date();
  start.setDate(start.getDate() + 14);
  const end = new Date(start);
  end.setDate(start.getDate() + 3);
  return {
    depart: start.toISOString().slice(0, 10),
    ret: end.toISOString().slice(0, 10),
  };
}

export function AssistantPage({ currentUser, authReady, onNavigate }: AssistantPageProps) {
  const [mode, setMode] = useState<AssistantMode>('chat');
  const [useRag, setUseRag] = useState<boolean>(true);
  const [travelerType, setTravelerType] = useState<TravelerSegment>(
    currentUser?.travelerType ?? 'everyone'
  );
  const [savedTrips, setSavedTrips] = useState<TripPlan[]>([]);

  // RAG knowledge base & uploaded travel documents state
  const [ragDocs, setRagDocs] = useState<RagKnowledgeDoc[]>([]);
  const [ragDocsLoading, setRagDocsLoading] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState<RagKnowledgeDoc[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Chat state
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const isSendingRef = useRef(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Structured Trip Drafter state
  const [draftPrompt, setDraftPrompt] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [draft, setDraft] = useState<TripDraft | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const isDraftingRef = useRef(false);

  useEffect(() => {
    if (currentUser?.travelerType) {
      setTravelerType(currentUser.travelerType);
    }
  }, [currentUser?.travelerType]);

  useEffect(() => {
    setRagDocsLoading(true);
    fetch('/api/assistant/rag-docs')
      .then((res) => res.json())
      .then((data: { docs?: RagKnowledgeDoc[] }) => {
        if (Array.isArray(data.docs)) {
          setRagDocs(data.docs);
        }
      })
      .catch(() => {
        setRagDocs([]);
      })
      .finally(() => {
        setRagDocsLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!authReady || !currentUser?.uid) {
      setSavedTrips([]);
      return;
    }

    const unsubscribe = subscribeToUserTrips(
      currentUser.uid,
      (items) => setSavedTrips(items),
      () => setSavedTrips([])
    );

    return () => unsubscribe();
  }, [authReady, currentUser?.uid]);

  useEffect(() => {
    if (messages.length > 0) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending]);

  const tripSummary = useMemo(() => {
    if (!currentUser || savedTrips.length === 0) return '';
    return savedTrips
      .slice(0, 8)
      .map(
        (t) =>
          `- ${t.title} (${t.destination}, ${t.departureDate} to ${t.returnDate}, ${t.transportMode}, ${t.status})`
      )
      .join('\n');
  }, [currentUser, savedTrips]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setChatError('Please enter a travel question or request.');
      return;
    }
    if (isSendingRef.current) return;

    isSendingRef.current = true;
    setIsSending(true);
    setChatError('');

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          travelerType,
          tripSummary,
          useRag,
          customDocs: uploadedDocs.map((d) => ({
            id: d.id,
            title: d.title,
            content: d.content,
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        ragUsed?: boolean;
        isRelevant?: boolean;
        sources?: RagSource[];
      };

      if (!response.ok || !payload.reply) {
        throw new Error(
          payload.error || 'Unable to get a response from the travel assistant.'
        );
      }

      const modelMsg: AssistantMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: payload.reply,
        ragUsed: payload.ragUsed,
        isRelevant: payload.isRelevant,
        sources: Array.isArray(payload.sources) ? payload.sources : [],
      };
      setMessages((prev) => [...prev, modelMsg]);
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : 'Unable to reach the travel assistant right now.'
      );
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  };

  const handleChatSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendMessage(inputText);
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('Failed to read the selected file.'));
      reader.readAsDataURL(file);
    });

  const escapeHtml = (raw: string): string =>
    raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const downloadAsDoc = (docItem: RagKnowledgeDoc) => {
    const safeTitle = escapeHtml(docItem.title);
    const bodyHtml = docItem.content
      .split(/\n+/)
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join('\n');

    const htmlEnvelope = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${safeTitle}</title></head>
<body style="font-family: Calibri, Arial, sans-serif; line-height: 1.5; color: #0f172a;">
  <h1>${safeTitle}</h1>
  ${bodyHtml}
</body>
</html>`;

    const blob = new Blob(['\ufeff', htmlEnvelope], {
      type: 'application/msword;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const cleanFileName =
      docItem.title
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'travel_document';
    link.href = url;
    link.download = `${cleanFileName}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUploadTravelDocument = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    const isDoc = file.type === 'application/msword' || lowerName.endsWith('.doc');
    const isDocx =
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      lowerName.endsWith('.docx');
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
    const isText =
      file.type.startsWith('text/') ||
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.json');

    if (!isDoc && !isDocx && !isPdf && !isText) {
      setUploadFeedback({
        type: 'error',
        text: 'Unsupported file type. Please upload a .doc, .docx, .pdf, .txt, .md, .csv, or .json travel document.',
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadFeedback({
        type: 'error',
        text: 'File size exceeds 5 MB. Please upload a smaller travel document.',
      });
      return;
    }

    setUploadingDoc(true);
    setUploadFeedback(null);
    setChatError('');

    try {
      const defaultMime = isDoc
        ? 'application/msword'
        : isDocx
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : isPdf
        ? 'application/pdf'
        : 'text/plain';

      const bodyPayload: {
        fileName: string;
        mimeType: string;
        textContent?: string;
        base64Data?: string;
      } = {
        fileName: file.name,
        mimeType: file.type || defaultMime,
      };

      if (isDoc || isDocx || isPdf) {
        bodyPayload.base64Data = await readFileAsBase64(file);
      } else {
        bodyPayload.textContent = await file.text();
      }

      const response = await fetch('/api/assistant/upload-rag-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        doc?: RagKnowledgeDoc;
        error?: string;
      };

      if (!response.ok || !payload.doc) {
        throw new Error(payload.error || 'Unable to process this travel document.');
      }

      setUploadedDocs((prev) => [...prev, payload.doc as RagKnowledgeDoc]);
      setUploadFeedback({
        type: 'success',
        text: `"${file.name}" uploaded and added to the RAG knowledge base.`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to upload travel document.';
      setUploadFeedback({ type: 'error', text: message });
      if (mode === 'chat') {
        setChatError(message);
      }
    } finally {
      setUploadingDoc(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleUploadTravelDocument(file);
    }
  };

  const handleGenerateDraft = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draftPrompt.trim();
    if (trimmed.length < 3) {
      setDraftError('Please describe your destination, dates, or trip idea first.');
      return;
    }
    if (isDraftingRef.current) return;

    isDraftingRef.current = true;
    setIsDrafting(true);
    setDraftError('');
    setSaveFeedback(null);

    try {
      const response = await fetch('/api/assistant/draft-trip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed, useRag }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        draft?: Partial<TripDraft>;
        error?: string;
      };

      if (!response.ok || !payload.draft) {
        throw new Error(payload.error || 'Unable to generate a trip draft.');
      }

      const defaults = getDefaultDates();
      const rawMode = payload.draft.transportMode as TransportMode;
      const safeMode: TransportMode = ALLOWED_TRANSPORT_MODES.includes(rawMode)
        ? rawMode
        : 'flight';

      const depDate = BLUEPRINT_LIMITS.date.pattern.test(payload.draft.departureDate ?? '')
        ? (payload.draft.departureDate as string)
        : defaults.depart;
      const retCandidate = BLUEPRINT_LIMITS.date.pattern.test(payload.draft.returnDate ?? '')
        ? (payload.draft.returnDate as string)
        : defaults.ret;
      const retDate = retCandidate >= depDate ? retCandidate : depDate;

      setDraft({
        title: (payload.draft.title || 'Planned Trip').slice(0, BLUEPRINT_LIMITS.title.max),
        destination: (payload.draft.destination || 'Destination').slice(
          0,
          BLUEPRINT_LIMITS.destination.max
        ),
        departureDate: depDate,
        returnDate: retDate,
        transportMode: safeMode,
        notes: (payload.draft.notes || '').slice(0, BLUEPRINT_LIMITS.notes.max),
      });
    } catch (error) {
      setDraftError(
        error instanceof Error ? error.message : 'Unable to generate trip draft.'
      );
    } finally {
      isDraftingRef.current = false;
      setIsDrafting(false);
    }
  };

  const handleSaveDraftToTrips = async (event: FormEvent) => {
    event.preventDefault();
    if (!currentUser || !draft) return;

    const cleanTitle = draft.title.trim();
    const cleanDest = draft.destination.trim();

    if (
      cleanTitle.length < BLUEPRINT_LIMITS.title.min ||
      cleanTitle.length > BLUEPRINT_LIMITS.title.max
    ) {
      setSaveFeedback({
        type: 'error',
        text: `Trip title must be between ${BLUEPRINT_LIMITS.title.min} and ${BLUEPRINT_LIMITS.title.max} characters.`,
      });
      return;
    }
    if (
      cleanDest.length < BLUEPRINT_LIMITS.destination.min ||
      cleanDest.length > BLUEPRINT_LIMITS.destination.max
    ) {
      setSaveFeedback({
        type: 'error',
        text: `Destination must be between ${BLUEPRINT_LIMITS.destination.min} and ${BLUEPRINT_LIMITS.destination.max} characters.`,
      });
      return;
    }
    if (
      !BLUEPRINT_LIMITS.date.pattern.test(draft.departureDate) ||
      !BLUEPRINT_LIMITS.date.pattern.test(draft.returnDate)
    ) {
      setSaveFeedback({
        type: 'error',
        text: 'Please provide valid YYYY-MM-DD departure and return dates.',
      });
      return;
    }
    if (draft.returnDate < draft.departureDate) {
      setSaveFeedback({
        type: 'error',
        text: 'Return date cannot be earlier than departure date.',
      });
      return;
    }

    setSavingDraft(true);
    setSaveFeedback(null);
    try {
      await createTripPlan(currentUser.uid, {
        title: cleanTitle,
        destination: cleanDest,
        departureDate: draft.departureDate,
        returnDate: draft.returnDate,
        transportMode: draft.transportMode,
        notes: draft.notes.trim(),
      });
      setSaveFeedback({
        type: 'success',
        text: 'Trip draft saved to your Firestore dashboard.',
      });
    } catch (error) {
      setSaveFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to save trip draft.',
      });
    } finally {
      setSavingDraft(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      {/* Header Band */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-sm font-medium text-blue-700">AI Travel Assistant · RAG Grounded</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Ask travel50X with RAG-verified travel guidance.
            </h1>
            <p className="text-base text-slate-600">
              When RAG mode is active, answers are retrieved strictly from the travel50X knowledge base and your saved trip context. Unrelated questions are declined as out of project scope.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Assistant mode"
            className="inline-flex flex-wrap items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'chat'}
              onClick={() => setMode('chat')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'chat'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              <span>Travel Chat</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'draft'}
              onClick={() => setMode('draft')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'draft'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              <span>Draft a Trip</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'knowledge'}
              onClick={() => setMode('knowledge')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'knowledge'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              <span>RAG Knowledge ({ragDocs.length + uploadedDocs.length})</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Workspace */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {mode === 'chat' && (
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col">
            {/* Toolbar with Explicit RAG Option */}
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="assistant-traveler-type"
                    className="text-xs font-medium text-slate-600"
                  >
                    Profile
                  </label>
                  <select
                    id="assistant-traveler-type"
                    value={travelerType}
                    onChange={(e) => setTravelerType(e.target.value as TravelerSegment)}
                    className="min-h-[36px] px-3 py-1 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    <option value="students">Student</option>
                    <option value="employees">Employee</option>
                    <option value="everyone">Everyday Traveler</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">Grounding</span>
                  <div
                    role="group"
                    aria-label="RAG grounding option"
                    className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg"
                  >
                    <button
                      type="button"
                      onClick={() => setUseRag(true)}
                      aria-pressed={useRag}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        useRag
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      RAG Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseRag(false)}
                      aria-pressed={!useRag}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        !useRag
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Standard
                    </button>
                  </div>
                </div>

                {currentUser && savedTrips.length > 0 && (
                  <span className="hidden md:inline text-xs text-slate-500">
                    {savedTrips.length} saved {savedTrips.length === 1 ? 'trip' : 'trips'} indexed
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".doc,.docx,.pdf,.txt,.md,.csv,.json"
                  onChange={handleFileInputChange}
                  className="hidden"
                  aria-label="Upload travel document to RAG"
                />
                <button
                  type="button"
                  disabled={uploadingDoc}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {uploadingDoc ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{uploadingDoc ? 'Uploading...' : 'Upload Travel Doc'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('knowledge')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>RAG Docs ({ragDocs.length + uploadedDocs.length})</span>
                </button>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setChatError('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {useRag && (
              <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  RAG Mode active: Responses strictly use the {ragDocs.length + uploadedDocs.length} indexed travel documents
                  {uploadedDocs.length > 0 ? ` (${uploadedDocs.length} uploaded)` : ''}
                  {currentUser && savedTrips.length > 0 ? ' and your saved trips' : ''}. Unrelated questions are declined as not relevant.
                </span>
                {uploadFeedback?.type === 'success' && (
                  <span className="text-emerald-700 font-medium">{uploadFeedback.text}</span>
                )}
              </div>
            )}

            {/* Messages / Empty State */}
            <div className="p-5 sm:p-6 min-h-[380px] max-h-[540px] overflow-y-auto space-y-5">
              {messages.length === 0 ? (
                <div className="py-6 space-y-6">
                  <div className="text-center max-w-md mx-auto space-y-2">
                    <Sparkles className="w-8 h-8 text-blue-700 mx-auto" aria-hidden="true" />
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      Ask about travel50X or your trips
                    </h2>
                    <p className="text-sm text-slate-600">
                      {useRag
                        ? 'Answers are retrieved strictly from the travel50X RAG knowledge base. Questions outside travel planning will be declined.'
                        : 'Ask a general travel planning question or switch back to RAG Only for strict document grounding.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl mx-auto">
                    {STARTER_PROMPTS.map((item) => (
                      <button
                        key={item.title}
                        type="button"
                        disabled={isSending}
                        onClick={() => void sendMessage(item.prompt)}
                        className="text-left p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-blue-300 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.prompt}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[78%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user'
                            ? 'bg-blue-700 text-white'
                            : msg.isRelevant === false
                            ? 'bg-amber-50 text-amber-950 border border-amber-200'
                            : 'bg-slate-100 text-slate-900 border border-slate-200'
                        }`}
                      >
                        {msg.text}
                      </div>

                      {msg.role === 'model' && msg.sources && msg.sources.length > 0 && (
                        <p className="mt-1.5 px-1 text-xs text-slate-500">
                          RAG sources:{' '}
                          {msg.sources.map((src) => src.title).join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}

                  {isSending && (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm text-slate-600 bg-slate-100 border border-slate-200">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-700" aria-hidden="true" />
                        <span>
                          {useRag ? 'Searching RAG knowledge base...' : 'Planning response...'}
                        </span>
                      </div>
                    </div>
                  )}
                  <div ref={chatBottomRef} />
                </div>
              )}
            </div>

            {chatError && (
              <div
                role="alert"
                className="mx-5 mb-3 flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
              >
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{chatError}</span>
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={handleChatSubmit}
              className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/70 rounded-b-xl flex flex-col sm:flex-row gap-3"
            >
              <label htmlFor="assistant-chat-input" className="sr-only">
                Ask the travel assistant
              </label>
              <input
                id="assistant-chat-input"
                type="text"
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  if (chatError) setChatError('');
                }}
                placeholder={
                  useRag
                    ? 'Ask a travel50X or travel planning question from the RAG knowledge base...'
                    : 'Ask about an itinerary, rail vs flight options, or packing checklist...'
                }
                className="flex-1 min-h-[44px] px-4 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
              <button
                type="submit"
                disabled={isSending}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Send</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {mode === 'draft' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Prompt Panel */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Describe Your Trip
                </h2>
                <p className="text-sm text-slate-600">
                  Enter your destination, rough dates, and travel style. Non-travel prompts are rejected when RAG grounding is active.
                </p>
              </div>

              {draftError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{draftError}</span>
                </div>
              )}

              <form onSubmit={handleGenerateDraft} className="space-y-4">
                <div>
                  <label
                    htmlFor="assistant-draft-prompt"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Trip details
                  </label>
                  <textarea
                    id="assistant-draft-prompt"
                    rows={4}
                    value={draftPrompt}
                    onChange={(e) => {
                      setDraftPrompt(e.target.value);
                      if (draftError) setDraftError('');
                    }}
                    placeholder="Example: 4-day rail trip to Chicago next month for a university workshop with museum stops on Sunday"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isDrafting}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {isDrafting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Drafting trip plan...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Generate Trip Draft</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Editable Draft Result Panel */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              {!draft ? (
                <div className="py-14 text-center space-y-3">
                  <CalendarPlus className="w-9 h-9 text-slate-400 mx-auto" aria-hidden="true" />
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Your structured trip draft will appear here
                  </h3>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Generate a draft on the left to review destination, dates, transport mode, and itinerary notes before saving to your dashboard.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSaveDraftToTrips} className="space-y-4">
                  <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-slate-900">
                        Review Trip Draft
                      </h3>
                      <p className="text-xs text-slate-500">
                        Adjust any field below before saving to your trips.
                      </p>
                    </div>
                  </div>

                  {saveFeedback && (
                    <div
                      role="status"
                      className={`flex items-start justify-between gap-3 p-3.5 text-sm rounded-lg border ${
                        saveFeedback.type === 'success'
                          ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                          : 'text-red-800 bg-red-50 border-red-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {saveFeedback.type === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <span>{saveFeedback.text}</span>
                      </div>
                      {saveFeedback.type === 'success' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('dashboard')}
                          className="text-xs font-semibold text-emerald-900 underline underline-offset-4 whitespace-nowrap cursor-pointer"
                        >
                          Open Dashboard
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="draft-title" className="block text-sm font-medium text-slate-800 mb-1">
                        Trip Title
                      </label>
                      <input
                        id="draft-title"
                        type="text"
                        value={draft.title}
                        maxLength={BLUEPRINT_LIMITS.title.max}
                        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>

                    <div>
                      <label htmlFor="draft-dest" className="block text-sm font-medium text-slate-800 mb-1">
                        Destination
                      </label>
                      <input
                        id="draft-dest"
                        type="text"
                        value={draft.destination}
                        maxLength={BLUEPRINT_LIMITS.destination.max}
                        onChange={(e) => setDraft({ ...draft, destination: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="draft-depart" className="block text-sm font-medium text-slate-800 mb-1">
                        Departure Date
                      </label>
                      <input
                        id="draft-depart"
                        type="date"
                        value={draft.departureDate}
                        onChange={(e) => setDraft({ ...draft, departureDate: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>

                    <div>
                      <label htmlFor="draft-return" className="block text-sm font-medium text-slate-800 mb-1">
                        Return Date
                      </label>
                      <input
                        id="draft-return"
                        type="date"
                        value={draft.returnDate}
                        onChange={(e) => setDraft({ ...draft, returnDate: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>

                    <div>
                      <label htmlFor="draft-mode" className="block text-sm font-medium text-slate-800 mb-1">
                        Transport
                      </label>
                      <select
                        id="draft-mode"
                        value={draft.transportMode}
                        onChange={(e) =>
                          setDraft({ ...draft, transportMode: e.target.value as TransportMode })
                        }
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
                    <label htmlFor="draft-notes" className="block text-sm font-medium text-slate-800 mb-1">
                      Itinerary Notes
                    </label>
                    <textarea
                      id="draft-notes"
                      rows={4}
                      value={draft.notes}
                      maxLength={BLUEPRINT_LIMITS.notes.max}
                      onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                    {currentUser ? (
                      <button
                        type="submit"
                        disabled={savingDraft}
                        className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                      >
                        {savingDraft ? 'Saving to Dashboard...' : 'Save Trip to Dashboard'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigate('signin')}
                        className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                      >
                        <span>Sign In to Save Trip</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {mode === 'knowledge' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Upload Travel Document to RAG */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Upload Travel Document
                </h2>
                <p className="text-sm text-slate-600">
                  Upload a travel itinerary, destination guide, or booking policy document so Travel Chat can answer questions directly from your file.
                </p>
              </div>

              {uploadFeedback && (
                <div
                  role={uploadFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`flex items-start gap-2.5 p-3 text-sm rounded-lg border ${
                    uploadFeedback.type === 'success'
                      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                      : 'text-red-800 bg-red-50 border-red-200'
                  }`}
                >
                  {uploadFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>{uploadFeedback.text}</span>
                </div>
              )}

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped && !uploadingDoc) {
                    void handleUploadTravelDocument(dropped);
                  }
                }}
                className="border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-xl p-6 text-center space-y-3 bg-slate-50/70 transition-colors"
              >
                <FileText className="w-8 h-8 text-blue-700 mx-auto" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900">
                    Drag and drop a travel document, or browse from your device
                  </p>
                  <p className="text-xs text-slate-500">
                    Supported formats: DOC, DOCX, PDF, TXT, MD, CSV, JSON (max 5 MB)
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".doc,.docx,.pdf,.txt,.md,.csv,.json"
                  onChange={handleFileInputChange}
                  className="hidden"
                  aria-label="Choose travel document file"
                />

                <button
                  type="button"
                  disabled={uploadingDoc}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {uploadingDoc ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Processing Document...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>Upload Travel Document</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Indexed RAG Documents List */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Indexed travel50X Knowledge Base
                  </h2>
                  <p className="text-xs text-slate-500">
                    Travel Chat retrieves answers from these documents and your uploaded travel files when RAG Only is enabled.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMode('chat')}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Back to Chat
                </button>
              </div>

              {uploadedDocs.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                    Uploaded Travel Documents ({uploadedDocs.length})
                  </p>
                  <div className="divide-y divide-slate-200 border border-blue-200 rounded-xl bg-blue-50/40">
                    {uploadedDocs.map((doc) => (
                      <div key={doc.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{doc.title}</h3>
                          <p className="text-xs text-slate-700 leading-relaxed line-clamp-3">
                            {doc.content}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => downloadAsDoc(doc)}
                            title="Export as .doc"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 border border-blue-200 bg-white rounded-md cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Save .doc</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${doc.title}`}
                            onClick={() =>
                              setUploadedDocs((prev) => prev.filter((item) => item.id !== doc.id))
                            }
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {ragDocsLoading ? (
                <p className="text-sm text-slate-600 py-6">Loading RAG documents...</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {ragDocs.map((doc) => (
                    <div key={doc.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-semibold text-slate-900">{doc.title}</h3>
                        <span className="text-xs font-mono text-slate-500 shrink-0">
                          {doc.category}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {doc.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
