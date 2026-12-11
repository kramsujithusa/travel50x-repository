import type { GoogleGenAI } from '@google/genai';

export interface RagDocument {
  id: string;
  title: string;
  category:
    | 'platform'
    | 'students'
    | 'employees'
    | 'everyone'
    | 'transport'
    | 'checklist'
    | 'user-trips'
    | 'uploaded';
  keywords: string[];
  content: string;
}

export interface RetrievedRagChunk extends RagDocument {
  score: number;
  vectorScore: number;
  lexicalScore: number;
}

function splitIntoChunks(text: string, maxChunkChars = 1200, overlap = 150): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length <= maxChunkChars) {
    return normalized ? [normalized] : [];
  }

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(start + maxChunkChars, normalized.length);
    if (end < normalized.length) {
      const lastBreak = Math.max(
        normalized.lastIndexOf('\n', end),
        normalized.lastIndexOf('. ', end)
      );
      if (lastBreak > start + 400) {
        end = lastBreak + 1;
      }
    }
    const piece = normalized.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}

export const TRAVEL_RAG_DOCUMENTS: RagDocument[] = [
  {
    id: 'travel50x-overview',
    title: 'travel50X Platform & Replacing Physical Travel Agencies',
    category: 'platform',
    keywords: ['travel50x', 'agency', 'physical', 'mobile', 'digital', 'booking', 'offline', 'purpose', 'about'],
    content:
      'travel50X is a digital mobile travel planning application built so students, employees, and travelers worldwide can book trips and manage itineraries on their phone without visiting physical travel agencies. It eliminates commuting to agency offices during limited daytime hours, waiting on third-party agents for ticket comparisons or schedule updates, and carrying printed folders or scattered confirmation emails. Core capabilities include: (1) Direct Digital Trip Booking for flights, rail, bus, car, and stays; (2) Unified Day-by-Day Itinerary combining departure times, hotel check-ins, and local transit segments in one chronological timeline; (3) Self-Serve Updates & Offline Access so saved itineraries remain readable without mobile reception; and (4) Shared Schedules for classmates, project teams, and families.',
  },
  {
    id: 'travel50x-students',
    title: 'Student Travel Guide (Breaks, Study Abroad & Group Trips)',
    category: 'students',
    keywords: ['student', 'students', 'campus', 'study abroad', 'academic', 'break', 'classmates', 'hostel', 'budget', 'university'],
    content:
      'For students managing academic breaks, study abroad semesters, and group trips: travel50X lets students skip off-campus agency visits between lectures. Students can compare budget-friendly rail, intercity bus, flight, and hostel options directly from mobile, share one live trip schedule with classmates or study companions, and keep boarding passes, hostel addresses, and check-in instructions accessible offline upon arrival in a new city.',
  },
  {
    id: 'travel50x-employees',
    title: 'Employee & Business Travel Guide (Conferences & Reimbursements)',
    category: 'employees',
    keywords: ['employee', 'employees', 'business', 'work', 'conference', 'corporate', 'reimbursement', 'receipt', 'schedule', 'hotel'],
    content:
      'For employees traveling for work conferences, client visits, or corporate offsites: travel50X removes reliance on an agency desk. Employees can consolidate flight legs, rail connections, hotel reservations, and local transfers in a single timeline, update departure legs or return dates directly from the app when meeting schedules shift, and maintain clean digital booking records and confirmation notes ready for company travel reimbursement.',
  },
  {
    id: 'travel50x-everyday',
    title: 'Everyday, Family & International Vacation Planning',
    category: 'everyone',
    keywords: ['family', 'vacation', 'holiday', 'solo', 'couple', 'international', 'multi-city', 'time zone', 'weekend', 'everyday'],
    content:
      'For everyday travelers, couples, and families planning weekend visits or multi-city international holidays: travel50X organizes solo, couple, or family itineraries day by day without paper folders. Travelers can manage bookings across time zones from mobile, keep group members aligned on the same live itinerary without forwarding long email threads, and track trips through Planned, Booked, and Completed stages.',
  },
  {
    id: 'travel50x-transport-modes',
    title: 'Transport Modes Comparison (Flight, Rail, Bus, Car) & Transfers',
    category: 'transport',
    keywords: ['flight', 'rail', 'train', 'bus', 'car', 'transport', 'mode', 'airport', 'station', 'transfer', 'commute', 'compare'],
    content:
      'travel50X supports four primary transport modes when planning trips: (1) Rail — ideal for city-center-to-city-center regional routes (typically 1–5 hours), offering shorter station arrival windows (30–45 minutes before departure) and easy work or study space; (2) Flight — best for long-distance domestic or international routes, requiring 2 hours arrival before domestic flights and 3 hours before international flights plus airport transfer planning; (3) Bus — cost-effective for student corridors and short regional breaks when rail is unavailable; (4) Car — suited for flexible multi-stop regional itineraries or destinations without direct public transit. Always include buffer time between long-haul arrivals and local station or hotel transfers.',
  },
  {
    id: 'travel50x-itinerary-packing',
    title: 'Pre-Departure Checklists, Travel Documents & Packing Tips',
    category: 'checklist',
    keywords: ['pack', 'packing', 'checklist', 'passport', 'visa', 'id', 'document', 'boarding', 'luggage', 'bag', 'timeline', 'prepare'],
    content:
      'Essential travel50X trip preparation checklist: Before departure, verify passport validity or government photo ID, review destination entry/visa rules, and store booking confirmation references and accommodation check-in windows inside your trip Itinerary Notes so they remain accessible offline. For smooth transit: pack light with a cabin-sized bag when combining rail and flights, keep chargers/power bank, essential medication, and travel documents in a personal daypack, and plan arrival-day transfers (airport express train, shuttle, or local transit pass) alongside your hotel check-in time.',
  },
  {
    id: 'travel50x-account-dashboard',
    title: 'travel50X Account Setup, Email Activation, Dashboard & Support',
    category: 'platform',
    keywords: ['account', 'signup', 'sign up', 'signin', 'sign in', 'login', 'google', 'activation', 'verify', 'email', 'dashboard', 'draft', 'contact', 'support', 'profile'],
    content:
      'Using travel50X: New travelers create an account on the Sign Up page using Full Name, Email, Traveler Category (Student, Employee, or Everyday Traveler), and Password; travel50X sends a verification activation link to that email which redirects to the Sign In page once clicked. On the Sign In page, users can sign in with their activated email and password or Continue with Google. Once signed in, the Dashboard shows live metrics (Total, Planned, Booked, Completed trips), full trip creation/editing/status progression, chronological Active Itineraries, submitted Contact Us inquiries, and Profile settings. Users can also use the AI Assistant Draft a Trip mode to generate a structured trip draft and save it directly to their Dashboard, or reach support anytime via the Contact Us page (support@travel50x.app).',
  },
];

const embeddingCache = new Map<string, number[]>();

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

function computeLexicalScore(query: string, doc: RagDocument): number {
  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length === 0) return 0;

  const docText = `${doc.title} ${doc.keywords.join(' ')} ${doc.content}`.toLowerCase();
  const docTokenSet = new Set(tokenize(docText));

  let matched = 0;
  let keywordBonus = 0;
  for (const token of queryTokens) {
    if (docTokenSet.has(token)) {
      matched += 1;
    }
    if (doc.keywords.some((kw) => kw.includes(token) || token.includes(kw))) {
      keywordBonus += 0.35;
    }
  }

  const coverage = matched / queryTokens.length;
  const bonus = Math.min(keywordBonus / queryTokens.length, 0.45);
  return Math.min(coverage * 0.7 + bonus, 1);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function getEmbedding(ai: GoogleGenAI, cacheKey: string | null, text: string): Promise<number[] | null> {
  if (cacheKey && embeddingCache.has(cacheKey)) {
    return embeddingCache.get(cacheKey) ?? null;
  }

  const result = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: text,
  });

  const values = result.embeddings?.[0]?.values;
  if (!values || values.length === 0) {
    return null;
  }

  if (cacheKey) {
    if (embeddingCache.size > 400) {
      embeddingCache.clear();
    }
    embeddingCache.set(cacheKey, values);
  }
  return values;
}

export async function retrieveRagContext(
  ai: GoogleGenAI,
  query: string,
  options?: {
    tripSummary?: string;
    customDocs?: { id: string; title: string; content: string }[];
    topK?: number;
  }
): Promise<RetrievedRagChunk[]> {
  const docs: RagDocument[] = [...TRAVEL_RAG_DOCUMENTS];

  if (options?.tripSummary && options.tripSummary.trim().length > 0) {
    docs.push({
      id: 'user-saved-trips',
      title: 'Your Saved Trips in travel50X Dashboard',
      category: 'user-trips',
      keywords: ['my', 'trip', 'trips', 'saved', 'dashboard', 'planned', 'booked', 'itinerary', 'schedule', 'destination'],
      content: `Current saved trips in the user's travel50X dashboard:\n${options.tripSummary.trim()}`,
    });
  }

  if (Array.isArray(options?.customDocs)) {
    for (const uploaded of options.customDocs.slice(0, 10)) {
      if (uploaded?.title?.trim() && uploaded?.content?.trim()) {
        const cleanTitle = uploaded.title.trim().slice(0, 140);
        const chunks = splitIntoChunks(uploaded.content.trim().slice(0, 24000));
        chunks.slice(0, 20).forEach((chunkText, index) => {
          const chunkId =
            chunks.length > 1
              ? `${uploaded.id || 'uploaded'}-part-${index + 1}`
              : uploaded.id || `uploaded-${docs.length + 1}`;
          const chunkTitle =
            chunks.length > 1 ? `${cleanTitle} (Part ${index + 1})` : cleanTitle;
          docs.push({
            id: chunkId,
            title: chunkTitle,
            category: 'uploaded',
            keywords: tokenize(`${cleanTitle} ${chunkText}`).slice(0, 20),
            content: chunkText,
          });
        });
      }
    }
  }

  let queryEmbedding: number[] | null = null;
  const docEmbeddings = new Map<string, number[]>();

  try {
    queryEmbedding = await getEmbedding(ai, null, query);
    if (queryEmbedding) {
      await Promise.all(
        docs.map(async (doc) => {
          const key =
            doc.category === 'user-trips' ? null : `${doc.category}:${doc.id}:${doc.content.length}`;
          const emb = await getEmbedding(ai, key, `${doc.title}\n${doc.content}`);
          if (emb) {
            docEmbeddings.set(doc.id, emb);
          }
        })
      );
    }
  } catch {
    // Gracefully fall back to lexical retrieval if embedding call is throttled or unavailable
    queryEmbedding = null;
  }

  const scored: RetrievedRagChunk[] = docs.map((doc) => {
    const lexicalScore = computeLexicalScore(query, doc);
    const docEmb = docEmbeddings.get(doc.id);
    const vectorScore =
      queryEmbedding && docEmb ? Math.max(0, cosineSimilarity(queryEmbedding, docEmb)) : 0;

    const score =
      queryEmbedding && docEmb
        ? vectorScore * 0.72 + lexicalScore * 0.28
        : lexicalScore;

    return {
      ...doc,
      score,
      vectorScore,
      lexicalScore,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, options?.topK ?? 4);
}
