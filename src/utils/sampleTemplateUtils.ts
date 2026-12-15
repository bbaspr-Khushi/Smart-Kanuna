import JSZip from 'jszip';
import {
  ClientContextData,
  DocumentPreviewOutput,
  LegalServiceConfig,
  ServiceIntakeField,
} from '../config/servicesConfig';
import { WhiteLabelBrandConfig } from '../config/whiteLabelConfig';

export type SampleTemplateFileType = 'txt' | 'docx' | 'image' | 'pdf' | 'manual';

export interface ParsedSampleUpload {
  fileName: string;
  fileType: SampleTemplateFileType;
  extractedText: string;
  needsManualFallback: boolean;
  extractionMode: 'local' | 'ai' | 'manual-fallback';
  note: string;
}

const MAX_TXT_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_DOCX_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

export function detectSampleFileType(file: File): SampleTemplateFileType | null {
  const name = file.name.toLowerCase();
  const mime = file.type.toLowerCase();

  if (name.endsWith('.txt') || mime === 'text/plain') {
    return 'txt';
  }
  if (
    name.endsWith('.docx') ||
    mime ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(name)) {
    return 'image';
  }
  if (name.endsWith('.pdf') || mime === 'application/pdf') {
    return 'pdf';
  }
  return null;
}

export function validateSampleFile(file: File): {
  ok: true;
  fileType: SampleTemplateFileType;
} | {
  ok: false;
  error: string;
} {
  const fileType = detectSampleFileType(file);
  if (!fileType) {
    return {
      ok: false,
      error:
        'Unsupported file type. Please select a .txt, .docx, image (.png/.jpg/.webp), or .pdf document.',
    };
  }

  if (fileType === 'txt' && file.size > MAX_TXT_BYTES) {
    return { ok: false, error: 'Text sample files must be 2 MB or smaller.' };
  }
  if (fileType === 'docx' && file.size > MAX_DOCX_BYTES) {
    return { ok: false, error: 'Word (.docx) samples must be 10 MB or smaller.' };
  }
  if ((fileType === 'image' || fileType === 'pdf') && file.size > MAX_MEDIA_BYTES) {
    return { ok: false, error: 'Image or PDF samples must be 10 MB or smaller.' };
  }

  return { ok: true, fileType };
}

function extractParagraphTextFromWordXml(xmlString: string): string {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlString, 'application/xml');

  const parseError = xmlDoc.getElementsByTagName('parsererror');
  if (parseError.length > 0) {
    throw new Error('Could not parse the Word document XML structure.');
  }

  const lines: string[] = [];
  const paragraphs = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'));

  if (paragraphs.length === 0) {
    // Fallback to collecting all text runs if namespace tags differ
    const textNodes = Array.from(xmlDoc.getElementsByTagNameNS('*', 't'));
    return textNodes
      .map((n) => n.textContent ?? '')
      .join(' ')
      .trim();
  }

  for (const p of paragraphs) {
    let buffer = '';
    const walker = xmlDoc.createTreeWalker(p, NodeFilter.SHOW_ELEMENT);
    let current = walker.nextNode() as Element | null;
    while (current) {
      const local = current.localName;
      if (local === 't' || local === 'delText') {
        buffer += current.textContent ?? '';
      } else if (local === 'tab') {
        buffer += '  ';
      } else if (local === 'br' || local === 'cr') {
        buffer += '\n';
      }
      current = walker.nextNode() as Element | null;
    }
    lines.push(buffer.trimEnd());
  }

  // Collapse excessive consecutive blank lines while preserving paragraph spacing
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractTextFromDocxFile(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Invalid .docx file (missing word/document.xml).');
  }
  const xmlText = await docFile.async('string');
  const extracted = extractParagraphTextFromWordXml(xmlText);
  if (!extracted) {
    throw new Error(
      'No readable text found in this .docx file (it may contain only scanned images).'
    );
  }
  return extracted;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file from device.'));
    reader.readAsDataURL(file);
  });
}

export async function processSampleDocumentUpload(
  file: File,
  options: {
    isOnline: boolean;
    serviceTitle: string;
  }
): Promise<ParsedSampleUpload> {
  const validation = validateSampleFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const { fileType } = validation;

  if (fileType === 'txt') {
    const rawText = (await file.text()).replace(/\r\n/g, '\n').trim();
    return {
      fileName: file.name,
      fileType: 'txt',
      extractedText: rawText,
      needsManualFallback: !rawText,
      extractionMode: rawText ? 'local' : 'manual-fallback',
      note: rawText
        ? 'Extracted plain text from .txt file locally (works offline). Review or edit below.'
        : 'The .txt file was empty. Type or paste your sample template below.',
    };
  }

  if (fileType === 'docx') {
    try {
      const extracted = await extractTextFromDocxFile(file);
      return {
        fileName: file.name,
        fileType: 'docx',
        extractedText: extracted,
        needsManualFallback: false,
        extractionMode: 'local',
        note: 'Extracted Word (.docx) paragraphs locally on your device (works offline). Review or edit below.',
      };
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : 'Unable to extract text from .docx.';
      return {
        fileName: file.name,
        fileType: 'docx',
        extractedText: '',
        needsManualFallback: true,
        extractionMode: 'manual-fallback',
        note: `${reason} You can paste or type the template wording manually below.`,
      };
    }
  }

  // Image or PDF sample reference
  if (!options.isOnline) {
    return {
      fileName: file.name,
      fileType,
      extractedText: '',
      needsManualFallback: true,
      extractionMode: 'manual-fallback',
      note: `Offline Mode: "${file.name}" attached as reference. Automatic image/PDF OCR requires an internet connection — type or paste the template structure manually below.`,
    };
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const response = await fetch('/api/gemini/extract-sample', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl,
        fileName: file.name,
        serviceTitle: options.serviceTitle,
      }),
    });
    const payload = await response.json();

    if (!response.ok || payload.needsManualFallback || !payload.extractedText?.trim()) {
      return {
        fileName: file.name,
        fileType,
        extractedText: payload.extractedText?.trim() || '',
        needsManualFallback: true,
        extractionMode: 'manual-fallback',
        note:
          payload.reason ||
          payload.error ||
          `Could not auto-extract "${file.name}". Please enter or refine the template text manually below.`,
      };
    }

    return {
      fileName: file.name,
      fileType,
      extractedText: String(payload.extractedText).trim(),
      needsManualFallback: false,
      extractionMode: 'ai',
      note: `Extracted sample structure from "${file.name}". Review or adjust placeholders before saving.`,
    };
  } catch {
    return {
      fileName: file.name,
      fileType,
      extractedText: '',
      needsManualFallback: true,
      extractionMode: 'manual-fallback',
      note: `Connection unavailable while reading "${file.name}". Enter or paste the sample template text manually below.`,
    };
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildTemplateTokenMap(
  service: Pick<LegalServiceConfig, 'titleEn' | 'titleNe' | 'code' | 'intakeFields'>,
  values: Record<string, string>,
  brand: WhiteLabelBrandConfig,
  clientContext?: Partial<ClientContextData>
): Map<string, string> {
  const tokenMap = new Map<string, string>();

  const put = (key: string, value: string | undefined) => {
    const cleanKey = key.trim().toLowerCase();
    const cleanVal = value?.trim();
    if (cleanKey && cleanVal) {
      tokenMap.set(cleanKey, cleanVal);
    }
  };

  // Client context common aliases
  const fullName =
    clientContext?.fullName?.trim() ||
    values.clientName?.trim() ||
    values.applicantName?.trim() ||
    values.petitionerName?.trim() ||
    values.grantorName?.trim() ||
    values.tenantName?.trim();
  const citizenshipNo =
    clientContext?.citizenshipNo?.trim() || values.citizenshipNo?.trim();
  const lineage =
    clientContext?.fatherGrandfatherName?.trim() ||
    values.fatherGrandfatherName?.trim();
  const address =
    clientContext?.address?.trim() ||
    values.address?.trim() ||
    values.wardOffice?.trim() ||
    values.propertyLocation?.trim();
  const date =
    clientContext?.date?.trim() ||
    values.date?.trim() ||
    new Date().toISOString().slice(0, 10);
  const caseNotes =
    clientContext?.caseNotes?.trim() ||
    values.caseNotes?.trim() ||
    values.supportingFacts?.trim() ||
    values.prayerDetails?.trim() ||
    values.authorityDetails?.trim();

  put('clientname', fullName);
  put('client name', fullName);
  put('fullname', fullName);
  put('full name', fullName);
  put('applicantname', fullName);
  put('applicant name', fullName);
  put('citizenshipno', citizenshipNo);
  put('citizenship no', citizenshipNo);
  put('citizenship no.', citizenshipNo);
  put('citizenship', citizenshipNo);
  put('fathergrandfathername', lineage);
  put('father/grandfather', lineage);
  put('father / grandfather name', lineage);
  put('lineage', lineage);
  put('teen puste', lineage);
  put('address', address);
  put('permanent address', address);
  put('date', date);
  put('document date', date);
  put('casenotes', caseNotes);
  put('case notes', caseNotes);

  // Brand aliases
  put('firmname', brand.firmNameEn);
  put('firm name', brand.firmNameEn);
  put('firmnamene', brand.firmNameNe);
  put('licensenumber', brand.licenseNumber);
  put('license number', brand.licenseNumber);
  put('officeaddress', brand.contact.officeAddressEn);
  put('phone', brand.contact.phone);

  // Service-specific intake fields (key + human label)
  for (const field of service.intakeFields) {
    const val = values[field.key]?.trim() || field.defaultValue?.trim();
    if (val) {
      put(field.key, val);
      put(field.label, val);
    }
  }

  for (const [k, v] of Object.entries(values)) {
    put(k, v);
  }

  return tokenMap;
}

export function applySampleTemplateAutoFill(
  templateText: string,
  service: {
    id: string;
    code: string;
    titleEn: string;
    titleNe: string;
    intakeFields: ServiceIntakeField[];
  },
  values: Record<string, string>,
  brand: WhiteLabelBrandConfig,
  clientContext?: Partial<ClientContextData>,
  requestedLang: 'nepali' | 'english' | 'bilingual' = 'bilingual'
): DocumentPreviewOutput {
  const tokenMap = buildTemplateTokenMap(service, values, brand, clientContext);

  let populated = templateText.replace(/\r\n/g, '\n').trim();

  // Replace {{token}}, {token}, and [token] placeholders case-insensitively
  for (const [tokenKey, tokenValue] of tokenMap.entries()) {
    const escaped = escapeRegExp(tokenKey);
    const patterns = [
      new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, 'gi'),
      new RegExp(`\\{\\s*${escaped}\\s*\\}`, 'gi'),
      new RegExp(`\\[\\s*${escaped}\\s*\\]`, 'gi'),
    ];
    for (const pattern of patterns) {
      populated = populated.replace(pattern, tokenValue);
    }
  }

  const lines = populated
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const fullName =
    clientContext?.fullName?.trim() ||
    values.clientName?.trim() ||
    values.applicantName?.trim() ||
    values.petitionerName?.trim() ||
    values.grantorName?.trim() ||
    values.tenantName?.trim() ||
    'Client / निवेदक';
  const dateVal =
    clientContext?.date?.trim() ||
    values.date?.trim() ||
    new Date().toISOString().slice(0, 10);

  // Extract filled fields that weren't already matched verbatim inside body text
  const clauses: { title: string; detail: string }[] = [];
  for (const field of service.intakeFields) {
    const fieldVal = values[field.key]?.trim();
    if (fieldVal && !populated.includes(fieldVal)) {
      clauses.push({ title: field.label, detail: fieldVal });
    }
  }
  if (
    clientContext?.citizenshipNo?.trim() &&
    !populated.includes(clientContext.citizenshipNo.trim())
  ) {
    clauses.push({
      title: 'Citizenship No.',
      detail: clientContext.citizenshipNo.trim(),
    });
  }
  if (
    clientContext?.fatherGrandfatherName?.trim() &&
    !populated.includes(clientContext.fatherGrandfatherName.trim())
  ) {
    clauses.push({
      title: 'Father / Grandfather',
      detail: clientContext.fatherGrandfatherName.trim(),
    });
  }
  if (
    clientContext?.address?.trim() &&
    !populated.includes(clientContext.address.trim())
  ) {
    clauses.push({
      title: 'Address',
      detail: clientContext.address.trim(),
    });
  }
  clauses.push({
    title: 'Sample Template Mode',
    detail: `${brand.firmNameEn} (${brand.licenseNumber})`,
  });

  const addressedTo =
    values.targetAuthority?.trim() ||
    values.authorityName?.trim() ||
    values.wardOffice?.trim() ||
    (lines.length > 1 && lines[0].length < 140 ? lines[0] : `Prepared for ${fullName}`);

  const bodyParagraphs =
    lines.length > 1 && addressedTo === lines[0] ? lines.slice(1) : lines;

  return {
    referenceCode: `${service.code.replace(/[^A-Z0-9]/gi, '').slice(0, 4) || 'SMP'}-${brand.licenseNumber.slice(0, 5)}`,
    headingEn: requestedLang === 'nepali' ? '' : `${service.titleEn}`,
    headingNe: requestedLang === 'english' ? '' : `${service.titleNe}`,
    addressedTo,
    bodyParagraphs:
      bodyParagraphs.length > 0
        ? bodyParagraphs
        : [populated || `Sample draft prepared for ${fullName}.`],
    clauses,
    signatoryLine:
      requestedLang === 'nepali'
        ? `दस्तखत: ${fullName}   |   मिति: ${dateVal}`
        : `Executed / Submitted by: ${fullName}   |   Date: ${dateVal}`,
  };
}
