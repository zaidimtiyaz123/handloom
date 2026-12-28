import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Restrict CORS to same-origin / configured APP_URL / local dev
const allowedOrigins = new Set<string>([
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
]);
if (process.env.APP_URL) {
  try {
    allowedOrigins.add(new URL(process.env.APP_URL).origin);
  } catch {
    // ignore malformed APP_URL
  }
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin) || /\.run\.app$/.test(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// -------------------------------------------------------------
// Security Helpers: Password Hashing & Signed Session Tokens
// -------------------------------------------------------------
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

type UserRole = 'Weaver' | 'Designer' | 'Customer' | 'Cooperative' | 'Admin';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  region: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  region: string;
}

interface SessionPayload {
  uid: string;
  role: UserRole;
  email: string;
  exp: number;
  jti: string;
}

const usersByEmail = new Map<string, StoredUser>();
const usersById = new Map<string, StoredUser>();
const revokedTokenIds = new Set<string>();

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(user: StoredUser): string {
  const payload: SessionPayload = {
    uid: user.id,
    role: user.role,
    email: user.email,
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function toPublicUser(u: StoredUser): PublicUser {
  return { id: u.id, name: u.name, email: u.email, role: u.role, region: u.region };
}

function hasAnyAdmin(): boolean {
  for (const u of usersById.values()) {
    if (u.role === 'Admin') return true;
  }
  return false;
}

// Seed initial admin ONLY from explicit environment variables (no hardcoded passwords!)
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 8) {
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const { salt, hash } = hashPassword(process.env.ADMIN_PASSWORD);
  const adminUser: StoredUser = {
    id: 'usr-admin-env',
    name: 'Platform Administrator',
    email,
    role: 'Admin',
    region: 'India',
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  usersByEmail.set(email, adminUser);
  usersById.set(adminUser.id, adminUser);
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  tokenJti?: string;
}

function extractBearerUser(req: AuthedRequest): StoredUser | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = usersById.get(payload.uid);
  if (!user) return null;
  req.tokenJti = payload.jti;
  return user;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  if (user.role !== 'Admin') {
    res.status(403).json({ error: 'Forbidden: administrator access required.' });
    return;
  }
  req.authUser = user;
  next();
}

// -------------------------------------------------------------
// In-Memory Audit Stores (starts empty; records only real events)
// -------------------------------------------------------------
interface ServerLoginLog {
  id: string;
  userId: string;
  userName: string;
  email: string;
  role: string;
  timestamp: string;
  userAgent: string;
  ipAddress: string;
}

interface ServerSearchLog {
  id: string;
  userId: string;
  userName: string;
  query: string;
  timestamp: string;
}

const loginAuditLogs: ServerLoginLog[] = [];
const searchAuditLogs: ServerSearchLog[] = [];

// -------------------------------------------------------------
// Gemini Client (Server-Side Env Only) & Generation Rate Cap
// -------------------------------------------------------------
const geminiApiKey = process.env.GEMINI_API_KEY;
const isGeminiConfigured = Boolean(geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY');

const ai: GoogleGenAI | null = isGeminiConfigured
  ? new GoogleGenAI({
      apiKey: geminiApiKey!,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const AI_GENERATION_CAP = Math.max(1, Number(process.env.AI_GENERATION_CAP) || 20);
let generationDayKey = new Date().toISOString().slice(0, 10);
let generationCountToday = 0;

function checkAndResetGenerationWindow() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== generationDayKey) {
    generationDayKey = today;
    generationCountToday = 0;
  }
}

function getGenerationUsage() {
  checkAndResetGenerationWindow();
  return {
    day: generationDayKey,
    count: generationCountToday,
    cap: AI_GENERATION_CAP,
    remaining: Math.max(0, AI_GENERATION_CAP - generationCountToday),
  };
}

function extractColorMetaFromPrompt(promptText: string): {
  colorName: string;
  colorHex: string;
  fabric: string;
  motifs: string[];
} {
  const p = promptText.toLowerCase();
  let fabric = 'Silk Handloom';
  if (p.includes('kanjeevaram') || p.includes('kanchipuram')) fabric = 'Kanjeevaram Silk';
  else if (p.includes('banarasi') || p.includes('brocade')) fabric = 'Banarasi Brocade Silk';
  else if (p.includes('ilkal')) fabric = 'Ilkal Silk';
  else if (p.includes('mysore')) fabric = 'Mysore Silk Crepe';
  else if (p.includes('chanderi')) fabric = 'Chanderi Silk Cotton';
  else if (p.includes('paithani')) fabric = 'Paithani Silk';
  else if (p.includes('tussar')) fabric = 'Tussar Silk';
  else if (p.includes('kasavu')) fabric = 'Kasavu Kerala Silk';
  else if (p.includes('pochampally') || p.includes('ikat')) fabric = 'Pochampally Ikat Silk';

  const motifs: string[] = [];
  if (p.includes('peacock') || p.includes('mayil')) motifs.push('Mayil Peacock');
  if (p.includes('lotus') || p.includes('kamala')) motifs.push('Kamala Lotus');
  if (p.includes('mango') || p.includes('paisley') || p.includes('kalka')) motifs.push('Kalka Paisley');
  if (p.includes('elephant') || p.includes('gaja')) motifs.push('Gaja Elephant');
  if (p.includes('temple') || p.includes('mokkulu') || p.includes('gopuram')) motifs.push('Temple Border');
  if (p.includes('rudraksha')) motifs.push('Rudraksha');
  if (motifs.length === 0) motifs.push('Zari Border', 'Traditional Motif');

  if (p.includes('navy')) return { colorName: 'Navy Blue', colorHex: '#1B2A4A', fabric, motifs };
  if (p.includes('royal blue') || p.includes('blue') || p.includes('indigo')) return { colorName: 'Royal Blue', colorHex: '#1F4FBF', fabric, motifs };
  if (p.includes('emerald') || p.includes('bottle green') || p.includes('green')) return { colorName: 'Emerald Green', colorHex: '#1F6B45', fabric, motifs };
  if (p.includes('mustard') || p.includes('yellow') || p.includes('turmeric')) return { colorName: 'Mustard Gold', colorHex: '#D9A520', fabric, motifs };
  if (p.includes('pink') || p.includes('rani') || p.includes('magenta') || p.includes('rose')) return { colorName: 'Rani Pink', colorHex: '#D63384', fabric, motifs };
  if (p.includes('purple') || p.includes('violet') || p.includes('plum')) return { colorName: 'Imperial Purple', colorHex: '#5B2A86', fabric, motifs };
  if (p.includes('black') || p.includes('charcoal') || p.includes('obsidian')) return { colorName: 'Obsidian Black', colorHex: '#1C1C1C', fabric, motifs };
  if (p.includes('cream') || p.includes('ivory') || p.includes('white')) return { colorName: 'Ivory Cream', colorHex: '#F1E4CE', fabric, motifs };
  if (p.includes('crimson') || p.includes('red') || p.includes('scarlet') || p.includes('vermilion')) return { colorName: 'Crimson Red', colorHex: '#C41E3A', fabric, motifs };
  return { colorName: 'Wine Maroon', colorHex: '#722F37', fabric, motifs };
}

async function verifyImageNotBlankOrBlack(base64Data: string): Promise<{ ok: boolean; reason?: string; mimeType?: string }> {
  try {
    const buf = Buffer.from(base64Data, 'base64');
    if (buf.length < 2048) {
      return { ok: false, reason: 'Returned image payload was unexpectedly empty or corrupt.' };
    }
    const meta = await sharp(buf).metadata();
    if (!meta.width || !meta.height) {
      return { ok: false, reason: 'Returned image could not be decoded.' };
    }
    const stats = await sharp(buf).stats();
    const channels = stats.channels.slice(0, 3);
    const avgMean = channels.reduce((s, c) => s + c.mean, 0) / channels.length;
    const avgStd = channels.reduce((s, c) => s + c.stdev, 0) / channels.length;
    if (avgMean < 5 && avgStd < 4) {
      return { ok: false, reason: 'Generated image was blank/black and was rejected.' };
    }
    const fmt = meta.format ? String(meta.format).toLowerCase() : 'png';
    return { ok: true, mimeType: `image/${fmt === 'jpg' ? 'jpeg' : fmt}` };
  } catch {
    return { ok: false, reason: 'Returned image data could not be validated.' };
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
  const statusCode = (err as { status?: number })?.status || (statusMatch ? Number(statusMatch[1]) : 502);

  if (raw.includes('limit: 0') || (statusCode === 429 && raw.toLowerCase().includes('free tier'))) {
    return {
      status: 429,
      message: 'Image generation quota is unavailable on this API tier (Free Tier allows 0 image generations per minute). Please enable billing on the hosted API key to generate new saree images.',
    };
  }
  if (statusCode === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Image generation rate limit reached. Please wait a moment and try again.' };
  }
  if (statusCode === 401 || statusCode === 403 || raw.toLowerCase().includes('api key')) {
    return { status: 503, message: 'The hosted image generation service rejected server credentials. Contact the site administrator.' };
  }
  if (raw.toLowerCase().includes('timeout') || raw.toLowerCase().includes('abort')) {
    return { status: 504, message: 'Image generation timed out. Please try again with a simpler description.' };
  }
  return { status: statusCode >= 400 && statusCode < 600 ? statusCode : 502, message: `Image generation failed: ${raw.slice(0, 220)}` };
}

// -------------------------------------------------------------
// Registered Product Catalog (Source of truth for QR Verify)
// -------------------------------------------------------------
interface RegisteredProduct {
  id: string;
  code: string;
  name: string;
  fabric: string;
  weave: string;
  priceInr: number;
  artisanId: string;
  artisanName: string;
  region: string;
  available: boolean;
  customizable: boolean;
  description: string;
  registeredDate: string;
  registryStatus: 'Sample Catalog Entry';
}

const REGISTERED_PRODUCTS: RegisteredProduct[] = [
  {
    id: 'prod-1',
    code: 'HL-MYS-8821',
    name: 'Mysore Heritage Pure Silk Crepe Saree',
    fabric: 'Mulberry Silk Crepe (120 GSM)',
    weave: 'Hand-operated Jacquard Loom',
    priceInr: 28500,
    artisanId: 'art-3',
    artisanName: 'Manjunatha B. Gowda',
    region: 'Mysore, Karnataka',
    available: true,
    customizable: true,
    description: 'Deep wine-maroon silk saree with gold zari temple border and lotus buttas. Listed as a sample catalog entry for demonstration.',
    registeredDate: '2026-09-15',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-2',
    code: 'HL-KAN-9932',
    name: 'Kanjeevaram Bridal Korvai Contrast Saree',
    fabric: 'Heavy Weight 3-ply Kanchi Silk',
    weave: 'Traditional Korvai 3-Shuttle Interlocking',
    priceInr: 46200,
    artisanId: 'art-2',
    artisanName: 'Rukmini Devi Krishnan',
    region: 'Kanchipuram, Tamil Nadu',
    available: true,
    customizable: true,
    description: 'Peacock emerald green ground with crimson contrast border and rich zari pallu depicting Mayil motifs.',
    registeredDate: '2026-08-20',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-3',
    code: 'HL-ILK-5510',
    name: 'Traditional Ilkal Cotton-Silk Festive Saree',
    fabric: 'Silk Warp with Fine Mercerised Cotton Weft',
    weave: 'North Karnataka Pit Loom with Kondi Technique',
    priceInr: 8900,
    artisanId: 'art-1',
    artisanName: 'Basavarajappa Shettar',
    region: 'Ilkal, Bagalkot, Karnataka',
    available: true,
    customizable: true,
    description: 'Bagalkot weave with Chikki Paras border and red-and-white striped Tope Teni pallu.',
    registeredDate: '2026-09-28',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-4',
    code: 'HL-POC-7724',
    name: 'Pochampally Double Ikat Silk Saree',
    fabric: 'Pure Mulberry Silk',
    weave: 'Geometric Double Ikat Tie-and-Dye',
    priceInr: 21500,
    artisanId: 'art-5',
    artisanName: 'Narayana Murthy Konda',
    region: 'Pochampally, Telangana',
    available: true,
    customizable: false,
    description: 'Geometric double ikat in mustard yellow and indigo black.',
    registeredDate: '2026-07-14',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-5',
    code: 'HL-CHA-3319',
    name: 'Chanderi Gold Ashrafi Gossamer Saree',
    fabric: 'Silk-Cotton Sheer (Katan & Dangi)',
    weave: 'Ek-Naliya Traditional Handloom',
    priceInr: 16800,
    artisanId: 'art-4',
    artisanName: 'Padmavati Bai Varma',
    region: 'Chanderi, Madhya Pradesh',
    available: true,
    customizable: true,
    description: 'Featherlight sheer saree with delicate coin roundel motifs and fine border.',
    registeredDate: '2026-10-02',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-6',
    code: 'HL-BAN-1108',
    name: 'Banarasi Raktambari Kadhwa Silk Saree',
    fabric: 'Katan Pure Silk with Zari Weft',
    weave: 'Hand-interlocked Kadhwa Brocade',
    priceInr: 54000,
    artisanId: 'art-6',
    artisanName: 'Govind Prasad Ansari',
    region: 'Varanasi, Uttar Pradesh',
    available: false,
    customizable: true,
    description: 'Wedding red brocade with floral vine jaal in antique gold zari.',
    registeredDate: '2026-06-11',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-7',
    code: 'HL-PAI-4421',
    name: 'Paithani Morbangdi Royal Purple Silk Saree',
    fabric: 'Pure Mulberry Silk with Muga Accents',
    weave: 'Tapestry Weaving with Zari Pallu',
    priceInr: 38500,
    artisanId: 'art-7',
    artisanName: 'Dnyaneshwar Sonawane',
    region: 'Yeola, Nashik, Maharashtra',
    available: true,
    customizable: true,
    description: 'Imperial purple drape featuring the Morbangdi peacock pallu motif.',
    registeredDate: '2026-09-10',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-8',
    code: 'HL-SAM-6602',
    name: 'Sambalpuri Bandha Pasapalli Ikat Saree',
    fabric: 'Handspun Tussar Silk',
    weave: 'Odisha Bandhakala Resist Tie-Dye',
    priceInr: 24000,
    artisanId: 'art-8',
    artisanName: 'Suresh Kumar Meher',
    region: 'Bargarh, Odisha',
    available: true,
    customizable: true,
    description: 'Pasapalli checkerboard weave with conch and rudraksha borders.',
    registeredDate: '2026-08-15',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-9',
    code: 'HL-UPP-8819',
    name: 'Uppada Pure Silk Jamdani Floral Jal Saree',
    fabric: 'Fine Mulberry Silk',
    weave: 'Supplementary Weft Jamdani',
    priceInr: 32000,
    artisanId: 'art-9',
    artisanName: 'Satyanarayana Varma',
    region: 'East Godavari, Andhra Pradesh',
    available: true,
    customizable: true,
    description: 'Lightweight drape with hand-inserted floral buttas.',
    registeredDate: '2026-09-01',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-10',
    code: 'HL-BAL-2290',
    name: 'Baluchari Ramayana Narrative Silk Saree',
    fabric: 'Murshidabad Mulberry Silk',
    weave: 'Jacquard Figurative Narrative Brocade',
    priceInr: 42000,
    artisanId: 'art-10',
    artisanName: 'Biren Mondal',
    region: 'Bishnupur, Bankura, West Bengal',
    available: true,
    customizable: false,
    description: 'Maroon silk depicting classical narrative scenes along pallu panels.',
    registeredDate: '2026-07-28',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-11',
    code: 'HL-KAS-5503',
    name: 'Balaramapuram Kasavu Gold Zari Temple Saree',
    fabric: 'Combed Cotton with Zari Pallu',
    weave: 'Kerala Handloom Frame Loom',
    priceInr: 14500,
    artisanId: 'art-11',
    artisanName: 'Raveendran Nair',
    region: 'Thiruvananthapuram, Kerala',
    available: true,
    customizable: true,
    description: 'Off-white cream Kasavu saree with gold zari borders.',
    registeredDate: '2026-09-05',
    registryStatus: 'Sample Catalog Entry',
  },
  {
    id: 'prod-12',
    code: 'HL-TUS-7711',
    name: 'Bhagalpur Ahimsa Tussar Gicha Silk Saree',
    fabric: 'Tussar & Gicha Yarn',
    weave: 'Throw-Shuttle Pit Loom',
    priceInr: 19800,
    artisanId: 'art-12',
    artisanName: 'Mohammad Tariq Ansari',
    region: 'Bhagalpur, Bihar',
    available: true,
    customizable: true,
    description: 'Earthy golden raw silk texture with natural slub yarn variations.',
    registeredDate: '2026-08-30',
    registryStatus: 'Sample Catalog Entry',
  },
];

// -------------------------------------------------------------
// Commission Deals Store (Empty by default — only real submissions)
// -------------------------------------------------------------
interface ServerCommissionDeal {
  id: string;
  clientUserId: string;
  clientName: string;
  clientEmail: string;
  artisanId: string;
  artisanName: string;
  artisanRegion: string;
  sareeTitle: string;
  occasion: string;
  weaveCluster: string;
  fabricGrade: string;
  primaryHex: string;
  primaryColorName: string;
  borderHex?: string;
  palluHex?: string;
  zariType: string;
  dealAmountInr: number;
  platformCommissionRate: number;
  platformCommissionEarned: number;
  artisanPayout: number;
  welfareContribution: number;
  status: 'In Discussion' | 'Proof Ready' | 'Deal Approved' | 'Loom Setup' | 'Weaving Active' | 'Payout Settled';
  clientNotes: string;
  designerNotes?: string;
  proofImageUrl?: string;
  deliveryDate: string;
  createdAt: string;
  updatedAt: string;
  paymentRef?: string;
  payoutRef?: string;
}

let activeCommissionRatePercent = 10;
const commissionDealsStore: ServerCommissionDeal[] = [];

// -------------------------------------------------------------
// Public Health & QR Verification
// -------------------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  const usage = getGenerationUsage();
  res.json({
    status: 'ok',
    aiGenerationAvailable: isGeminiConfigured && usage.remaining > 0,
    usage,
    serverTime: new Date().toISOString(),
  });
});

app.get('/api/verify/:code', (req: Request, res: Response) => {
  const rawCode = String(req.params.code || '').trim().toUpperCase();
  if (!rawCode || rawCode.length < 4 || rawCode.length > 40) {
    res.status(400).json({ found: false, code: rawCode, message: 'Please enter a valid registration code.' });
    return;
  }

  const product = REGISTERED_PRODUCTS.find((p) => p.code.toUpperCase() === rawCode);
  if (!product) {
    res.status(404).json({
      found: false,
      code: rawCode,
      message: 'Not found — could not verify',
    });
    return;
  }

  res.json({
    found: true,
    product,
  });
});

// -------------------------------------------------------------
// Authentication Endpoints (Real Scrypt Passwords + Signed Tokens)
// -------------------------------------------------------------
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  role: z.enum(['Customer', 'Designer', 'Weaver', 'Cooperative']),
  region: z.string().trim().max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

const bootstrapAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(10).max(128),
  passcode: z.string().optional(),
});

app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
  res.json({ adminExists: hasAnyAdmin() });
});

app.post('/api/auth/bootstrap-admin', (req: Request, res: Response) => {
  if (hasAnyAdmin()) {
    res.status(409).json({ error: 'An administrator account already exists. Please sign in.' });
    return;
  }
  const parsed = bootstrapAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid name, email, and a password of at least 10 characters.' });
    return;
  }
  if (process.env.ADMIN_BOOTSTRAP_PASSCODE && parsed.data.passcode !== process.env.ADMIN_BOOTSTRAP_PASSCODE) {
    res.status(403).json({ error: 'Invalid setup passcode.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  if (usersByEmail.has(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const { salt, hash } = hashPassword(parsed.data.password);
  const adminUser: StoredUser = {
    id: 'usr-' + crypto.randomUUID(),
    name: parsed.data.name,
    email,
    role: 'Admin',
    region: 'India',
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  usersByEmail.set(email, adminUser);
  usersById.set(adminUser.id, adminUser);

  const token = signToken(adminUser);
  loginAuditLogs.unshift({
    id: 'log-' + crypto.randomUUID(),
    userId: adminUser.id,
    userName: adminUser.name,
    email: adminUser.email,
    role: adminUser.role,
    timestamp: new Date().toISOString(),
    userAgent: String(req.headers['user-agent'] || 'Web Browser'),
    ipAddress: req.ip || 'unknown',
  });
  res.status(201).json({ success: true, token, user: toPublicUser(adminUser) });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  // Explicitly reject any attempt to self-register as Admin
  if (req.body && String(req.body.role || '').toLowerCase() === 'admin') {
    res.status(403).json({ error: 'Self-registration as Administrator is not permitted.' });
    return;
  }
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid name, email, role, and password (minimum 8 characters).' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  if (usersByEmail.has(email)) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const { salt, hash } = hashPassword(parsed.data.password);
  const user: StoredUser = {
    id: 'usr-' + crypto.randomUUID(),
    name: parsed.data.name,
    email,
    role: parsed.data.role,
    region: parsed.data.region || 'India',
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };
  usersByEmail.set(email, user);
  usersById.set(user.id, user);

  const token = signToken(user);
  loginAuditLogs.unshift({
    id: 'log-' + crypto.randomUUID(),
    userId: user.id,
    userName: user.name,
    email: user.email,
    role: user.role,
    timestamp: new Date().toISOString(),
    userAgent: String(req.headers['user-agent'] || 'Web Browser'),
    ipAddress: req.ip || 'unknown',
  });
  if (loginAuditLogs.length > 200) loginAuditLogs.pop();

  res.status(201).json({ success: true, token, user: toPublicUser(user) });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter your email and password.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const user = usersByEmail.get(email);
  if (!user || !verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signToken(user);
  loginAuditLogs.unshift({
    id: 'log-' + crypto.randomUUID(),
    userId: user.id,
    userName: user.name,
    email: user.email,
    role: user.role,
    timestamp: new Date().toISOString(),
    userAgent: String(req.headers['user-agent'] || 'Web Browser'),
    ipAddress: req.ip || 'unknown',
  });
  if (loginAuditLogs.length > 200) loginAuditLogs.pop();

  res.json({ success: true, token, user: toPublicUser(user) });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: toPublicUser(req.authUser!) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.tokenJti) {
    revokedTokenIds.add(req.tokenJti);
  }
  res.json({ success: true });
});

// -------------------------------------------------------------
// AI Endpoints (Hosted Gemini API via Interactions API only)
// -------------------------------------------------------------
const generateSchema = z.object({
  prompt: z.string().trim().min(5).max(800),
  aspectRatio: z.enum(['1:1', '3:4', '4:3', '4:5', '9:16', '16:9']).optional(),
  traditionalFusionRatio: z.number().min(0).max(100).optional(),
  negativePrompt: z.string().max(400).optional(),
});

app.get('/api/ai/usage', (_req: Request, res: Response) => {
  res.json(getGenerationUsage());
});

app.post('/api/ai/generate', async (req: Request, res: Response): Promise<void> => {
  const startTime = Date.now();
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Please provide a saree description between 5 and 800 characters.' });
    return;
  }

  checkAndResetGenerationWindow();
  if (generationCountToday >= AI_GENERATION_CAP) {
    res.status(429).json({
      success: false,
      limitReached: true,
      usage: getGenerationUsage(),
      error: `Daily generation limit reached (${generationCountToday}/${AI_GENERATION_CAP}). Please try again tomorrow.`,
    });
    return;
  }

  if (!ai) {
    res.status(503).json({
      success: false,
      usage: getGenerationUsage(),
      error: 'Image generation is currently unavailable because the server has no configured API key.',
    });
    return;
  }

  const { prompt, aspectRatio = '3:4', negativePrompt } = parsed.data;
  const effectiveRatio = aspectRatio === '4:5' ? '3:4' : aspectRatio;

  const systemInstruction =
    "Full-length Indian handloom saree draped on a studio mannequin, plain warm-beige backdrop, soft natural daylight, realistic silk sheen, clearly visible woven zari border and pallu, sharp textile thread detail, no text, no watermark, no human faces.";
  const finalPrompt = `${systemInstruction} Subject: ${prompt}. Avoid: ${negativePrompt || 'distorted borders, text, watermarks, faces, blurry texture'}.`;
  const modelName = process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-lite-image';

  try {
    generationCountToday += 1;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);

    let interaction: { output_image?: { data?: string; mime_type?: string } };
    try {
      interaction = (await ai.interactions.create(
        {
          model: modelName,
          input: finalPrompt,
          response_format: {
            type: 'image',
            aspect_ratio: effectiveRatio as '1:1' | '3:4' | '4:3' | '9:16' | '16:9',
          },
          store: false,
        } as Parameters<typeof ai.interactions.create>[0],
        { signal: controller.signal }
      )) as unknown as { output_image?: { data?: string; mime_type?: string } };
    } finally {
      clearTimeout(timeoutId);
    }

    const base64 = interaction?.output_image?.data;
    if (!base64) {
      generationCountToday = Math.max(0, generationCountToday - 1);
      res.status(502).json({
        success: false,
        usage: getGenerationUsage(),
        error: 'The image generator returned no image for this prompt. Please try rephrasing your description.',
      });
      return;
    }

    const check = await verifyImageNotBlankOrBlack(base64);
    if (!check.ok) {
      generationCountToday = Math.max(0, generationCountToday - 1);
      res.status(502).json({
        success: false,
        usage: getGenerationUsage(),
        error: check.reason || 'Generated image failed quality validation.',
      });
      return;
    }

    const mimeType = interaction?.output_image?.mime_type || check.mimeType || 'image/png';
    const meta = extractColorMetaFromPrompt(prompt);

    res.json({
      success: true,
      imageUrl: `data:${mimeType};base64,${base64}`,
      colorName: meta.colorName,
      colorHex: meta.colorHex,
      fabric: meta.fabric,
      motifs: meta.motifs,
      durationMs: Date.now() - startTime,
      usage: getGenerationUsage(),
    });
  } catch (err: unknown) {
    // Refund count on upstream failure/quota rejection so users aren't blocked by failed calls
    generationCountToday = Math.max(0, generationCountToday - 1);
    const { status, message } = formatGeminiError(err);
    res.status(status).json({
      success: false,
      error: message,
      usage: getGenerationUsage(),
    });
  }
});

// Prompt Enhancement (honest error on failure; no fake hardcoded response)
app.post('/api/ai/enhance-prompt', async (req: Request, res: Response): Promise<void> => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ success: false, error: 'Prompt is required.' });
    return;
  }
  if (!ai) {
    res.status(503).json({ success: false, error: 'Prompt enhancement service is currently unavailable.' });
    return;
  }
  try {
    const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';
    const interaction = (await ai.interactions.create({
      model: textModel,
      input: `You are a master Indian handloom textile designer. Enhance this saree description into a vivid, culturally accurate visual prompt using traditional terms (zari, pallu, butta, border, katan silk, korvai). Maximum 280 characters. Return only the enhanced prompt.\nOriginal: "${prompt}"\nContext: ${JSON.stringify(req.body?.context || {})}`,
      store: false,
    } as Parameters<typeof ai.interactions.create>[0])) as unknown as { output_text?: string };

    const enhanced = interaction?.output_text?.trim();
    if (!enhanced) {
      res.status(502).json({ success: false, error: 'Prompt enhancement returned an empty response.' });
      return;
    }
    res.json({ success: true, enhancedPrompt: enhanced });
  } catch (err: unknown) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ success: false, error: message });
  }
});

// Reference Image Analysis (real MIME/size validation + honest errors)
app.post('/api/ai/analyse-reference', async (req: Request, res: Response): Promise<void> => {
  const { image, mimeType = 'image/jpeg' } = req.body || {};
  if (!image || typeof image !== 'string') {
    res.status(400).json({ success: false, error: 'Image data is required.' });
    return;
  }
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedMimes.includes(String(mimeType))) {
    res.status(400).json({ success: false, error: 'Only JPEG, PNG, and WebP images are supported.' });
    return;
  }
  if (!ai) {
    res.status(503).json({ success: false, error: 'Reference image analysis is currently unavailable.' });
    return;
  }

  try {
    const cleanBase64 = image.includes('base64,') ? image.split('base64,')[1] : image;
    const byteLen = Buffer.byteLength(cleanBase64, 'base64');
    if (byteLen > 5 * 1024 * 1024) {
      res.status(413).json({ success: false, error: 'Uploaded image exceeds the 5 MB limit.' });
      return;
    }

    const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';
    const interaction = (await ai.interactions.create({
      model: textModel,
      input: [
        {
          type: 'image',
          data: cleanBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: 'Analyze this saree textile image. Identify probable fabric type, dominant colours, visible traditional Indian motifs, and border style. Reply strictly as JSON with keys: detectedFabric (string), detectedColours (string[]), detectedMotifs (string[]), detectedBorder (string), summary (string).',
        },
      ],
      store: false,
    } as Parameters<typeof ai.interactions.create>[0])) as unknown as { output_text?: string };

    const rawText = (interaction?.output_text || '').trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    if (!rawText) {
      res.status(502).json({ success: false, error: 'Image analysis returned no output.' });
      return;
    }
    const parsed = JSON.parse(rawText);
    res.json({ success: true, ...parsed });
  } catch (err: unknown) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ success: false, error: message });
  }
});

// Explain Design Heritage
app.post('/api/ai/explain-design', async (req: Request, res: Response): Promise<void> => {
  if (!ai) {
    res.status(503).json({ error: 'Design heritage analysis is currently unavailable.' });
    return;
  }
  try {
    const design = req.body || {};
    const textModel = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash';
    const interaction = (await ai.interactions.create({
      model: textModel,
      input: `Explain the textile heritage and symbolism of this Indian saree design in 2 concise paragraphs:\nFabric: ${design.fabric || 'Silk'}\nColour: ${design.currentColor?.name || 'Traditional'}\nBorder: ${design.borderStyle || 'Zari border'}\nMotifs: ${(design.motifs || []).join(', ')}\nRegion: ${design.region || 'India'}\nOccasion: ${design.occasion || 'Festive'}\nClearly distinguish traditional facts from stylistic interpretation.`,
      store: false,
    } as Parameters<typeof ai.interactions.create>[0])) as unknown as { output_text?: string };

    res.json({ explanation: interaction?.output_text?.trim() || 'Explanation unavailable.' });
  } catch (err: unknown) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// -------------------------------------------------------------
// Search Logging (no PII for anonymous visitors)
// -------------------------------------------------------------
app.post('/api/search/log', (req: AuthedRequest, res: Response) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 200) : '';
  if (query) {
    const authed = extractBearerUser(req);
    searchAuditLogs.unshift({
      id: 'sch-' + crypto.randomUUID(),
      userId: authed ? authed.id : 'guest',
      userName: authed ? authed.name : 'Visitor',
      query,
      timestamp: new Date().toISOString(),
    });
    if (searchAuditLogs.length > 200) searchAuditLogs.pop();
  }
  res.json({ success: true });
});

// -------------------------------------------------------------
// Deals & Commission Endpoints (Authenticated + Role-Scoped)
// -------------------------------------------------------------
const createDealSchema = z.object({
  artisanId: z.string().min(1).max(60),
  artisanName: z.string().min(1).max(120),
  artisanRegion: z.string().min(1).max(120),
  sareeTitle: z.string().trim().min(3).max(160),
  occasion: z.string().max(120).optional(),
  weaveCluster: z.string().max(120).optional(),
  fabricGrade: z.string().max(120).optional(),
  primaryHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  primaryColorName: z.string().max(60).optional(),
  borderHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  palluHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  zariType: z.string().max(120).optional(),
  dealAmountInr: z.number().min(1000).max(5000000),
  clientNotes: z.string().max(1000).optional(),
  deliveryDate: z.string().max(20).optional(),
  proofImageUrl: z.string().max(400).optional(),
});

// Public commission rate summary (no private user data)
app.get('/api/commission-rate', (_req: Request, res: Response) => {
  res.json({
    ratePercent: activeCommissionRatePercent,
    split: {
      platformPercent: activeCommissionRatePercent,
      artisanPercent: 95 - activeCommissionRatePercent,
      welfarePercent: 5,
    },
  });
});

// User-scoped deals list (Admin sees all; regular users see ONLY their own deals)
app.get('/api/deals', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  if (user.role === 'Admin') {
    res.json(commissionDealsStore);
    return;
  }
  res.json(commissionDealsStore.filter((d) => d.clientUserId === user.id));
});

app.post('/api/deals/create', requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = createDealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Please complete all required deal details with a valid budget.' });
    return;
  }

  const d = parsed.data;
  const user = req.authUser!;
  const amount = Math.round(d.dealAmountInr);
  const rate = activeCommissionRatePercent;
  const platformCommissionEarned = Math.round((amount * rate) / 100);
  const welfareContribution = Math.round(amount * 0.05);
  const artisanPayout = amount - platformCommissionEarned - welfareContribution;

  const newDeal: ServerCommissionDeal = {
    id: `DEAL-${Date.now().toString().slice(-6)}`,
    clientUserId: user.id,
    clientName: user.name,
    clientEmail: user.email,
    artisanId: d.artisanId,
    artisanName: d.artisanName,
    artisanRegion: d.artisanRegion,
    sareeTitle: d.sareeTitle,
    occasion: d.occasion || 'Festive',
    weaveCluster: d.weaveCluster || 'Handloom Cluster',
    fabricGrade: d.fabricGrade || 'Pure Silk',
    primaryHex: d.primaryHex || '#722F37',
    primaryColorName: d.primaryColorName || 'Wine Maroon',
    borderHex: d.borderHex || '#C9A24B',
    palluHex: d.palluHex || d.primaryHex || '#722F37',
    zariType: d.zariType || 'Zari Weft',
    dealAmountInr: amount,
    platformCommissionRate: rate,
    platformCommissionEarned,
    artisanPayout,
    welfareContribution,
    status: 'Proof Ready',
    clientNotes: d.clientNotes || '',
    designerNotes: 'Submitted for administrator review and loom scheduling.',
    proofImageUrl: d.proofImageUrl || '/assets/aistudio/saree_base.jpeg',
    deliveryDate: d.deliveryDate || new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 10),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  commissionDealsStore.unshift(newDeal);
  res.status(201).json({ success: true, deal: newDeal });
});

// -------------------------------------------------------------
// STRICT ADMIN-ONLY Endpoints
// -------------------------------------------------------------
app.get('/api/admin/login-history', requireAdmin, (_req: Request, res: Response) => {
  res.json(loginAuditLogs);
});

app.get('/api/admin/search-history', requireAdmin, (_req: Request, res: Response) => {
  res.json(searchAuditLogs);
});

app.get('/api/admin/commission-rate', requireAdmin, (_req: Request, res: Response) => {
  res.json({
    ratePercent: activeCommissionRatePercent,
    split: {
      platformPercent: activeCommissionRatePercent,
      artisanPercent: 95 - activeCommissionRatePercent,
      welfarePercent: 5,
    },
  });
});

app.post('/api/admin/commission-rate', requireAdmin, (req: Request, res: Response) => {
  const num = Number(req.body?.ratePercent);
  if (Number.isFinite(num) && num >= 2 && num <= 25) {
    activeCommissionRatePercent = Math.round(num);
    res.json({ success: true, ratePercent: activeCommissionRatePercent });
  } else {
    res.status(400).json({ error: 'Commission rate must be between 2% and 25%.' });
  }
});

app.get('/api/admin/commission-summary', requireAdmin, (_req: Request, res: Response) => {
  const approvedDeals = commissionDealsStore.filter(
    (d) =>
      d.status === 'Deal Approved' ||
      d.status === 'Loom Setup' ||
      d.status === 'Weaving Active' ||
      d.status === 'Payout Settled'
  );
  const settledDeals = commissionDealsStore.filter((d) => d.status === 'Payout Settled');

  res.json({
    totalGmvInr: approvedDeals.reduce((sum, d) => sum + d.dealAmountInr, 0),
    totalPlatformCommissionInr: approvedDeals.reduce((sum, d) => sum + d.platformCommissionEarned, 0),
    totalArtisanPayoutsInr: settledDeals.reduce((sum, d) => sum + d.artisanPayout, 0),
    totalWelfareFundInr: approvedDeals.reduce((sum, d) => sum + d.welfareContribution, 0),
    totalDealsCount: commissionDealsStore.length,
    settledDealsCount: settledDeals.length,
    activeCommissionRatePercent,
  });
});

app.get('/api/admin/generation-usage', requireAdmin, (_req: Request, res: Response) => {
  res.json({
    ...getGenerationUsage(),
    geminiConfigured: isGeminiConfigured,
  });
});

app.post('/api/deals/approve-and-commission', requireAdmin, (req: Request, res: Response) => {
  const { dealId } = req.body || {};
  const deal = commissionDealsStore.find((d) => d.id === dealId);
  if (!deal) {
    res.status(404).json({ error: 'Deal not found.' });
    return;
  }

  deal.status = 'Deal Approved';
  deal.updatedAt = new Date().toISOString();
  deal.platformCommissionRate = activeCommissionRatePercent;
  deal.platformCommissionEarned = Math.round((deal.dealAmountInr * activeCommissionRatePercent) / 100);
  deal.welfareContribution = Math.round(deal.dealAmountInr * 0.05);
  deal.artisanPayout = deal.dealAmountInr - deal.platformCommissionEarned - deal.welfareContribution;
  deal.paymentRef = deal.paymentRef || `REF-${Date.now().toString().slice(-6)}`;

  res.json({
    success: true,
    deal,
    commissionCollected: deal.platformCommissionEarned,
    message: `Deal approved. Recorded platform commission of ₹${deal.platformCommissionEarned.toLocaleString('en-IN')}.`,
  });
});

app.post('/api/deals/settle-payout', requireAdmin, (req: Request, res: Response) => {
  const { dealId, payoutRef } = req.body || {};
  const deal = commissionDealsStore.find((d) => d.id === dealId);
  if (!deal) {
    res.status(404).json({ error: 'Deal not found.' });
    return;
  }
  if (deal.status === 'In Discussion' || deal.status === 'Proof Ready') {
    res.status(400).json({ error: 'Approve the deal before settling the payout.' });
    return;
  }

  deal.status = 'Payout Settled';
  deal.payoutRef = typeof payoutRef === 'string' && payoutRef.trim() ? payoutRef.trim().slice(0, 64) : `UTR-${Date.now().toString().slice(-8)}`;
  deal.updatedAt = new Date().toISOString();

  res.json({
    success: true,
    deal,
    payoutDisbursed: deal.artisanPayout,
    payoutRef: deal.payoutRef,
    message: `Payout of ₹${deal.artisanPayout.toLocaleString('en-IN')} marked settled under ref ${deal.payoutRef}.`,
  });
});

// -------------------------------------------------------------
// Vite Server Integration (Dev & Production)
// -------------------------------------------------------------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Digital Handloom Design Network server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
