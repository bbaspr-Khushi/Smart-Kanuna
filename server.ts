import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function readFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Fallback to env if config file unavailable
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}
let googleCertCache: CertCache = { certs: {}, expiresAt: 0 };

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < googleCertCache.expiresAt && Object.keys(googleCertCache.certs).length > 0) {
    return googleCertCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to load Firebase verification certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  googleCertCache = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  email_verified?: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser | null> {
  const projectId = readFirebaseProjectId();
  if (!projectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (!payload.iat || payload.iat > nowSec + 300) return null;
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string') return null;

    const certs = await fetchGooglePublicCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sigValid = verifier.verify(pem, Buffer.from(parts[2], 'base64url'));
    if (!sigValid) return null;

    return {
      uid: payload.sub,
      email: payload.email,
      email_verified: payload.email_verified,
    };
  } catch {
    return null;
  }
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function apiRateLimiter(maxPerMinute: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = rateBuckets.get(ip);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (bucket.count >= maxPerMinute) {
      res.status(429).json({
        error: 'Too many requests. Please slow down and retry shortly.',
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

async function requireChamberAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required (missing Bearer token).' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = await verifyFirebaseIdToken(token);
  if (!verified || !verified.email_verified) {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return;
  }
  (req as Request & { chamberUser?: VerifiedFirebaseUser }).chamberUser = verified;
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

interface ExtractBody {
  imageDataUrl?: string;
  serviceTitle?: string;
}

interface DraftRequestBody {
  brand?: {
    firmNameEn?: string;
    firmNameNe?: string;
    principalNameEn?: string;
    licenseNumber?: string;
    contact?: {
      phone?: string;
      officeAddressEn?: string;
    };
  };
  service?: {
    id?: string;
    titleEn?: string;
    titleNe?: string;
    intakeFields?: Array<{
      key?: string;
      label?: string;
    }>;
  };
  clientContext?: {
    fullName?: string;
    citizenshipNo?: string;
    fatherGrandfatherName?: string;
    address?: string;
    date?: string;
    caseNotes?: string;
  };
  serviceFields?: Record<string, string>;
  draftLanguage?: 'nepali' | 'english' | 'bilingual';
  sampleTemplateText?: string;
  templateMode?: 'sample' | 'standard';
}

interface ExtractSampleBody {
  dataUrl?: string;
  fileName?: string;
  serviceTitle?: string;
}

interface TranslateRequestBody {
  text?: string;
  direction?: 'ne-to-en' | 'en-to-ne';
  glossaryEntries?: Array<{
    nepali: string;
    english: string;
    transliteration?: string;
  }>;
}

function safeVal(input: string | undefined, fallback: string): string {
  const trimmed = input?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function buildFallbackDraft(body: DraftRequestBody) {
  const serviceId = body.service?.id ?? 'sifaris';
  const lang = body.draftLanguage ?? 'bilingual';
  const ctx = body.clientContext ?? {};
  const fields = body.serviceFields ?? {};
  const brand = body.brand ?? {};

  const fullName = safeVal(
    ctx.fullName,
    safeVal(
      fields.applicantName ??
        fields.tenantName ??
        fields.grantorName ??
        fields.petitionerName ??
        fields.clientName,
      'निवेदक / Applicant'
    )
  );
  const citizenship = safeVal(
    ctx.citizenshipNo ?? fields.citizenshipNo,
    '२७-०१-७५-०९३१४ (काठमाडौं)'
  );
  const lineage = safeVal(
    ctx.fatherGrandfatherName,
    'श्री कृष्ण प्रसाद / श्री हरि प्रसाद'
  );
  const address = safeVal(
    ctx.address ?? fields.wardOffice ?? fields.propertyLocation,
    'काठमाडौं महानगरपालिका, वडा नं. २८'
  );
  const date = safeVal(ctx.date, new Date().toISOString().slice(0, 10));
  const notes = safeVal(
    ctx.caseNotes ??
      fields.supportingFacts ??
      fields.authorityDetails ??
      fields.prayerDetails,
    'प्रचलित नेपाल कानुन बमोजिम आवश्यक कागजात प्रमाण संलग्न गरी पेश गरिएको व्यहोरा अनुरोध छ।'
  );
  const firmEn = safeVal(brand.firmNameEn, 'Legal Chamber');
  const license = safeVal(brand.licenseNumber, 'NBC-REG');
  const refPrefix = serviceId.slice(0, 3).toUpperCase();

  const nepaliTemplates: Record<
    string,
    {
      headingNe: string;
      addressedTo: string;
      paragraphs: string[];
      signatory: string;
    }
  > = {
    sifaris: {
      headingNe: `विषय: ${safeVal(fields.sifarisPurpose, 'सिफारिस पत्र')} पाउँ बारे।`,
      addressedTo: `श्रीमान् वडा अध्यक्षज्यू,\n${safeVal(fields.wardOffice, address)}`,
      paragraphs: [
        `महोदय, उपरोक्त विषयमा ${address} स्थायी बसोबास गर्ने ${lineage} का सन्तान, नागरिकता नं. ${citizenship} वाहक म ${fullName} ले निम्न व्यहोरा खुलाई यो सिफारिस निवेदन पेश गरेको छु।`,
        `तथ्य व्यहोरा: ${notes}`,
        `अतः संलग्न नागरिकता प्रमाणपत्र तथा मालपोत/घरबहाल रसिदको प्रतिलिपि जाँचबुझ गरी नियमानुसार आवश्यक सिफारिस पत्र प्रदान गरिदिनुहुन सादर अनुरोध गर्दछु।`,
      ],
      signatory: `निवेदक: ${fullName}   |   मिति: ${date}`,
    },
    'house-rent': {
      headingNe: 'घर बहाल सम्झौता पत्र (करारनामा)',
      addressedTo: `प्रथम पक्ष (घरधनी): ${safeVal(fields.landlordName, 'घरधनी')}\nद्वितीय पक्ष (बहालवाला): ${safeVal(fields.tenantName, fullName)}`,
      paragraphs: [
        `मुलुकी देवानी संहिता, २०७४ को बहाल सम्बन्धी व्यवस्था बमोजिम ${safeVal(fields.propertyLocation, address)} स्थित घरको तला/कोठा मासिक भाडा रु. ${safeVal(fields.monthlyRent, '३५,०००')} मा बुझाउने गरी ${safeVal(fields.leaseTerm, '२४ महिना')} अवधिका लागि दुवै पक्षको मञ्जुरीमा यो घर बहाल सम्झौता गरिएको छ।`,
        `बहालवालाले प्रत्येक नेपाली महिनाको ५ गतेभित्र बहाल रकम बुझाउनु पर्नेछ र बिजुली, खानेपानी तथा इन्टरनेट शुल्क मिटर रसिद बमोजिम नियमित भुक्तानी गर्नेछ।`,
        `विशेष शर्त तथा विवरण: ${notes}`,
      ],
      signatory: `प्रथम पक्ष: ${safeVal(fields.landlordName, 'घरधनी')}   |   द्वितीय पक्ष: ${safeVal(fields.tenantName, fullName)}   |   मिति: ${date}`,
    },
    waresnama: {
      headingNe: `अधिकृत वारेसनामा लिखत (${safeVal(fields.waresnamaType, 'अधिकृत वारेसनामा')})`,
      addressedTo: `वारेस दिने (प्रथम पक्ष): ${safeVal(fields.grantorName, fullName)}\nवारेस पाउने (द्वितीय पक्ष): ${safeVal(fields.attorneyName, 'नियुक्त वारेस')}`,
      paragraphs: [
        `लिखितम् ${lineage} का सन्तान, ${address} निवासी नागरिकता नं. ${citizenship} वाहक म ${safeVal(fields.grantorName, fullName)} ले काम विशेषले स्वयं उपस्थित हुन नसक्ने भएकोले मुलुकी देवानी कार्यविधि संहिता बमोजिम ${safeVal(fields.attorneyName, 'नियुक्त प्रतिनिधि')} लाई मेरो तर्फबाट अधिकृत वारेस मुकरर गरी यो लिखत गरिदिएको छु।`,
        `अख्तियारीको क्षेत्र: ${notes}`,
        `उल्लिखित काम कारबाही गर्दा मेरा वारेसले कानून बमोजिम गरेको हस्ताक्षर, निवेदन र बुझेको कागज प्रमाण म स्वयंले गरे सरह मान्य हुनेछ।`,
      ],
      signatory: `वारेस दिने: ${safeVal(fields.grantorName, fullName)}   |   वारेस: ${safeVal(fields.attorneyName, 'प्रतिनिधि')}   |   मिति: ${date}`,
    },
    nibedan: {
      headingNe: `विषय: ${safeVal(fields.subjectLine, 'आवश्यक कारबाही तथा अभिलेख सच्याई पाउँ बारे')}।`,
      addressedTo: `श्रीमान् ${safeVal(fields.authorityName, 'जिल्ला प्रशासन कार्यालय, काठमाडौं')} समक्ष`,
      paragraphs: [
        `महोदय, ${address} निवासी ${lineage} का सन्तान, नागरिकता नं. ${citizenship} वाहक म निवेदक ${safeVal(fields.petitionerName, fullName)} निम्न तथ्य र आधार खुलाई सादर निवेदन गर्दछु।`,
        `निवेदन व्यहोरा र मागदाबी: ${notes}`,
        `संलग्न प्रमाण कागजातहरूको अध्ययन गरी प्रचलित कानून बमोजिम न्यायिक एवं प्रशासनिक आदेश जारी गरिदिनुहुन विनम्र अनुरोध गर्दछु।`,
      ],
      signatory: `निवेदक: ${safeVal(fields.petitionerName, fullName)}   |   मिति: ${date}`,
    },
    'legal-translation': {
      headingNe: `प्रमाणित कानुनी अनुवाद कार्य विवरण (${safeVal(fields.direction, 'नेपाली <-> अंग्रेजी')})`,
      addressedTo: `सेवाग्राही: ${safeVal(fields.clientName, fullName)} · प्रयोजन: ${safeVal(fields.destinationUse, 'अदालत / राजदूतावास पेश')}`,
      paragraphs: [
        `${safeVal(fields.documentType, 'लालपुर्जा / नागरिकता / आधिकारिक प्रमाणपत्र')} (${safeVal(fields.pageCount, '४')} पृष्ठ) को कानुनी शब्दावली (लालपुर्जा, मालपोत, कित्ता, दर्ता/चलानी) अनुरूप यथार्थ अनुवाद तयार पारिएको छ।`,
        `अनुवाद टिप्पणी: ${notes}`,
      ],
      signatory: `प्रमाणित गर्ने: ${firmEn} (${license})   |   मिति: ${date}`,
    },
  };

  const sampleText = body.sampleTemplateText?.trim();
  const useSample = body.templateMode === 'sample' && Boolean(sampleText);

  if (useSample && sampleText) {
    let populated = sampleText.replace(/\r\n/g, '\n');
    const tokenPairs: Array<[string, string]> = [
      ['clientName', fullName],
      ['client name', fullName],
      ['fullName', fullName],
      ['full name', fullName],
      ['applicantName', fullName],
      ['citizenshipNo', citizenship],
      ['citizenship no.', citizenship],
      ['citizenship no', citizenship],
      ['fatherGrandfatherName', lineage],
      ['father / grandfather name', lineage],
      ['address', address],
      ['date', date],
      ['caseNotes', notes],
      ['case notes', notes],
      ['firmName', firmEn],
      ['licenseNumber', license],
    ];

    for (const [k, v] of Object.entries(fields)) {
      if (v && v.trim()) {
        tokenPairs.push([k, v.trim()]);
      }
    }
    if (Array.isArray(body.service?.intakeFields)) {
      for (const f of body.service.intakeFields) {
        if (f.key && f.label && fields[f.key]?.trim()) {
          tokenPairs.push([f.label, fields[f.key].trim()]);
        }
      }
    }

    for (const [tokenKey, tokenVal] of tokenPairs) {
      const escaped = tokenKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      populated = populated
        .replace(new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, 'gi'), tokenVal)
        .replace(new RegExp(`\\{\\s*${escaped}\\s*\\}`, 'gi'), tokenVal)
        .replace(new RegExp(`\\[\\s*${escaped}\\s*\\]`, 'gi'), tokenVal);
    }

    const blocks = populated
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    const extraClauses: { title: string; detail: string }[] = [
      { title: 'नागरिकता / Citizenship', detail: citizenship },
      { title: 'तीन पुस्ते / Lineage', detail: lineage },
      { title: 'ठेगाना / Address', detail: address },
      { title: 'Sample Format / नमुना', detail: `${firmEn} (${license})` },
    ];

    return {
      referenceCode: `${refPrefix}-${license.slice(0, 5)}`,
      headingEn: lang === 'nepali' ? '' : safeVal(body.service?.titleEn, 'Custom Legal Draft'),
      headingNe: lang === 'english' ? '' : safeVal(body.service?.titleNe, safeVal(body.service?.titleEn, 'कानुनी मसौदा')),
      addressedTo: safeVal(
        fields.targetAuthority ?? fields.authorityName ?? fields.wardOffice,
        blocks.length > 1 && blocks[0].length < 140 ? blocks[0] : `Prepared for ${fullName}`
      ),
      bodyParagraphs: blocks.length > 0 ? blocks : [populated],
      clauses: extraClauses,
      signatoryLine:
        lang === 'nepali'
          ? `दस्तखत: ${fullName}   |   मिति: ${date}`
          : `Executed / Submitted by: ${fullName}   |   Date: ${date}`,
    };
  }

  const customServiceTitleNe = safeVal(
    body.service?.titleNe,
    safeVal(body.service?.titleEn, 'कानुनी लिखत / निवेदन')
  );
  const customServiceTitleEn = safeVal(body.service?.titleEn, 'Legal Draft');

  const customFieldsSummary = Object.entries(fields)
    .filter(([, v]) => Boolean(v && v.trim()))
    .map(([k, v]) => {
      const matchedLabel = body.service?.intakeFields?.find((f) => f.key === k)?.label;
      return `${matchedLabel || k}: ${v.trim()}`;
    })
    .join(' · ');

  const defaultCustomNe = {
    headingNe: `विषय: ${customServiceTitleNe} सम्बन्धमा।`,
    addressedTo: `श्रीमान् ${safeVal(
      fields.targetAuthority ?? fields.authorityName ?? fields.wardOffice,
      'सम्बन्धित अधिकारी / कार्यालय'
    )} समक्ष`,
    paragraphs: [
      `महोदय, ${address} निवासी ${lineage} का सन्तान, नागरिकता नं. ${citizenship} वाहक म ${fullName} ले "${customServiceTitleNe}" प्रयोजनका लागि निम्न विवरण खुलाई यो लिखत / निवेदन पेश गरेको छु।`,
      `तथ्य तथा शर्त विवरण: ${notes}${customFieldsSummary ? ` (${customFieldsSummary})` : ''}`,
      `संलग्न आवश्यक प्रमाण कागजातहरूको अध्ययन गरी नियमानुसार आवश्यक कार्यान्वयन गरिदिनुहुन अनुरोध गर्दछु।`,
    ],
    signatory: `निवेदक / प्रथम पक्ष: ${fullName}   |   मिति: ${date}`,
  };

  const selectedNe = nepaliTemplates[serviceId] ?? defaultCustomNe;

  if (lang === 'nepali') {
    return {
      referenceCode: `${refPrefix}-${license.slice(0, 5)}`,
      headingEn: '',
      headingNe: selectedNe.headingNe,
      addressedTo: selectedNe.addressedTo,
      bodyParagraphs: selectedNe.paragraphs,
      clauses: [
        { title: 'तीन पुस्ते विवरण', detail: lineage },
        { title: 'नागरिकता नं.', detail: citizenship },
        { title: 'स्थायी ठेगाना', detail: address },
        { title: 'तयार गर्ने कानुनी कक्ष', detail: `${firmEn} (${license})` },
      ],
      signatoryLine: selectedNe.signatory,
    };
  }

  if (lang === 'english') {
    return {
      referenceCode: `${refPrefix}-${license.slice(0, 5)}`,
      headingEn: `${customServiceTitleEn} — Formal Filing`,
      headingNe: '',
      addressedTo:
        serviceId === 'house-rent'
          ? `Between ${safeVal(fields.landlordName, 'Landlord')} (First Party) and ${safeVal(fields.tenantName, fullName)} (Second Party)`
          : `To the Competent Authority,\n${safeVal(fields.targetAuthority ?? fields.authorityName ?? fields.wardOffice, address)}`,
      bodyParagraphs: [
        `I, ${fullName} (Citizenship No. ${citizenship}, Lineage: ${lineage}), residing at ${address}, respectfully submit this formal ${customServiceTitleEn} dated ${date}.`,
        `Factual Particulars & Operative Terms: ${notes}${customFieldsSummary ? `\nRecorded Particulars: ${customFieldsSummary}` : ''}`,
        `All supporting enclosures and identity records are attached for verification in accordance with prevailing Nepalese law.`,
      ],
      clauses: [
        { title: 'Lineage (Teen Puste)', detail: lineage },
        { title: 'Address', detail: address },
        { title: 'Drafting Chamber', detail: `${firmEn} (${license})` },
      ],
      signatoryLine: `Submitted / Executed by: ${fullName}   |   Date: ${date}`,
    };
  }

  // Bilingual
  return {
    referenceCode: `${refPrefix}-${license.slice(0, 5)}`,
    headingEn: customServiceTitleEn,
    headingNe: selectedNe.headingNe,
    addressedTo: selectedNe.addressedTo,
    bodyParagraphs: [
      ...selectedNe.paragraphs,
      `English Summary: Formal ${customServiceTitleEn} prepared on behalf of ${fullName} (Citizenship: ${citizenship}, Address: ${address}) dated ${date}. Operative instructions: ${notes}`,
    ],
    clauses: [
      { title: 'तीन पुस्ते / Lineage', detail: lineage },
      { title: 'नागरिकता / Citizenship', detail: citizenship },
      { title: 'ठेगाना / Address', detail: address },
      { title: 'Practice / कानुनी कक्ष', detail: `${firmEn} (${license})` },
    ],
    signatoryLine: selectedNe.signatory,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '15mb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    next();
  });

  app.use('/api', apiRateLimiter(90), (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // Protected chamber session verification route
  app.get('/api/chamber/session', requireChamberAuth, (req: Request, res: Response) => {
    const chamberUser = (req as Request & { chamberUser?: VerifiedFirebaseUser }).chamberUser;
    res.json({
      authenticated: true,
      uid: chamberUser?.uid,
      email: chamberUser?.email,
      verifiedAt: new Date().toISOString(),
    });
  });

  // 1. Extract structured client fields from citizenship/document photo
  app.post('/api/gemini/extract', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ExtractBody;
    const imageDataUrl = body.imageDataUrl;

    if (!imageDataUrl || !imageDataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'A valid base64 image data URL is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'demo-fallback',
        reason: 'GEMINI_API_KEY is not configured. Returned offline specimen extraction.',
        data: {
          fullName: 'Suman Raj Adhikari',
          citizenshipNo: '27-01-75-09314 (Kathmandu)',
          fatherGrandfatherName: 'Krishna Prasad Adhikari / Hari Adhikari',
          address: 'Kathmandu Metropolitan City, Ward No. 28, Bagbazar',
          date: new Date().toISOString().slice(0, 10),
          caseNotes: `Structured details extracted in offline demo mode for ${safeVal(
            body.serviceTitle,
            'legal drafting'
          )}. Verify spelling against original document.`,
        },
      });
      return;
    }

    try {
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Malformed image data URL.' });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: `Extract structured Nepali or English identity and legal document fields from this image for ${safeVal(
                body.serviceTitle,
                'legal drafting'
              )}. If any field is not legible in the photo, leave it as an empty string rather than inventing details.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fullName: { type: Type.STRING, description: 'Full legal name of the person.' },
              citizenshipNo: {
                type: Type.STRING,
                description: 'Citizenship number and issuing district if visible.',
              },
              fatherGrandfatherName: {
                type: Type.STRING,
                description: 'Father and/or grandfather names if visible.',
              },
              address: {
                type: Type.STRING,
                description: 'Permanent or current municipality/ward address.',
              },
              date: {
                type: Type.STRING,
                description: 'Relevant issue or document date (YYYY-MM-DD if possible).',
              },
              caseNotes: {
                type: Type.STRING,
                description: 'Key document details, plot numbers, or summary extracted from image.',
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        mode: 'gemini',
        data: {
          fullName: parsed.fullName ?? '',
          citizenshipNo: parsed.citizenshipNo ?? '',
          fatherGrandfatherName: parsed.fatherGrandfatherName ?? '',
          address: parsed.address ?? '',
          date: parsed.date || new Date().toISOString().slice(0, 10),
          caseNotes: parsed.caseNotes ?? '',
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini extraction failed.';
      res.status(502).json({ error: message });
    }
  });

  // 2. Generate formal Nepali / English / Bilingual legal draft
  app.post('/api/gemini/draft', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as DraftRequestBody;
    if (!body.service?.id) {
      res.status(400).json({ error: 'Service selection is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'demo-fallback',
        reason: 'GEMINI_API_KEY is not configured. Returned offline formal legal template.',
        data: buildFallbackDraft(body),
      });
      return;
    }

    const lang = body.draftLanguage ?? 'bilingual';
    const languageDirective =
      lang === 'nepali'
        ? 'Write headingNe, addressedTo, bodyParagraphs, clauses, and signatoryLine strictly in formal, respectful Nepali legal Devanagari prose (such as श्रीमान् समक्ष निवेदन / करारनामा / वारेसनामा). Leave headingEn as empty string.'
        : lang === 'english'
          ? 'Write headingEn, addressedTo, bodyParagraphs, clauses, and signatoryLine strictly in formal English legal prose appropriate for Nepal courts and offices. Leave headingNe as empty string.'
          : 'Write formal Nepali Devanagari legal prose for headingNe and primary paragraphs, paired with clear English headingEn and a concise English summary paragraph so the document works bilingually.';

    const useSampleTemplate =
      body.templateMode === 'sample' && Boolean(body.sampleTemplateText?.trim());
    const sampleDirective = useSampleTemplate
      ? 'CRITICAL: A custom Sample Document Template is attached below (`sampleTemplateText`). Mirror its exact section ordering, salutations, legal phrasing, and formatting conventions closely while replacing placeholders or sample facts with the provided `clientContext` and `serviceFields`.'
      : '';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify({
          service: body.service,
          clientContext: body.clientContext,
          serviceFields: body.serviceFields,
          firm: {
            firmNameEn: body.brand?.firmNameEn,
            firmNameNe: body.brand?.firmNameNe,
            principalNameEn: body.brand?.principalNameEn,
            licenseNumber: body.brand?.licenseNumber,
          },
          draftLanguage: lang,
          templateMode: body.templateMode ?? 'standard',
          sampleTemplateText: useSampleTemplate ? body.sampleTemplateText : undefined,
        }),
        config: {
          systemInstruction: `You are a senior Nepalese legal drafter assisting ${safeVal(
            body.brand?.firmNameEn,
            'a law chamber'
          )}. Produce accurate, formal legal drafts compliant with Nepalese legal conventions (Muluki Dewani Samhita 2074, Teen Puste lineage, Citizenship references). ${languageDirective} ${sampleDirective}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              referenceCode: { type: Type.STRING },
              headingEn: { type: Type.STRING },
              headingNe: { type: Type.STRING },
              addressedTo: { type: Type.STRING },
              bodyParagraphs: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              clauses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                },
              },
              signatoryLine: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        mode: 'gemini',
        data: parsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini drafting failed.';
      res.status(502).json({ error: message });
    }
  });

  // 2b. Extract reusable template text from uploaded sample image or PDF
  app.post('/api/gemini/extract-sample', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ExtractSampleBody;
    const dataUrl = body.dataUrl;

    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'A base64 image or PDF sample data URL is required.' });
      return;
    }

    const match = dataUrl.match(
      /^data:(image\/[a-zA-Z0-9+.-]+|application\/pdf);base64,(.+)$/
    );
    if (!match) {
      res.status(400).json({
        error: 'Unsupported sample file encoding. Upload an image or PDF document.',
      });
      return;
    }

    const mimeType = match[1];
    const base64Data = match[2];
    const approxBytes = Math.ceil((base64Data.length * 3) / 4);
    if (approxBytes > 10 * 1024 * 1024) {
      res.status(400).json({
        error: 'Sample document exceeds 10 MB limit.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'demo-fallback',
        needsManualFallback: true,
        extractedText: '',
        reason:
          'Automatic image/PDF text extraction requires GEMINI_API_KEY. Paste or type your sample template wording manually below.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: `Transcribe this Nepalese or English legal sample document ("${safeVal(
                body.fileName,
                'Sample Document'
              )}") for the service "${safeVal(
                body.serviceTitle,
                'Legal Document'
              )}" into a clean reusable plain-text template. Preserve original headings, salutations, numbered clauses, and Devanagari/English phrasing, and convert specific blank spaces or example personal names/numbers into clean placeholders like {{Client Name}}, {{Citizenship No.}}, {{Address}}, {{Date}} where appropriate.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedText: {
                type: Type.STRING,
                description:
                  'Complete plain-text legal template preserving paragraph breaks and placeholders.',
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const extractedText =
        typeof parsed.extractedText === 'string' ? parsed.extractedText.trim() : '';

      if (!extractedText) {
        res.json({
          mode: 'gemini',
          needsManualFallback: true,
          extractedText: '',
          reason:
            'No readable text was detected in this file. Type or paste your sample wording manually below.',
        });
        return;
      }

      res.json({
        mode: 'gemini',
        needsManualFallback: false,
        extractedText,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Sample extraction failed.';
      res.status(502).json({
        error: message,
        needsManualFallback: true,
      });
    }
  });

  // 3. Glossary-grounded Legal Translation (Nepali <-> English)
  app.post('/api/gemini/translate', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as TranslateRequestBody;
    const text = body.text?.trim();
    if (!text) {
      res.status(400).json({ error: 'Text to translate is required.' });
      return;
    }

    const direction = body.direction ?? 'ne-to-en';
    const glossary = Array.isArray(body.glossaryEntries) ? body.glossaryEntries : [];

    const ai = getGeminiClient();
    if (!ai) {
      // Deterministic glossary-aware offline demo fallback
      let translated = text;
      const matchedTerms: string[] = [];

      for (const entry of glossary) {
        if (direction === 'ne-to-en') {
          const neBase = entry.nepali.split(' (')[0].trim();
          const translit = entry.transliteration?.trim();
          if (neBase && translated.includes(neBase)) {
            translated = translated.split(neBase).join(entry.english);
            matchedTerms.push(`${neBase} → ${entry.english}`);
          } else if (
            translit &&
            new RegExp(`\\b${translit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(
              translated
            )
          ) {
            translated = translated.replace(
              new RegExp(`\\b${translit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'),
              entry.english
            );
            matchedTerms.push(`${translit} → ${entry.english}`);
          }
        } else {
          const enBase = entry.english.split(' / ')[0].trim();
          if (
            enBase &&
            new RegExp(`\\b${enBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(
              translated
            )
          ) {
            const neClean = entry.nepali.split(' (')[0].trim();
            translated = translated.replace(
              new RegExp(`\\b${enBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'),
              neClean
            );
            matchedTerms.push(`${enBase} → ${neClean}`);
          }
        }
      }

      const prefix =
        direction === 'ne-to-en'
          ? '[Offline Glossary Translation Preview — English]\n'
          : '[अफलाइन शब्दावली अनुवाद पूर्वावलोकन — नेपाली]\n';

      res.json({
        mode: 'demo-fallback',
        reason:
          'GEMINI_API_KEY is not configured. Applied deterministic legal glossary substitution.',
        data: {
          translatedText: `${prefix}${translated}`,
          matchedTerms,
          notes:
            matchedTerms.length > 0
              ? `Applied ${matchedTerms.length} legal glossary term(s). Connect GEMINI_API_KEY for full neural legal syntax translation.`
              : 'No exact glossary keywords matched in snippet. Connect GEMINI_API_KEY for full neural legal translation.',
        },
      });
      return;
    }

    const glossaryContext = glossary
      .map(
        (g) =>
          `- ${g.nepali}${g.transliteration ? ` (${g.transliteration})` : ''} <=> ${g.english}`
      )
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Direction: ${
          direction === 'ne-to-en' ? 'Nepali to English' : 'English to Nepali (Devanagari)'
        }\n\nGlossary:\n${glossaryContext}\n\nSource Text:\n${text}`,
        config: {
          systemInstruction:
            'You are a certified Nepalese legal translator. Translate the provided legal text accurately in the requested direction while strictly honoring the provided legal glossary equivalents. List the glossary terms that applied.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedText: { type: Type.STRING },
              matchedTerms: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              notes: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        mode: 'gemini',
        data: {
          translatedText: parsed.translatedText ?? '',
          matchedTerms: Array.isArray(parsed.matchedTerms) ? parsed.matchedTerms : [],
          notes: parsed.notes ?? '',
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini translation failed.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
