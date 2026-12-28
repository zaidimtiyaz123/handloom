import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Restrict CORS to /api routes only (never block static /assets/* JS/CSS files).
// Allow same-host, local dev, configured APP_URL, *.run.app, and *.ai.studio origins.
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

const TRUSTED_HOST_ORIGIN_RE = /^https:\/\/[a-z0-9.-]+\.(run\.app|ai\.studio)$/i;

function isOriginAllowed(
  origin: string | undefined,
  headers: { host?: string | string[]; 'x-forwarded-host'?: string | string[] }
): boolean {
  if (!origin) return true;
  if (allowedOrigins.has(origin) || TRUSTED_HOST_ORIGIN_RE.test(origin)) {
    return true;
  }
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const rawHeader = headers['x-forwarded-host'] || headers.host || '';
    const rawHost = String(Array.isArray(rawHeader) ? rawHeader[0] : rawHeader)
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (rawHost && originHost === rawHost) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

app.use(
  '/api',
  cors((req, callback) => {
    const rawOrigin = req.headers.origin;
    const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;
    if (isOriginAllowed(origin, req.headers)) {
      callback(null, {
        origin: true,
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization'],
      });
    } else {
      // Never throw here — omitting CORS headers blocks cross-origin reads without returning HTTP 500.
      callback(null, { origin: false });
    }
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// -------------------------------------------------------------
// Security Helpers: Password Hashing & Signed Session Tokens
// -------------------------------------------------------------
const hasSessionSecret = Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0);
const SESSION_SECRET = hasSessionSecret
  ? process.env.SESSION_SECRET!.trim()
  : crypto.randomBytes(32).toString('hex');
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
function cleanEnvSecret(raw?: string): string {
  if (!raw) return '';
  let trimmed = raw.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const CF_ACCOUNT_ID_FROM_URL_RE = /\/accounts\/([a-zA-Z0-9_-]{6,64})(?:\/|$|['"\s?#\\])/;
const CF_BEARER_TOKEN_RE = /bearer\s+['"]?([^\s'"\\]+)/i;

function parseCloudflareSecrets(rawToken?: string, rawAccount?: string): {
  token: string;
  accountId: string;
  redactList: string[];
} {
  const cleanedToken = cleanEnvSecret(rawToken);
  const cleanedAccount = cleanEnvSecret(rawAccount);

  const bearerMatch = cleanedToken.match(CF_BEARER_TOKEN_RE);
  const extractedToken = bearerMatch?.[1] ? cleanEnvSecret(bearerMatch[1]) : cleanedToken;

  const accountFromToken = cleanedToken.match(CF_ACCOUNT_ID_FROM_URL_RE)?.[1] || '';
  const accountFromField = cleanedAccount.match(CF_ACCOUNT_ID_FROM_URL_RE)?.[1] || '';

  let finalAccountId = '';
  if (accountFromToken) {
    // Prefer account ID extracted from CLOUDFLARE_API_TOKEN URL (also covers messy/token-like CLOUDFLARE_ACCOUNT_ID).
    finalAccountId = accountFromToken;
  } else if (accountFromField) {
    finalAccountId = accountFromField;
  } else {
    finalAccountId = cleanedAccount;
  }

  const redactSet = new Set<string>();
  for (const candidate of [extractedToken, finalAccountId, cleanedToken, cleanedAccount]) {
    if (candidate && candidate.length > 5) {
      redactSet.add(candidate);
    }
  }

  return {
    token: extractedToken,
    accountId: finalAccountId,
    redactList: Array.from(redactSet),
  };
}

const cfParsed = parseCloudflareSecrets(process.env.CLOUDFLARE_API_TOKEN, process.env.CLOUDFLARE_ACCOUNT_ID);
const cloudflareApiToken = cfParsed.token;
const cloudflareAccountId = cfParsed.accountId;
const cfSecretsToRedact = cfParsed.redactList;
const isValidCfToken = Boolean(cloudflareApiToken && cloudflareApiToken.length > 5 && !/\s/.test(cloudflareApiToken));
const isValidCfAccountId = /^[a-zA-Z0-9_-]{6,64}$/.test(cloudflareAccountId);
const isCloudflareConfigured = Boolean(isValidCfToken && isValidCfAccountId);
const geminiApiKey = cleanEnvSecret(process.env.GEMINI_API_KEY);
const isGeminiConfigured = Boolean(geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY');
const nvidiaApiKey = cleanEnvSecret(process.env.NVIDIA_API_KEY);
const isNvidiaConfigured = Boolean(nvidiaApiKey && nvidiaApiKey.length > 5);
const isAnyImageProviderConfigured = isCloudflareConfigured || isNvidiaConfigured || isGeminiConfigured;

const ai: GoogleGenAI | null = isGeminiConfigured
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Remember Free-Tier-0 / zero-quota blocks temporarily so fallback visitors don't wait on Gemini
let geminiQuotaBlockedUntil = 0;

const rawGenerationCap = process.env.AI_GENERATION_CAP?.trim();
const parsedGenerationCap = rawGenerationCap ? Number(rawGenerationCap) : NaN;
const isGenerationCapConfigured = Number.isFinite(parsedGenerationCap) && parsedGenerationCap >= 1;
const AI_GENERATION_CAP = isGenerationCapConfigured ? Math.floor(parsedGenerationCap) : 0;

const hasAdminSeed = Boolean(
  process.env.ADMIN_EMAIL?.trim() &&
  process.env.ADMIN_PASSWORD &&
  process.env.ADMIN_PASSWORD.length >= 8
);
const hasBootstrapPasscode = Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim());

function getSafeConfigStatus() {
  const missing: string[] = [];
  if (!hasSessionSecret) missing.push('SESSION_SECRET');
  if (!hasAdminSeed) missing.push('ADMIN_EMAIL / ADMIN_PASSWORD');
  if (!hasBootstrapPasscode) missing.push('ADMIN_BOOTSTRAP_PASSCODE');
  if (!isGenerationCapConfigured) missing.push('AI_GENERATION_CAP');
  if (!isAnyImageProviderConfigured) missing.push('CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID / NVIDIA_API_KEY / GEMINI_API_KEY');
  return {
    configured: missing.length === 0,
    aiGenerationReady: isAnyImageProviderConfigured && isGenerationCapConfigured,
    capConfigured: isGenerationCapConfigured,
    adminReady: hasAdminSeed || hasBootstrapPasscode,
    sessionPersistent: hasSessionSecret,
    missing,
    message:
      missing.length > 0
        ? `Server setup incomplete (${missing.join(', ')} not set). Homepage, Gallery, and Colour Studio remain available, while AI generation and persistent Admin settings stay disabled until configured.`
        : null,
  };
}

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
    remaining: isGenerationCapConfigured ? Math.max(0, AI_GENERATION_CAP - generationCountToday) : 0,
    capConfigured: isGenerationCapConfigured,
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
  const configStatus = getSafeConfigStatus();
  res.json({
    status: 'ok',
    aiGenerationAvailable: configStatus.aiGenerationReady && usage.remaining > 0,
    usage,
    configStatus,
    serverTime: new Date().toISOString(),
  });
});

app.get('/api/config/status', (_req: Request, res: Response) => {
  res.json(getSafeConfigStatus());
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
  if (!hasBootstrapPasscode) {
    res.status(503).json({
      error: 'Administrator setup is disabled until ADMIN_EMAIL and ADMIN_PASSWORD (or ADMIN_BOOTSTRAP_PASSCODE) are configured on the server.',
    });
    return;
  }
  if (parsed.data.passcode !== process.env.ADMIN_BOOTSTRAP_PASSCODE) {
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

const RATIO_TO_DIMENSIONS: Record<'1:1' | '3:4' | '4:3' | '9:16' | '16:9', { width: number; height: number }> = {
  '1:1': { width: 1024, height: 1024 },
  '3:4': { width: 768, height: 1024 },
  '4:3': { width: 1024, height: 768 },
  '9:16': { width: 768, height: 1344 },
  '16:9': { width: 1344, height: 768 },
};

type ProviderTag =
  | 'cloudflare_klein'
  | 'cloudflare_schnell'
  | 'cloudflare_sdxl'
  | 'flux2'
  | 'flux3'
  | 'gemini';

const PROVIDER_DISPLAY_NAMES: Record<ProviderTag, string> = {
  cloudflare_klein: 'Cloudflare FLUX.2 Klein 4B',
  cloudflare_schnell: 'Cloudflare FLUX.1 Schnell',
  cloudflare_sdxl: 'Cloudflare SDXL',
  flux2: 'NVIDIA FLUX.2 Klein 4B',
  flux3: 'NVIDIA FLUX 3 Klein',
  gemini: 'Gemini',
};

interface ProviderGenerationResult {
  base64: string;
  mimeType: string;
  provider: ProviderTag;
}

interface ProviderError {
  provider: ProviderTag;
  status: number;
  message: string;
  refCode: string;
  validationField?: string;
  isQuotaError?: boolean;
  isFiltered?: boolean;
  isTimeout?: boolean;
}

const GENERATION_OVERALL_DEADLINE_MS = 110_000;
const MIN_REMAINING_FOR_ATTEMPT_MS = 3_000;
const MAX_NVIDIA_PROMPT_CHARS = 1900;
const EXACT_SIMPLE_RETRY_PROMPT = 'red silk fabric with gold floral border pattern, flat lay, studio light, plain background';
const PUBLIC_GENERATION_ERROR = 'Generation is unavailable right now. Please retry in a moment.';

function sanitizeFinishReasonToken(reason: string): string {
  const cleaned = reason.toUpperCase().replace(/[^A-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  return cleaned || 'FILTERED';
}

function buildRefCode(provider: ProviderTag, kind: string): string {
  return `${provider}:${kind}`;
}

function sanitizeUpstreamText(raw: string): string {
  return raw
    .replace(/(sk-|nvapi-|AIza|key=)[A-Za-z0-9_\-.]+/gi, '[redacted]')
    .replace(/https?:\/\/[^\s"'<>]+/gi, (url) => {
      try {
        const u = new URL(url);
        return u.hostname;
      } catch {
        return '[url]';
      }
    })
    .slice(0, 400)
    .trim();
}

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<{ ok: boolean; status: number; data: unknown; rawText: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const rawText = await res.text();
    let data: unknown = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data, rawText };
  } finally {
    clearTimeout(timer);
  }
}

async function generateWithGemini(
  finalPrompt: string,
  effectiveRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9',
  timeoutMs: number
): Promise<ProviderGenerationResult> {
  if (!ai) {
    throw {
      provider: 'gemini',
      status: 503,
      message: 'Gemini is not configured.',
      refCode: 'gemini_key:missing',
    } satisfies ProviderError;
  }
  const modelName = process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-lite-image';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const interaction = (await ai.interactions.create(
      {
        model: modelName,
        input: finalPrompt,
        response_format: {
          type: 'image',
          aspect_ratio: effectiveRatio,
        },
        store: false,
      } as Parameters<typeof ai.interactions.create>[0],
      { signal: controller.signal }
    )) as unknown as { output_image?: { data?: string; mime_type?: string } };

    const base64 = interaction?.output_image?.data;
    if (!base64) {
      throw {
        provider: 'gemini',
        status: 502,
        message: 'Gemini returned no image for this prompt.',
        refCode: buildRefCode('gemini', 'NO_IMAGE'),
      } satisfies ProviderError;
    }
    return {
      base64,
      mimeType: interaction?.output_image?.mime_type || 'image/png',
      provider: 'gemini',
    };
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'provider' in err && 'refCode' in err) {
      throw err;
    }
    const raw = err instanceof Error ? err.message : String(err);
    const lower = raw.toLowerCase();
    const isQuotaError =
      lower.includes('limit: 0') ||
      lower.includes('free tier') ||
      lower.includes('resource_exhausted') ||
      /\b429\b/.test(raw);
    if (isQuotaError) {
      geminiQuotaBlockedUntil = Date.now() + 15 * 60 * 1000;
    }
    const isTimeout = lower.includes('timeout') || lower.includes('abort');
    const formatted = formatGeminiError(err);
    const refKind = isTimeout
      ? 'TIMEOUT'
      : isQuotaError
      ? 'HTTP_429'
      : formatted.status >= 400 && formatted.status < 600
      ? `HTTP_${formatted.status}`
      : 'ERROR';
    throw {
      provider: 'gemini',
      status: formatted.status,
      message: formatted.message,
      refCode: buildRefCode('gemini', refKind),
      isQuotaError,
      isTimeout,
    } satisfies ProviderError;
  } finally {
    clearTimeout(timeoutId);
  }
}

function stripDataUrlPrefix(raw: string): { base64: string; mimeType?: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i);
  if (match) {
    return { mimeType: match[1].toLowerCase(), base64: match[2].trim() };
  }
  return { base64: trimmed };
}

function normalizeFlux3Dimensions(
  effectiveRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9'
): { width: number; height: number } {
  const raw = RATIO_TO_DIMENSIONS[effectiveRatio] || RATIO_TO_DIMENSIONS['3:4'];
  const clampStep16 = (v: number) => Math.max(512, Math.min(1568, Math.round(v / 16) * 16));
  let width = clampStep16(raw.width);
  let height = clampStep16(raw.height);
  const maxPixels = 1_062_400;
  while (width * height > maxPixels && (width > 512 || height > 512)) {
    if (width >= height && width > 512) width -= 16;
    else if (height > 512) height -= 16;
  }
  return { width, height };
}

function extractBase64FromNvidiaResponse(data: unknown): {
  base64?: string;
  mimeType?: string;
  finishReasonError?: string;
} {
  if (!data || typeof data !== 'object') return {};
  const body = data as Record<string, unknown>;

  const tryValue = (val: unknown): { base64?: string; mimeType?: string } => {
    if (typeof val === 'string' && val.trim().length > 20) {
      return stripDataUrlPrefix(val);
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      for (const k of ['base64', 'b64_json', 'image', 'data']) {
        if (typeof obj[k] === 'string' && (obj[k] as string).trim().length > 20) {
          return stripDataUrlPrefix(obj[k] as string);
        }
      }
    }
    return {};
  };

  if (Array.isArray(body.artifacts) && body.artifacts[0] && typeof body.artifacts[0] === 'object') {
    const first = body.artifacts[0] as Record<string, unknown>;
    const reason = String(first.finishReason || first.finish_reason || '').toUpperCase();
    if (reason && reason !== 'SUCCESS') {
      return { finishReasonError: reason };
    }
    const found = tryValue(first);
    if (found.base64) return found;
  }

  if (Array.isArray(body.data) && body.data[0]) {
    const found = tryValue(body.data[0]);
    if (found.base64) return found;
  }

  if (typeof body.image === 'string') {
    const found = tryValue(body.image);
    if (found.base64) return found;
  }

  if (Array.isArray(body.images) && body.images[0]) {
    const found = tryValue(body.images[0]);
    if (found.base64) return found;
  }

  if (Array.isArray(body.output) && body.output[0]) {
    const found = tryValue(body.output[0]);
    if (found.base64) return found;
  } else if (typeof body.output === 'string') {
    const found = tryValue(body.output);
    if (found.base64) return found;
  }

  return {};
}

function stripPersonWords(text: string): string {
  return text
    .replace(/\b(no\s+human\s+faces?|no\s+faces?|human\s+faces?|draped\s+on(?:\s+a|\s+an|\s+the)?|worn\s+by(?:\s+a|\s+an|\s+the)?|wearing|person|persons|people|woman|women|lady|ladies|girls?|man|men|boys?|models?|mannequins?|body|bodies|faces?|nude|nudity|naked|nsfw|skin|torso|bust|waist)\b/gi, '')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\b(?:with|by|on|in|of|for|a|an|the)\s*(?=[,.;:]|$)/gi, '')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '')
    .trim();
}

function detectSimpleColorWord(promptText: string): string {
  const p = promptText.toLowerCase();
  if (p.includes('navy')) return 'navy blue';
  if (p.includes('royal blue') || p.includes('blue') || p.includes('indigo')) return 'royal blue';
  if (p.includes('emerald') || p.includes('bottle green') || p.includes('green')) return 'emerald green';
  if (p.includes('mustard') || p.includes('yellow') || p.includes('turmeric')) return 'mustard yellow';
  if (p.includes('magenta') || p.includes('rani') || p.includes('pink') || p.includes('rose')) return 'pink';
  if (p.includes('purple') || p.includes('violet') || p.includes('plum')) return 'purple';
  if (p.includes('maroon') || p.includes('wine') || p.includes('burgundy')) return 'maroon';
  if (p.includes('black') || p.includes('charcoal') || p.includes('obsidian')) return 'black';
  if (p.includes('ivory') || p.includes('cream') || p.includes('white')) return 'ivory cream';
  if (p.includes('orange') || p.includes('saffron') || p.includes('rust')) return 'orange';
  if (p.includes('teal') || p.includes('turquoise') || p.includes('cyan')) return 'teal';
  if (p.includes('gold') && !p.includes('red')) return 'golden';
  return 'red';
}

function buildFabricFlatLayPrompt(rawUserPrompt: string): string {
  const cleaned = stripPersonWords(rawUserPrompt) || `${detectSimpleColorWord(rawUserPrompt)} silk fabric with gold floral border pattern`;
  return `${cleaned}, folded silk saree fabric flat lay on a plain surface, full border and pallu visible, studio light, plain background, textile product photography`;
}

async function callNvidiaGenaiEndpoint(
  endpointUrl: string,
  providerLabel: Exclude<ProviderTag, 'gemini'>,
  payload: Record<string, unknown>,
  timeoutMs: number
): Promise<ProviderGenerationResult> {
  if (!nvidiaApiKey) {
    throw {
      provider: providerLabel,
      status: 503,
      message: `${providerLabel} is not configured.`,
      refCode: 'nvidia_key:missing',
    } satisfies ProviderError;
  }

  try {
    const apiRes = await fetchJsonWithTimeout(
      endpointUrl,
      {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: `Bearer ${nvidiaApiKey}`,
        },
        body: JSON.stringify(payload),
      },
      timeoutMs
    );

    if (!apiRes.ok) {
      const status = apiRes.status;
      console.error(
        `[AI Generate] ${providerLabel} HTTP ${status} raw body:`,
        apiRes.rawText.replace(/(sk-|nvapi-|AIza|key=)[A-Za-z0-9_\-.]+/gi, '[redacted]').slice(0, 1500)
      );

      let detail = '';
      let validationField = '';
      if (apiRes.data && typeof apiRes.data === 'object') {
        const bodyObj = apiRes.data as Record<string, unknown>;
        if (status === 422 && Array.isArray(bodyObj.detail) && bodyObj.detail[0] && typeof bodyObj.detail[0] === 'object') {
          const firstIssue = bodyObj.detail[0] as Record<string, unknown>;
          if (Array.isArray(firstIssue.loc) && firstIssue.loc.length > 0) {
            const lastLoc = String(firstIssue.loc[firstIssue.loc.length - 1] ?? '');
            const cleanLoc = lastLoc.replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
            if (cleanLoc) validationField = cleanLoc;
          }
          detail = String(firstIssue.msg || JSON.stringify(bodyObj.detail));
        } else {
          detail = String(bodyObj.detail || bodyObj.title || bodyObj.error || '');
        }
      }
      if (!detail) detail = apiRes.rawText;

      const isFiltered = /content_filtered|nsfw|safety|moderated/i.test(detail);
      const isQuotaError =
        status === 402 || status === 429 || /credit|quota|billing|insufficient|limit/i.test(detail);
      const refKind = status === 422 && validationField ? `HTTP_422_${validationField}` : `HTTP_${status}`;
      throw {
        provider: providerLabel,
        status: status >= 400 && status < 600 ? status : 502,
        message: `HTTP ${status}: ${sanitizeUpstreamText(detail)}`,
        refCode: buildRefCode(providerLabel, refKind),
        validationField: status === 422 && validationField ? validationField : undefined,
        isQuotaError,
        isFiltered,
      } satisfies ProviderError;
    }

    const extracted = extractBase64FromNvidiaResponse(apiRes.data);
    if (extracted.finishReasonError) {
      const reasonToken = sanitizeFinishReasonToken(extracted.finishReasonError);
      const isFiltered = /CONTENT_FILTERED|SAFETY|NSFW|MODERATION/i.test(reasonToken);
      throw {
        provider: providerLabel,
        status: 502,
        message: `finishReason: ${sanitizeUpstreamText(extracted.finishReasonError)}`,
        refCode: buildRefCode(providerLabel, reasonToken),
        isFiltered,
      } satisfies ProviderError;
    }

    if (!extracted.base64) {
      throw {
        provider: providerLabel,
        status: 502,
        message: 'No image data returned.',
        refCode: buildRefCode(providerLabel, 'NO_IMAGE'),
      } satisfies ProviderError;
    }

    return {
      base64: extracted.base64,
      mimeType: extracted.mimeType || 'image/jpeg',
      provider: providerLabel,
    };
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'provider' in err && 'refCode' in err) {
      throw err;
    }
    const raw = err instanceof Error ? err.message : String(err);
    const isTimeout = /abort|timeout/i.test(raw);
    throw {
      provider: providerLabel,
      status: isTimeout ? 504 : 502,
      message: isTimeout ? `Timed out after ${timeoutMs}ms` : sanitizeUpstreamText(raw),
      refCode: buildRefCode(providerLabel, isTimeout ? 'TIMEOUT' : 'ERROR'),
      isTimeout,
    } satisfies ProviderError;
  }
}

const NVIDIA_FLUX3_URL = 'https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein';
const NVIDIA_FLUX2_URL = 'https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.2-klein-4b';

function redactSecretLikeText(raw: string): string {
  let out = raw.replace(/(sk-|nvapi-|AIza|key=|Bearer\s+)[A-Za-z0-9_\-.]+/gi, '[redacted]');
  for (const secret of cfSecretsToRedact) {
    if (secret && secret.length > 5) {
      out = out.split(secret).join(secret === cloudflareAccountId ? '[account]' : '[redacted]');
    }
  }
  return out.slice(0, 1200);
}

function extractBase64FromCloudflareJson(data: unknown): { base64?: string; mimeType?: string } {
  if (!data || typeof data !== 'object') return {};
  const body = data as Record<string, unknown>;

  const tryStr = (val: unknown): { base64?: string; mimeType?: string } => {
    if (typeof val === 'string' && val.trim().length > 20) {
      return stripDataUrlPrefix(val);
    }
    return {};
  };

  if (body.result && typeof body.result === 'object') {
    const resObj = body.result as Record<string, unknown>;
    const fromImage = tryStr(resObj.image);
    if (fromImage.base64) return fromImage;
    const fromB64 = tryStr(resObj.base64);
    if (fromB64.base64) return fromB64;
  }

  const fromResultStr = tryStr(body.result);
  if (fromResultStr.base64) return fromResultStr;

  const fromImageTop = tryStr(body.image);
  if (fromImageTop.base64) return fromImageTop;

  if (Array.isArray(body.artifacts) && body.artifacts[0] && typeof body.artifacts[0] === 'object') {
    const first = body.artifacts[0] as Record<string, unknown>;
    const fromArt = tryStr(first.base64);
    if (fromArt.base64) return fromArt;
  }

  return {};
}

async function callCloudflareWorkersAi(
  modelPath: string,
  providerLabel: 'cloudflare_klein' | 'cloudflare_schnell' | 'cloudflare_sdxl',
  bodyOrForm: FormData | Record<string, unknown>,
  timeoutMs: number
): Promise<ProviderGenerationResult> {
  if (!isCloudflareConfigured) {
    throw {
      provider: providerLabel,
      status: 503,
      message: 'Cloudflare secrets not configured.',
      refCode: 'cloudflare:secrets_missing',
    } satisfies ProviderError;
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cloudflareAccountId)}/ai/run/${modelPath}`;
  const isFormData = bodyOrForm instanceof FormData;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${cloudflareApiToken}`,
  };
  // CRITICAL: Do NOT set Content-Type manually for FormData so fetch adds the multipart boundary.
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: isFormData ? bodyOrForm : JSON.stringify(bodyOrForm),
      signal: controller.signal,
    });

    const contentType = String(res.headers.get('content-type') || '').toLowerCase();

    if (!res.ok) {
      const errText = await res.text();
      console.error(
        `[AI Generate] ${providerLabel} HTTP ${res.status} raw body:`,
        redactSecretLikeText(errText)
      );
      throw {
        provider: providerLabel,
        status: res.status >= 400 && res.status < 600 ? res.status : 502,
        message: `HTTP ${res.status}`,
        refCode: buildRefCode(providerLabel, `HTTP_${res.status}`),
        isQuotaError: res.status === 402 || res.status === 429,
      } satisfies ProviderError;
    }

    if (contentType.startsWith('image/')) {
      const arrBuf = await res.arrayBuffer();
      if (arrBuf.byteLength < 2048 || arrBuf.byteLength > 15 * 1024 * 1024) {
        throw {
          provider: providerLabel,
          status: 502,
          message: `Invalid binary image size: ${arrBuf.byteLength}`,
          refCode: buildRefCode(providerLabel, 'BLANK_IMAGE'),
        } satisfies ProviderError;
      }
      const mimeType = contentType.split(';')[0].trim();
      return {
        base64: Buffer.from(arrBuf).toString('base64'),
        mimeType: mimeType.startsWith('image/') ? mimeType : 'image/png',
        provider: providerLabel,
      };
    }

    const rawText = await res.text();
    let parsedJson: unknown = null;
    try {
      parsedJson = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsedJson = null;
    }

    const extracted = extractBase64FromCloudflareJson(parsedJson);
    if (!extracted.base64) {
      console.error(
        `[AI Generate] ${providerLabel} returned unexpected JSON shape:`,
        redactSecretLikeText(rawText)
      );
      throw {
        provider: providerLabel,
        status: 502,
        message: 'No image data returned.',
        refCode: buildRefCode(providerLabel, 'NO_IMAGE'),
      } satisfies ProviderError;
    }

    return {
      base64: extracted.base64,
      mimeType: extracted.mimeType || 'image/jpeg',
      provider: providerLabel,
    };
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'provider' in err && 'refCode' in err) {
      throw err;
    }
    const raw = err instanceof Error ? err.message : String(err);
    const isTimeout = /abort|timeout/i.test(raw);
    throw {
      provider: providerLabel,
      status: isTimeout ? 504 : 502,
      message: isTimeout ? `Timed out after ${timeoutMs}ms` : redactSecretLikeText(raw),
      refCode: buildRefCode(providerLabel, isTimeout ? 'TIMEOUT' : 'ERROR'),
      isTimeout,
    } satisfies ProviderError;
  } finally {
    clearTimeout(timer);
  }
}

app.post('/api/ai/generate', async (req: Request, res: Response): Promise<void> => {
  const startTime = Date.now();
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Please provide a saree description between 5 and 800 characters.' });
    return;
  }

  if (!isGenerationCapConfigured) {
    res.status(503).json({
      success: false,
      usage: getGenerationUsage(),
      refCodes: ['cap:missing'],
      error: 'Image generation is disabled because the server daily cap (AI_GENERATION_CAP) is not configured.',
    });
    return;
  }

  checkAndResetGenerationWindow();
  if (generationCountToday >= AI_GENERATION_CAP) {
    res.status(429).json({
      success: false,
      limitReached: true,
      usage: getGenerationUsage(),
      refCodes: ['cap:limit_reached'],
      error: `Daily generation limit reached (${generationCountToday}/${AI_GENERATION_CAP}). Please try again tomorrow.`,
    });
    return;
  }

  const refCodes: string[] = [];
  if (!isCloudflareConfigured) refCodes.push('cloudflare:secrets_missing');
  if (!isNvidiaConfigured) refCodes.push('nvidia_key:missing');
  if (!isGeminiConfigured) refCodes.push('gemini_key:missing');

  if (!isAnyImageProviderConfigured) {
    console.error(`[AI Generate] No provider keys configured (${refCodes.join(', ')})`);
    res.status(503).json({
      success: false,
      usage: getGenerationUsage(),
      refCodes,
      error: PUBLIC_GENERATION_ERROR,
    });
    return;
  }

  const { prompt, aspectRatio = '3:4' } = parsed.data;
  const effectiveRatio = (aspectRatio === '4:5' ? '3:4' : aspectRatio) as '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  const { width, height } = normalizeFlux3Dimensions(effectiveRatio);

  const fabricPrompt = buildFabricFlatLayPrompt(prompt).slice(0, MAX_NVIDIA_PROMPT_CHARS);

  const overallDeadline = Date.now() + GENERATION_OVERALL_DEADLINE_MS;
  const getAttemptTimeout = (capMs: number) => {
    const remaining = overallDeadline - Date.now();
    if (remaining < MIN_REMAINING_FOR_ATTEMPT_MS) return 0;
    return Math.min(capMs, remaining);
  };

  generationCountToday += 1;
  const errors: ProviderError[] = [];

  const tryAcceptResult = async (result: ProviderGenerationResult): Promise<boolean> => {
    const check = await verifyImageNotBlankOrBlack(result.base64);
    if (!check.ok) {
      const reason = check.reason || 'Returned image failed validation.';
      console.error(`[AI Generate] ${result.provider} rejected output: ${reason}`);
      const refCode = buildRefCode(result.provider, 'BLANK_IMAGE');
      refCodes.push(refCode);
      errors.push({ provider: result.provider, status: 502, message: reason, refCode });
      return false;
    }
    const mimeType = check.mimeType || result.mimeType || 'image/png';
    const meta = extractColorMetaFromPrompt(prompt);
    const providerName = PROVIDER_DISPLAY_NAMES[result.provider];
    console.log(`[AI Generate] Success via ${providerName} (${Date.now() - startTime}ms)`);
    res.json({
      success: true,
      imageUrl: `data:${mimeType};base64,${result.base64}`,
      provider: providerName,
      colorName: meta.colorName,
      colorHex: meta.colorHex,
      fabric: meta.fabric,
      motifs: meta.motifs,
      durationMs: Date.now() - startTime,
      usage: getGenerationUsage(),
    });
    return true;
  };

  const recordFailure = (label: string, err: unknown): ProviderError => {
    const pErr =
      err && typeof err === 'object' && 'refCode' in err
        ? (err as ProviderError)
        : ({
            provider: 'cloudflare_klein',
            status: 502,
            message: err instanceof Error ? err.message : String(err),
            refCode: `${label}:ERROR`,
          } satisfies ProviderError);
    console.error(`[AI Generate] ${label} failed (${pErr.refCode}): ${pErr.message}`);
    refCodes.push(pErr.refCode);
    errors.push(pErr);
    return pErr;
  };

  const OPTIONAL_OMITTABLE_FIELDS = new Set(['mode', 'cfg_scale', 'samples', 'steps', 'width', 'height']);

  const callNvidiaWithAutoOmit422 = async (
    endpointUrl: string,
    providerLabel: 'flux2' | 'flux3',
    payload: Record<string, unknown>,
    maxTimeoutMs: number
  ): Promise<ProviderGenerationResult> => {
    const tFirst = getAttemptTimeout(maxTimeoutMs);
    try {
      return await callNvidiaGenaiEndpoint(endpointUrl, providerLabel, payload, tFirst);
    } catch (err: unknown) {
      const pErr = err as ProviderError;
      const field = pErr.validationField;
      if (
        pErr.status === 422 &&
        field &&
        OPTIONAL_OMITTABLE_FIELDS.has(field) &&
        Object.prototype.hasOwnProperty.call(payload, field)
      ) {
        const tRetry = getAttemptTimeout(maxTimeoutMs);
        if (tRetry > 0) {
          console.error(
            `[AI Generate] ${providerLabel} returned 422 for optional field "${field}" (${pErr.refCode}); retrying once without "${field}".`
          );
          const trimmedPayload = { ...payload };
          delete trimmedPayload[field];
          return await callNvidiaGenaiEndpoint(endpointUrl, providerLabel, trimmedPayload, tRetry);
        }
      }
      throw err;
    }
  };

  try {
    // 1–3. Cloudflare Workers AI FIRST (when both secrets are configured)
    if (isCloudflareConfigured) {
      // 1) @cf/black-forest-labs/flux-2-klein-4b — multipart FormData first, retry once with JSON on 4xx (35s max)
      const tCfKlein = getAttemptTimeout(35_000);
      if (tCfKlein > 0) {
        try {
          const form = new FormData();
          form.append('prompt', fabricPrompt);
          form.append('width', String(width));
          form.append('height', String(height));
          const rCf1 = await callCloudflareWorkersAi(
            '@cf/black-forest-labs/flux-2-klein-4b',
            'cloudflare_klein',
            form,
            tCfKlein
          );
          if (await tryAcceptResult(rCf1)) return;
        } catch (err: unknown) {
          const pErr = recordFailure('cloudflare_klein', err);
          if (pErr.status >= 400 && pErr.status < 500) {
            const tCfKleinJson = getAttemptTimeout(35_000);
            if (tCfKleinJson > 0) {
              try {
                const rCf1Json = await callCloudflareWorkersAi(
                  '@cf/black-forest-labs/flux-2-klein-4b',
                  'cloudflare_klein',
                  { prompt: fabricPrompt, width, height },
                  tCfKleinJson
                );
                if (await tryAcceptResult(rCf1Json)) return;
              } catch (jsonErr: unknown) {
                recordFailure('cloudflare_klein_json', jsonErr);
              }
            }
          }
        }
      } else {
        refCodes.push('cloudflare_klein:SKIPPED_DEADLINE');
      }

      // 2) @cf/black-forest-labs/flux-1-schnell — JSON { prompt, steps: 4 } (35s max)
      const tCfSchnell = getAttemptTimeout(35_000);
      if (tCfSchnell > 0) {
        try {
          const rCf2 = await callCloudflareWorkersAi(
            '@cf/black-forest-labs/flux-1-schnell',
            'cloudflare_schnell',
            { prompt: fabricPrompt, steps: 4 },
            tCfSchnell
          );
          if (await tryAcceptResult(rCf2)) return;
        } catch (err: unknown) {
          recordFailure('cloudflare_schnell', err);
        }
      } else {
        refCodes.push('cloudflare_schnell:SKIPPED_DEADLINE');
      }

      // 3) @cf/stabilityai/stable-diffusion-xl-base-1.0 — JSON { prompt, width, height, num_steps: 20 } (35s max)
      const tCfSdxl = getAttemptTimeout(35_000);
      if (tCfSdxl > 0) {
        try {
          const rCf3 = await callCloudflareWorkersAi(
            '@cf/stabilityai/stable-diffusion-xl-base-1.0',
            'cloudflare_sdxl',
            { prompt: fabricPrompt, width, height, num_steps: 20 },
            tCfSdxl
          );
          if (await tryAcceptResult(rCf3)) return;
        } catch (err: unknown) {
          recordFailure('cloudflare_sdxl', err);
        }
      } else {
        refCodes.push('cloudflare_sdxl:SKIPPED_DEADLINE');
      }
    }

    // 4–5. NVIDIA fallback
    if (isNvidiaConfigured) {
      // 4) NVIDIA flux2 — NO cfg_scale, NO seed, timeout 25s
      const tFlux2 = getAttemptTimeout(25_000);
      if (tFlux2 > 0) {
        try {
          const r4 = await callNvidiaWithAutoOmit422(
            NVIDIA_FLUX2_URL,
            'flux2',
            {
              mode: 'base',
              prompt: fabricPrompt,
              width,
              height,
              samples: 1,
              steps: 4,
            },
            25_000
          );
          if (await tryAcceptResult(r4)) return;
        } catch (err: unknown) {
          recordFailure('flux2', err);
        }
      } else {
        refCodes.push('flux2:SKIPPED_DEADLINE');
      }

      // 5) NVIDIA flux3 — NO seed, timeout 20s (one unwrapped simple retry only if CONTENT_FILTERED)
      const tFlux3 = getAttemptTimeout(20_000);
      if (tFlux3 > 0) {
        const flux3Start = Date.now();
        try {
          const r5 = await callNvidiaWithAutoOmit422(
            NVIDIA_FLUX3_URL,
            'flux3',
            {
              prompt: fabricPrompt,
              width,
              height,
              cfg_scale: 3.5,
              samples: 1,
              steps: 20,
            },
            20_000
          );
          if (await tryAcceptResult(r5)) return;
        } catch (err: unknown) {
          const pErr = recordFailure('flux3', err);
          const flux3Elapsed = Date.now() - flux3Start;
          if (pErr.isFiltered && flux3Elapsed < 15_000) {
            const tFlux3Retry = getAttemptTimeout(15_000);
            if (tFlux3Retry > 0) {
              try {
                const r5Retry = await callNvidiaWithAutoOmit422(
                  NVIDIA_FLUX3_URL,
                  'flux3',
                  {
                    prompt: EXACT_SIMPLE_RETRY_PROMPT,
                    width,
                    height,
                    cfg_scale: 3.5,
                    samples: 1,
                    steps: 20,
                  },
                  15_000
                );
                if (await tryAcceptResult(r5Retry)) return;
              } catch (retryErr: unknown) {
                recordFailure('flux3_retry', retryErr);
              }
            }
          }
        }
      } else {
        refCodes.push('flux3:SKIPPED_DEADLINE');
      }
    }

    // 6. Gemini image LAST — timeout 25s, skip while quota-blocked
    if (isGeminiConfigured) {
      if (Date.now() < geminiQuotaBlockedUntil) {
        refCodes.push('gemini:QUOTA_BLOCKED');
      } else {
        const tGemini = getAttemptTimeout(25_000);
        if (tGemini > 0) {
          try {
            const r6 = await generateWithGemini(fabricPrompt, effectiveRatio, tGemini);
            if (await tryAcceptResult(r6)) return;
          } catch (err: unknown) {
            recordFailure('gemini', err);
          }
        } else {
          refCodes.push('gemini:SKIPPED_DEADLINE');
        }
      }
    }

    // All routes failed or deadline reached — refund daily count and return clean error + safe refCodes
    generationCountToday = Math.max(0, generationCountToday - 1);
    const anyTimeout = errors.some((e) => e.isTimeout || e.status === 504);
    console.error(`[AI Generate] All routes failed. refCodes=[${refCodes.join(', ')}]`);

    res.status(anyTimeout ? 504 : 503).json({
      success: false,
      error: PUBLIC_GENERATION_ERROR,
      refCodes,
      usage: getGenerationUsage(),
    });
  } catch (err: unknown) {
    generationCountToday = Math.max(0, generationCountToday - 1);
    console.error('[AI Generate] Unexpected error:', err instanceof Error ? err.message : String(err));
    res.status(503).json({
      success: false,
      error: PUBLIC_GENERATION_ERROR,
      refCodes: refCodes.length > 0 ? refCodes : ['server:ERROR'],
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
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    app.use('/api', (_req: Request, res: Response) => {
      res.status(404).json({ error: 'API endpoint not found.' });
    });
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store');
          }
        },
      })
    );
    app.use('/assets', (_req: Request, res: Response) => {
      res.status(404).type('text/plain').send('Asset not found');
    });
    app.get('*', (_req: Request, res: Response) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res
          .status(503)
          .type('html')
          .send(
            '<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:32px;text-align:center"><h1>Build output missing</h1><p>Please rebuild and publish the application.</p></body></html>'
          );
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(indexHtmlPath);
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Digital Handloom Design Network server running on http://0.0.0.0:${PORT}`);
  });
  server.on('error', (err) => {
    console.error('Server listen error:', err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
