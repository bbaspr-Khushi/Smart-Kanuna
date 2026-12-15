import { BrandLogoVariant, PracticeAreaItem } from '../config/whiteLabelConfig';
import type { BrandOverrideRecord } from '../storage/offlineDb';

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_PRACTICE_AREAS = 20;

export function isValidHexColor(value: string | undefined): value is string {
  return typeof value === 'string' && HEX_COLOR_REGEX.test(value.trim());
}

export function sanitizeExternalUrl(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeLogoUrl(raw: string | undefined): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/src\/assets\/images\/[A-Za-z0-9_.-]+$/.test(trimmed)) {
    return trimmed;
  }
  const external = sanitizeExternalUrl(trimmed);
  return external ?? undefined;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export async function normalizeLogoImageFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
    throw new Error('Please upload a PNG, JPG, WebP, or GIF image (SVG is disabled for security).');
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Logo image must be 5 MB or smaller.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });

    const maxDim = 240;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas unavailable to process logo image.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Export as PNG to preserve transparent backgrounds cleanly
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface WhiteLabelConfigExportEnvelope {
  schemaVersion: 1;
  exportedAt: string;
  brandId: string;
  override: BrandOverrideRecord;
}

export function buildExportableWhiteLabelConfig(
  brandId: string,
  override: BrandOverrideRecord
): WhiteLabelConfigExportEnvelope {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    brandId,
    override: {
      ...override,
      brandId,
      updatedAt: new Date().toISOString(),
    },
  };
}

function readSafeString(
  source: Record<string, unknown>,
  key: string,
  maxLen = 600
): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(source, key)) return undefined;
  const val = source[key];
  if (typeof val !== 'string') return undefined;
  return val.trim().slice(0, maxLen);
}

function sanitizePracticeAreas(raw: unknown): PracticeAreaItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: PracticeAreaItem[] = [];
  for (let i = 0; i < Math.min(raw.length, MAX_PRACTICE_AREAS); i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const titleEn = readSafeString(obj, 'titleEn', 140) || '';
    const titleNe = readSafeString(obj, 'titleNe', 140) || '';
    const description = readSafeString(obj, 'description', 600) || '';
    const jurisdictionNote = readSafeString(obj, 'jurisdictionNote', 120) || '';
    if (!titleEn && !titleNe && !description) continue;
    const index =
      readSafeString(obj, 'index', 12) ||
      `${String(cleaned.length + 1).padStart(2, '0')}.`;
    cleaned.push({
      index,
      titleEn: titleEn || 'Legal Practice Area',
      titleNe,
      description,
      jurisdictionNote,
    });
  }
  return cleaned;
}

export function parseImportedWhiteLabelConfig(
  rawText: string,
  fallbackBrandId: string
):
  | { ok: true; brandId: string; imported: Partial<BrandOverrideRecord> }
  | { ok: false; error: string } {
  if (typeof rawText !== 'string' || rawText.length > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: 'Configuration JSON file is empty or exceeds the 2 MB limit.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in the selected file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON root must be an object.' };
  }

  const root = parsed as Record<string, unknown>;
  const rawOverride =
    root.override && typeof root.override === 'object' && !Array.isArray(root.override)
      ? (root.override as Record<string, unknown>)
      : root;

  const brandId =
    readSafeString(root, 'brandId', 80) ||
    readSafeString(rawOverride, 'brandId', 80) ||
    fallbackBrandId;

  const primaryHex = readSafeString(rawOverride, 'primaryColor', 16);
  const secondaryHex = readSafeString(rawOverride, 'secondaryColor', 16);

  const rawLogoMode = readSafeString(rawOverride, 'logoMode', 16);
  const logoMode: 'icon' | 'text' | 'image' | undefined =
    rawLogoMode === 'icon' || rawLogoMode === 'text' || rawLogoMode === 'image'
      ? rawLogoMode
      : undefined;

  const rawVariant = readSafeString(rawOverride, 'logoVariant', 16);
  const logoVariant: BrandLogoVariant | undefined =
    rawVariant === 'scale' || rawVariant === 'pillars' || rawVariant === 'shield'
      ? rawVariant
      : undefined;

  const rawMaps = readSafeString(rawOverride, 'googleMapsUrl', 500);
  const sanitizedMaps = rawMaps ? sanitizeExternalUrl(rawMaps) : undefined;
  if (rawMaps && !sanitizedMaps) {
    return {
      ok: false,
      error: 'Imported Google Maps URL must use http:// or https://.',
    };
  }

  const rawLogoUrl = readSafeString(rawOverride, 'logoImageUrl', 800000);
  const sanitizedLogoUrl = rawLogoUrl ? sanitizeLogoUrl(rawLogoUrl) : undefined;

  const imported: Partial<BrandOverrideRecord> = {
    firmNameEn: readSafeString(rawOverride, 'firmNameEn', 160),
    firmNameNe: readSafeString(rawOverride, 'firmNameNe', 160),
    principalNameEn: readSafeString(rawOverride, 'principalNameEn', 160),
    principalNameNe: readSafeString(rawOverride, 'principalNameNe', 160),
    tagline: readSafeString(rawOverride, 'tagline', 240),
    licenseLabel: readSafeString(rawOverride, 'licenseLabel', 100),
    licenseNumber: readSafeString(rawOverride, 'licenseNumber', 100),
    logoMode,
    logoVariant,
    logoText: readSafeString(rawOverride, 'logoText', 10),
    logoImageUrl: sanitizedLogoUrl,
    primaryColor: isValidHexColor(primaryHex) ? primaryHex : undefined,
    secondaryColor: isValidHexColor(secondaryHex) ? secondaryHex : undefined,
    phone: readSafeString(rawOverride, 'phone', 60),
    whatsapp: readSafeString(rawOverride, 'whatsapp', 40),
    email: readSafeString(rawOverride, 'email', 160),
    officeAddressEn: readSafeString(rawOverride, 'officeAddressEn', 240),
    officeAddressNe: readSafeString(rawOverride, 'officeAddressNe', 240),
    officeHours: readSafeString(rawOverride, 'officeHours', 120),
    googleMapsUrl: sanitizedMaps ?? undefined,
    aboutBio: readSafeString(rawOverride, 'aboutBio', 2000),
    practiceAreas: sanitizePracticeAreas(rawOverride.practiceAreas),
    letterheadHeaderText: readSafeString(rawOverride, 'letterheadHeaderText', 800),
    letterheadFooterText: readSafeString(rawOverride, 'letterheadFooterText', 800),
  };

  const hasAtLeastOneField = Object.values(imported).some((v) => v !== undefined);
  if (!hasAtLeastOneField) {
    return {
      ok: false,
      error: 'No recognizable white-label settings were found in that JSON file.',
    };
  }

  return { ok: true, brandId, imported };
}
