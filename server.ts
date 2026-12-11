import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { retrieveRagContext, TRAVEL_RAG_DOCUMENTS } from './server/ragKnowledge';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const OFF_TOPIC_MESSAGE =
  'This question is not relevant to my project (travel50X). I can only answer travel planning and travel50X questions grounded in the project RAG knowledge base.';

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface CustomRagDocInput {
  id: string;
  title: string;
  content: string;
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Check the Settings > Secrets panel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getUpstreamErrorMessage(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Assistant request quota was reached. Please wait a moment and try again.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key permission error. Please check your key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to generate a travel assistant response right now.',
  };
}

function stripHtmlAndRtf(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{\\rtf')) {
    return trimmed
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\line/g, '\n')
      .replace(/\\tab/g, '\t')
      .replace(/\\'[0-9a-fA-F]{2}/g, ' ')
      .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
      .replace(/[{}]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    return trimmed
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<\/(p|div|li|tr|h[1-6]|br)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  return trimmed;
}

async function extractWordDocumentText(buffer: Buffer, isDocx: boolean): Promise<string> {
  if (buffer.length >= 4) {
    const magic = buffer.readUInt16BE(0);
    // ZIP container (.docx or .docx saved as .doc)
    if (magic === 0x504b) {
      try {
        const result = await mammoth.extractRawText({ buffer });
        if (result.value?.trim()) {
          return result.value.trim();
        }
      } catch {
        // Fallback to WordExtractor below
      }
      const extractor = new WordExtractor();
      const doc = await extractor.extract(buffer);
      return [doc.getHeaders(), doc.getBody(), doc.getFootnotes()].filter(Boolean).join('\n\n').trim();
    }
    // Classic OLE2 binary .doc
    if (magic === 0xd0cf) {
      const extractor = new WordExtractor();
      const doc = await extractor.extract(buffer);
      return [doc.getHeaders(), doc.getBody(), doc.getFootnotes()].filter(Boolean).join('\n\n').trim();
    }
  }

  if (isDocx) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  // Fallback for HTML/RTF/UTF-8 files saved with .doc extension
  return stripHtmlAndRtf(buffer.toString('utf8'));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/assistant/rag-docs', (_req: Request, res: Response) => {
    res.json({
      docs: TRAVEL_RAG_DOCUMENTS.map((doc) => ({
        id: doc.id,
        title: doc.title,
        category: doc.category,
        content: doc.content,
      })),
    });
  });

  app.post('/api/assistant/upload-rag-doc', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        fileName?: string;
        mimeType?: string;
        textContent?: string;
        base64Data?: string;
      };

      const rawName = typeof body?.fileName === 'string' ? body.fileName.trim() : '';
      if (!rawName) {
        res.status(400).json({ error: 'Please select a travel document file to upload.' });
        return;
      }

      const lowerName = rawName.toLowerCase();
      const cleanTitle = rawName.replace(/\.[^/.]+$/, '').slice(0, 120) || rawName.slice(0, 120);
      const mimeType = typeof body?.mimeType === 'string' ? body.mimeType.toLowerCase() : '';
      let extractedContent = '';

      const isDocx =
        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        lowerName.endsWith('.docx');
      const isDoc = mimeType === 'application/msword' || lowerName.endsWith('.doc');
      const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');

      if (typeof body?.textContent === 'string' && body.textContent.trim().length > 0) {
        extractedContent = body.textContent.trim().slice(0, 24000);
      } else if ((isDoc || isDocx) && typeof body?.base64Data === 'string' && body.base64Data.length > 0) {
        const buffer = Buffer.from(body.base64Data, 'base64');
        const wordText = await extractWordDocumentText(buffer, isDocx);
        if (!wordText) {
          res.status(422).json({ error: 'Could not extract readable text from this Word document.' });
          return;
        }
        extractedContent = wordText.slice(0, 24000);
      } else if (isPdf && typeof body?.base64Data === 'string' && body.base64Data.length > 0) {
        const ai = createGeminiClient();
        const extraction = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: body.base64Data,
                },
              },
              {
                text: 'Extract all travel information, itineraries, destinations, transport details, hotel confirmations, schedules, and travel rules from this document as clean plain text. Preserve all key dates, locations, and details. If this PDF has nothing to do with travel or trip planning, reply ONLY with: NOT_TRAVEL_DOCUMENT',
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const text = (extraction.text ?? '').trim();
        if (!text) {
          res.status(422).json({ error: 'Could not extract readable text from this PDF file.' });
          return;
        }
        if (text === 'NOT_TRAVEL_DOCUMENT') {
          res.status(400).json({
            error: 'This document does not appear to contain travel details. Please upload a travel-related document.',
          });
          return;
        }
        extractedContent = text.slice(0, 24000);
      } else {
        res.status(400).json({
          error: 'Unsupported or empty file. Please upload a .doc, .docx, .pdf, .txt, .md, .csv, or .json travel document.',
        });
        return;
      }

      if (extractedContent.length < 10) {
        res.status(400).json({
          error: 'The uploaded document does not contain enough text to index for RAG.',
        });
        return;
      }

      res.json({
        doc: {
          id: `uploaded-${Date.now()}`,
          title: cleanTitle,
          category: 'uploaded',
          content: extractedContent,
        },
      });
    } catch (error) {
      const mapped = getUpstreamErrorMessage(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        messages?: ChatMessageInput[];
        travelerType?: string;
        tripSummary?: string;
        useRag?: boolean;
        customDocs?: CustomRagDocInput[];
      };

      const incomingMessages = Array.isArray(body?.messages) ? body.messages : [];
      if (incomingMessages.length === 0) {
        res.status(400).json({ error: 'Please enter a message for the travel assistant.' });
        return;
      }

      const sanitizedHistory = incomingMessages
        .slice(-16)
        .filter(
          (m): m is ChatMessageInput =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'model') &&
            typeof m.text === 'string' &&
            m.text.trim().length > 0
        )
        .map((m) => ({
          role: m.role,
          parts: [{ text: m.text.trim().slice(0, 3000) }],
        }));

      if (sanitizedHistory.length === 0) {
        res.status(400).json({ error: 'Message text cannot be empty.' });
        return;
      }

      const latestUserTurn = [...sanitizedHistory].reverse().find((m) => m.role === 'user');
      const latestQuery = latestUserTurn?.parts?.[0]?.text ?? '';

      const travelerLabel =
        body.travelerType === 'students'
          ? 'Student'
          : body.travelerType === 'employees'
          ? 'Employee'
          : 'Everyday Traveler';

      const useRag = body.useRag !== false;
      const ai = createGeminiClient();

      if (useRag) {
        const customDocs = Array.isArray(body.customDocs) ? body.customDocs : [];
        const retrievedChunks = await retrieveRagContext(ai, latestQuery, {
          tripSummary: body.tripSummary,
          customDocs,
          topK: customDocs.length > 0 ? 6 : 4,
        });

        const formattedRagPassages = retrievedChunks
          .map(
            (chunk) =>
              `[DOC id="${chunk.id}" title="${chunk.title}"]\n${chunk.content}`
          )
          .join('\n\n');

        const ragSystemInstruction = `You are the travel50X RAG-Grounded Travel Assistant.
Current user profile: ${travelerLabel}.

STRICT GROUNDING POLICY:
1. You must answer ONLY using the facts and travel guidance present in the RETRIEVED RAG PASSAGES provided below.
2. Do NOT use outside world knowledge, do NOT invent facts not found in the passages, and do NOT answer non-travel or unrelated questions.
3. If the user's question is not about travel50X or travel planning, OR if the retrieved RAG passages do not contain information relevant to answering the question (for example: coding, math homework, general trivia, cooking recipes, sports scores, politics, entertainment, or unrelated personal topics), you MUST set "isRelevant" to false, "answer" to "", and "citedDocIds" to [].
4. If the question IS relevant to travel planning or travel50X and supported by the retrieved RAG passages, set "isRelevant" to true, write a concise, practical answer using ONLY the retrieved passages, and include the supporting DOC id strings in "citedDocIds".

RETRIEVED RAG PASSAGES:
${formattedRagPassages}`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: sanitizedHistory,
          config: {
            systemInstruction: ragSystemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isRelevant: {
                  type: Type.BOOLEAN,
                  description:
                    'true only if the user question is relevant to travel50X or travel details supported by the retrieved RAG passages; false otherwise.',
                },
                answer: {
                  type: Type.STRING,
                  description:
                    'Concise grounded answer using only the retrieved RAG passages when isRelevant is true; empty string when isRelevant is false.',
                },
                citedDocIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Exact DOC id values from the retrieved passages that support the answer.',
                },
              },
              required: ['isRelevant', 'answer', 'citedDocIds'],
            },
          },
        });

        const rawJson = (response.text ?? '').trim();
        if (!rawJson) {
          res.status(502).json({ error: 'The assistant returned an empty response. Please try again.' });
          return;
        }

        const parsed = JSON.parse(rawJson) as {
          isRelevant?: boolean;
          answer?: string;
          citedDocIds?: string[];
        };

        const citedSet = new Set(Array.isArray(parsed.citedDocIds) ? parsed.citedDocIds : []);
        const matchedSources = retrievedChunks.filter((chunk) => citedSet.has(chunk.id));

        if (!parsed.isRelevant || !parsed.answer?.trim()) {
          res.json({
            reply: OFF_TOPIC_MESSAGE,
            ragUsed: true,
            isRelevant: false,
            sources: [],
          });
          return;
        }

        const finalSources =
          matchedSources.length > 0 ? matchedSources : retrievedChunks.slice(0, 1);

        res.json({
          reply: parsed.answer.trim(),
          ragUsed: true,
          isRelevant: true,
          sources: finalSources.map((s) => ({
            id: s.id,
            title: s.title,
            category: s.category,
          })),
        });
        return;
      }

      // Standard non-RAG mode (only when user explicitly toggles RAG off)
      const tripContext =
        typeof body.tripSummary === 'string' && body.tripSummary.trim().length > 0
          ? `\nCurrent saved trips context:\n${body.tripSummary.trim().slice(0, 1500)}`
          : '';

      const standardInstruction = `You are the travel50X Digital Travel Assistant.
travel50X helps students, employees, and everyday travelers book trips and organize itineraries digitally on mobile without visiting physical travel agencies.
Current user profile: ${travelerLabel}.${tripContext}

Guidelines:
- Only assist with travel planning, transport comparisons, itineraries, packing, destinations, and travel50X features.
- If asked something unrelated to travel or travel50X (such as coding, math, cooking recipes, sports, politics, or general trivia), set isRelevant to false.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: sanitizedHistory,
        config: {
          systemInstruction: standardInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isRelevant: {
                type: Type.BOOLEAN,
                description: 'true only if the question is about travel planning or travel50X; false otherwise.',
              },
              answer: {
                type: Type.STRING,
                description: 'Helpful travel planning answer when isRelevant is true; empty string otherwise.',
              },
            },
            required: ['isRelevant', 'answer'],
          },
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        res.status(502).json({ error: 'The assistant returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawJson) as { isRelevant?: boolean; answer?: string };
      if (!parsed.isRelevant || !parsed.answer?.trim()) {
        res.json({
          reply: OFF_TOPIC_MESSAGE,
          ragUsed: false,
          isRelevant: false,
          sources: [],
        });
        return;
      }

      res.json({
        reply: parsed.answer.trim(),
        ragUsed: false,
        isRelevant: true,
        sources: [],
      });
    } catch (error) {
      const mapped = getUpstreamErrorMessage(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/assistant/draft-trip', async (req: Request, res: Response) => {
    try {
      const body = req.body as { prompt?: string; useRag?: boolean };
      const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
      if (prompt.length < 3) {
        res.status(400).json({ error: 'Please describe the trip you want to draft.' });
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      const ai = createGeminiClient();
      const useRag = body.useRag !== false;

      const ragContextBlock = useRag
        ? `\nProject RAG Rules:\n${TRAVEL_RAG_DOCUMENTS.map((d) => `- ${d.title}: ${d.content}`).join('\n')}`
        : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Today's date is ${today}. Evaluate if this request is a travel/trip planning request and convert it into a structured trip draft:\n"${prompt.slice(0, 1000)}"`,
        config: {
          systemInstruction:
            `Extract or suggest realistic trip fields for travel50X. Use YYYY-MM-DD dates strictly after today if dates are not specified. transportMode must be one of: flight, rail, bus, car. Keep notes practical and under 400 characters. If the prompt is NOT about travel or planning a trip (for example coding, math, general trivia, recipes, or unrelated topics), set isRelevant to false.${ragContextBlock}`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isRelevant: {
                type: Type.BOOLEAN,
                description: 'true if the prompt describes a trip or travel plan; false if unrelated to travel.',
              },
              title: { type: Type.STRING, description: 'Short descriptive trip title (max 80 chars)' },
              destination: { type: Type.STRING, description: 'City or region destination' },
              departureDate: { type: Type.STRING, description: 'Departure date in YYYY-MM-DD format' },
              returnDate: { type: Type.STRING, description: 'Return date in YYYY-MM-DD format' },
              transportMode: {
                type: Type.STRING,
                description: 'One of flight, rail, bus, car',
              },
              notes: {
                type: Type.STRING,
                description: 'Brief day-by-day itinerary outline and practical reminders',
              },
            },
            required: ['isRelevant', 'title', 'destination', 'departureDate', 'returnDate', 'transportMode', 'notes'],
          },
        },
      });

      const jsonText = (response.text ?? '').trim();
      if (!jsonText) {
        res.status(502).json({ error: 'Unable to structure trip draft. Please try again.' });
        return;
      }

      const parsed = JSON.parse(jsonText) as Record<string, string | boolean>;
      if (parsed.isRelevant === false) {
        res.status(400).json({
          error: 'This request is not relevant to my project (travel50X). Please describe a trip or travel destination.',
        });
        return;
      }

      const { isRelevant: _ignored, ...draft } = parsed;
      res.json({ draft });
    } catch (error) {
      const mapped = getUpstreamErrorMessage(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`travel50X server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
