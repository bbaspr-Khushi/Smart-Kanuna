import { WhiteLabelBrandConfig } from '../config/whiteLabelConfig';

export interface ExportableDraftPayload {
  referenceCode: string;
  headingEn: string;
  headingNe: string;
  addressedTo: string;
  bodyText: string;
  clauses: { title: string; detail: string }[];
  signatoryLine: string;
  showLetterhead: boolean;
  encodingNote?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildPlainTextDraft(
  draft: ExportableDraftPayload,
  brand: WhiteLabelBrandConfig
): string {
  const lines: string[] = [];

  if (draft.showLetterhead) {
    lines.push(`${brand.firmNameEn} (${brand.firmNameNe})`);
    lines.push(`${brand.principalNameEn} | ${brand.licenseLabel}: ${brand.licenseNumber}`);
    lines.push(`${brand.contact.officeAddressEn} | Tel: ${brand.contact.phone} | ${brand.contact.email}`);
    if (brand.letterheadHeaderText) {
      lines.push(brand.letterheadHeaderText);
    }
    lines.push('====================================================================');
  }

  lines.push(`Reference: ${draft.referenceCode}`);
  if (draft.headingEn) lines.push(draft.headingEn);
  if (draft.headingNe) lines.push(draft.headingNe);
  lines.push('');
  if (draft.addressedTo) {
    lines.push(draft.addressedTo);
    lines.push('');
  }
  lines.push(draft.bodyText);

  if (draft.clauses.length > 0) {
    lines.push('');
    lines.push('Key Particulars:');
    draft.clauses.forEach((c) => {
      lines.push(`- ${c.title}: ${c.detail}`);
    });
  }

  lines.push('');
  lines.push(draft.signatoryLine);

  if (draft.showLetterhead) {
    lines.push('');
    lines.push('--------------------------------------------------------------------');
    if (brand.letterheadFooterText) {
      lines.push(brand.letterheadFooterText);
    } else {
      lines.push(`${brand.firmNameEn} · ${brand.contact.officeAddressEn}`);
      lines.push(`Disclaimer: ${brand.legalDisclaimer}`);
    }
  }

  return lines.join('\n');
}

export function downloadDraftAsTxt(
  draft: ExportableDraftPayload,
  brand: WhiteLabelBrandConfig
): void {
  const content = buildPlainTextDraft(draft, brand);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const safeRef = draft.referenceCode.replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerDownload(blob, `${safeRef}_legal_draft.txt`);
}

export function downloadDraftAsDoc(
  draft: ExportableDraftPayload,
  brand: WhiteLabelBrandConfig
): void {
  const paragraphsHtml = draft.bodyText
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin:0 0 12pt 0;line-height:1.65;white-space:pre-line;">${escapeHtml(block.trim())}</p>`
    )
    .join('');

  const clausesHtml =
    draft.clauses.length > 0
      ? `<table style="width:100%;border-collapse:collapse;margin-top:14pt;border-top:1pt solid #d8cfbe;">
          ${draft.clauses
            .map(
              (c) => `<tr>
                <td style="padding:6pt 8pt 6pt 0;font-weight:bold;width:32%;vertical-align:top;border-bottom:0.5pt solid #eee;">${escapeHtml(
                  c.title
                )}</td>
                <td style="padding:6pt 0;color:#333;border-bottom:0.5pt solid #eee;">${escapeHtml(
                  c.detail
                )}</td>
              </tr>`
            )
            .join('')}
        </table>`
      : '';

  const letterheadHeader = draft.showLetterhead
    ? `<div style="border-bottom:2pt solid ${escapeHtml(
        brand.theme.primary
      )};padding-bottom:10pt;margin-bottom:16pt;">
        <div style="font-size:18pt;font-weight:bold;color:#1C1917;">${escapeHtml(
          brand.firmNameEn
        )}</div>
        <div style="font-size:12pt;color:${escapeHtml(
          brand.theme.primary
        )};margin-top:2pt;">${escapeHtml(brand.firmNameNe)}</div>
        <div style="font-size:9.5pt;color:#57534E;margin-top:4pt;">
          ${escapeHtml(brand.principalNameEn)} · ${escapeHtml(brand.licenseLabel)}: ${escapeHtml(
        brand.licenseNumber
      )}<br/>
          ${escapeHtml(brand.contact.officeAddressEn)} · Tel: ${escapeHtml(
        brand.contact.phone
      )} · ${escapeHtml(brand.contact.email)}
        </div>
        ${
          brand.letterheadHeaderText
            ? `<div style="font-size:9pt;color:#44403C;margin-top:5pt;white-space:pre-line;">${escapeHtml(
                brand.letterheadHeaderText
              )}</div>`
            : ''
        }
      </div>`
    : '';

  const letterheadFooter = draft.showLetterhead
    ? `<div style="margin-top:22pt;padding-top:10pt;border-top:1pt solid #d8cfbe;font-size:8.5pt;color:#78716C;">
        ${
          brand.letterheadFooterText
            ? `<div style="white-space:pre-line;">${escapeHtml(brand.letterheadFooterText)}</div>`
            : `<div><strong>${escapeHtml(brand.firmNameEn)}</strong> · ${escapeHtml(
                brand.contact.officeAddressEn
              )} · ${escapeHtml(brand.contact.phone)}</div>
        <div style="margin-top:4pt;">${escapeHtml(brand.legalDisclaimer)}</div>`
        }
      </div>`
    : '';

  const htmlDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(draft.headingEn || draft.referenceCode)}</title>
</head>
<body style="font-family:'Noto Sans Devanagari','Calibri','Georgia',sans-serif;font-size:11pt;color:#1C1917;margin:36pt;">
  ${letterheadHeader}
  <div style="font-size:9pt;color:#78716C;margin-bottom:8pt;">REF: ${escapeHtml(
    draft.referenceCode
  )}</div>
  ${
    draft.headingEn
      ? `<h1 style="font-size:15pt;margin:0 0 4pt 0;">${escapeHtml(draft.headingEn)}</h1>`
      : ''
  }
  ${
    draft.headingNe
      ? `<h2 style="font-size:13pt;margin:0 0 12pt 0;color:#44403C;">${escapeHtml(
          draft.headingNe
        )}</h2>`
      : ''
  }
  ${
    draft.addressedTo
      ? `<div style="background:#FAF8F4;border:1pt solid #E5DEC9;padding:10pt;margin-bottom:14pt;white-space:pre-line;font-weight:bold;">${escapeHtml(
          draft.addressedTo
        )}</div>`
      : ''
  }
  ${paragraphsHtml}
  ${clausesHtml}
  <div style="margin-top:20pt;font-weight:bold;">${escapeHtml(draft.signatoryLine)}</div>
  ${letterheadFooter}
</body>
</html>`;

  const blob = new Blob(['\ufeff', htmlDoc], { type: 'application/msword;charset=utf-8' });
  const safeRef = draft.referenceCode.replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerDownload(blob, `${safeRef}_legal_draft.doc`);
}
