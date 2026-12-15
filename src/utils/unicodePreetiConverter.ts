/**
 * Bidirectional Nepali Unicode (Devanagari) <-> Preeti Font Converter
 * -----------------------------------------------------------------
 * Handles core consonants, independent vowels, matra reordering (pre-base ि),
 * conjuncts (क्ष, त्र, ज्ञ, श्र), half-forms (्), reph (र्), and Nepali numerals.
 */

const CONSONANT_TO_PREETI: Record<string, string> = {
  क: 's',
  ख: 'v',
  ग: 'u',
  घ: '3',
  ङ: 'ª',
  च: 'r',
  छ: '5',
  ज: 'h',
  झ: 'em',
  ञ: '¥',
  ट: '6',
  ठ: '7',
  ड: '8',
  ढ: '9',
  ण: '0f',
  त: 't',
  थ: 'y',
  द: 'b',
  ध: 'w',
  न: 'g',
  प: 'k',
  फ: 'km',
  ब: 'a',
  भ: 'e',
  म: 'd',
  य: 'o',
  र: '/',
  ल: 'n',
  व: 'j',
  श: 'z',
  ष: 'if',
  स: ';',
  ह: 'x',
};

const HALF_CONSONANT_TO_PREETI: Record<string, string> = {
  क: 'S',
  ख: 'V',
  ग: 'U',
  घ: '#',
  च: 'R',
  ज: 'H',
  ण: '0',
  त: 'T',
  थ: 'Y',
  ध: 'W',
  न: 'G',
  प: 'K',
  फ: 'Km',
  ब: 'A',
  भ: 'E',
  म: 'D',
  ल: 'N',
  व: 'J',
  श: 'Z',
  ष: 'i',
  स: ':',
};

const VOWEL_TO_PREETI: Record<string, string> = {
  अ: 'c',
  आ: 'cf',
  इ: 'O',
  ई: 'O{',
  उ: 'p',
  ऊ: 'pm',
  ऋ: 'C',
  ए: 'P',
  ऐ: 'P]',
  ओ: 'cf]',
  औ: 'cf}',
};

const MATRA_TO_PREETI: Record<string, string> = {
  'ा': 'f',
  'ी': 'L',
  'ु': "'",
  'ू': '"',
  'ृ': '[',
  'े': ']',
  'ै': '}',
  'ो': 'f]',
  'ौ': 'f}',
  'ं': '+',
  'ँ': 'F',
  'ः': ':',
};

const DIGIT_TO_PREETI: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const PREETI_TO_DIGIT: Record<string, string> = {
  '0': '०',
  '1': '१',
  '2': '२',
  '3': '३',
  '4': '४',
  '5': '५',
  '6': '६',
  '7': '७',
  '8': '८',
  '9': '९',
};

export function unicodeToPreeti(input: string): string {
  if (!input) return '';

  // Normalize special conjuncts first using sentinel tokens
  let text = input
    .replace(/क्ष/g, '\uE001')
    .replace(/त्र/g, '\uE002')
    .replace(/ज्ञ/g, '\uE003')
    .replace(/श्र/g, '\uE004');

  const CONJ_MAP: Record<string, string> = {
    '\uE001': 'If',
    '\uE002': 'q',
    '\uE003': '1',
    '\uE004': '>',
  };

  const HALF_CONJ_MAP: Record<string, string> = {
    '\uE001': 'I',
    '\uE002': 'q\\',
    '\uE003': '1\\',
    '\uE004': '>\\',
  };

  const isBase = (ch: string) => Boolean(CONSONANT_TO_PREETI[ch] || CONJ_MAP[ch]);
  const isMatraOrSign = (ch: string) =>
    ch === 'ि' || Boolean(MATRA_TO_PREETI[ch]);

  let out = '';
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Check Reph (र् followed by a base consonant)
    let hasReph = false;
    if (ch === 'र' && text[i + 1] === '्' && text[i + 2] && isBase(text[i + 2])) {
      hasReph = true;
      i += 2;
    }

    const curr = text[i];

    if (curr && isBase(curr)) {
      // Collect cluster of half-consonants + final full consonant + matras
      let clusterPreeti = '';
      let hasPreBaseI = false;
      let trailingSigns = '';

      while (i < text.length && isBase(text[i])) {
        const baseChar = text[i];
        if (text[i + 1] === '्') {
          // Check for र-kar (क्र, प्र, त्र)
          if (text[i + 2] === 'र') {
            clusterPreeti += (CONSONANT_TO_PREETI[baseChar] ?? CONJ_MAP[baseChar]) + '|';
            i += 3;
            break;
          } else if (text[i + 2] && isBase(text[i + 2])) {
            clusterPreeti +=
              HALF_CONSONANT_TO_PREETI[baseChar] ??
              HALF_CONJ_MAP[baseChar] ??
              `${CONSONANT_TO_PREETI[baseChar] ?? CONJ_MAP[baseChar]}\\`;
            i += 2;
            continue;
          } else {
            // Explicit trailing virama
            clusterPreeti += `${CONSONANT_TO_PREETI[baseChar] ?? CONJ_MAP[baseChar]}\\`;
            i += 2;
            break;
          }
        } else {
          clusterPreeti += CONSONANT_TO_PREETI[baseChar] ?? CONJ_MAP[baseChar];
          i += 1;
          break;
        }
      }

      // Collect following matras / signs
      while (i < text.length && isMatraOrSign(text[i])) {
        const m = text[i];
        if (m === 'ि') {
          hasPreBaseI = true;
        } else {
          trailingSigns += MATRA_TO_PREETI[m] ?? '';
        }
        i += 1;
      }

      out += (hasPreBaseI ? 'l' : '') + clusterPreeti + trailingSigns + (hasReph ? '{' : '');
      continue;
    }

    if (VOWEL_TO_PREETI[curr]) {
      out += VOWEL_TO_PREETI[curr];
      i += 1;
      continue;
    }

    if (MATRA_TO_PREETI[curr]) {
      out += MATRA_TO_PREETI[curr];
      i += 1;
      continue;
    }

    if (DIGIT_TO_PREETI[curr]) {
      out += DIGIT_TO_PREETI[curr];
      i += 1;
      continue;
    }

    if (curr === '।') {
      out += '.';
      i += 1;
      continue;
    }

    out += curr;
    i += 1;
  }

  return out;
}

export function preetiToUnicode(input: string): string {
  if (!input) return '';

  // Multi-character Preeti tokens ordered longest-first
  const multiTokens: [string, string][] = [
    ['cf}', 'औ'],
    ['cf]', 'ओ'],
    ['P]', 'ऐ'],
    ['O{', 'ई'],
    ['pm', 'ऊ'],
    ['cf', 'आ'],
    ['f}', 'ौ'],
    ['f]', 'ो'],
    ['em', 'झ'],
    ['km', 'फ'],
    ['Km', 'फ्'],
    ['0f', 'ण'],
    ['if', 'ष'],
    ['If', 'क्ष'],
  ];

  const singleTokens: Record<string, string> = {
    c: 'अ',
    O: 'इ',
    p: 'उ',
    C: 'ऋ',
    P: 'ए',
    s: 'क',
    S: 'क्',
    v: 'ख',
    V: 'ख्',
    u: 'ग',
    U: 'ग्',
    '3': 'घ',
    'ª': 'ङ',
    r: 'च',
    R: 'च्',
    '5': 'छ',
    h: 'ज',
    H: 'ज्',
    '¥': 'ञ',
    '6': 'ट',
    '7': 'ठ',
    '8': 'ड',
    '9': 'ढ',
    '0': 'ण्',
    t: 'त',
    T: 'त्',
    y: 'थ',
    Y: 'थ्',
    b: 'द',
    w: 'ध',
    W: 'ध्',
    g: 'न',
    G: 'न्',
    k: 'प',
    K: 'प्',
    a: 'ब',
    A: 'ब्',
    e: 'भ',
    E: 'भ्',
    d: 'म',
    D: 'म्',
    o: 'य',
    '/': 'र',
    n: 'ल',
    N: 'ल्',
    j: 'व',
    J: 'व्',
    z: 'श',
    Z: 'श्',
    i: 'ष्',
    ';': 'स',
    ':': 'स्',
    x: 'ह',
    q: 'त्र',
    '1': 'ज्ञ',
    '>': 'श्र',
    I: 'क्ष्',
    f: 'ा',
    L: 'ी',
    "'": 'ु',
    '"': 'ू',
    '[': 'ृ',
    ']': 'े',
    '}': 'ै',
    '+': 'ं',
    F: 'ँ',
    '\\': '्',
    '|': '्र',
    '.': '।',
  };

  // First tokenize Preeti stream
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    // Preserve numbers inside clear numeric contexts if preceded/followed by ASCII digits?
    // In Preeti text, 1/0 are overloaded (`1` = ज्ञ, `0` = ण्). If isolated digit-like sequence, keep careful mapping:
    const slice2 = input.slice(i, i + 3);
    const matchedMulti = multiTokens.find(([p]) => slice2.startsWith(p));
    if (matchedMulti) {
      tokens.push(matchedMulti[1]);
      i += matchedMulti[0].length;
      continue;
    }

    const ch = input[i];
    if (ch === 'l') {
      tokens.push('__PRE_I__');
      i += 1;
      continue;
    }
    if (ch === '{') {
      tokens.push('__REPH__');
      i += 1;
      continue;
    }

    if (singleTokens[ch]) {
      tokens.push(singleTokens[ch]);
    } else if (PREETI_TO_DIGIT[ch]) {
      tokens.push(PREETI_TO_DIGIT[ch]);
    } else {
      tokens.push(ch);
    }
    i += 1;
  }

  // Reorder pre-base ि (__PRE_I__) after consonant cluster & handle __REPH__
  const resolved: string[] = [];
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const tok = tokens[idx];
    if (tok === '__PRE_I__') {
      let j = idx + 1;
      while (j < tokens.length && tokens[j].endsWith('्')) {
        resolved.push(tokens[j]);
        j += 1;
      }
      if (j < tokens.length) {
        resolved.push(tokens[j]);
        idx = j;
      }
      resolved.push('ि');
    } else if (tok === '__REPH__') {
      // Insert र् before last consonant/cluster
      if (resolved.length > 0) {
        const last = resolved.pop()!;
        const matras = new Set(['ा', 'ि', 'ी', 'ु', 'ू', 'ृ', 'े', 'ै', 'ो', 'ौ', 'ं', 'ँ']);
        if (matras.has(last) && resolved.length > 0) {
          const base = resolved.pop()!;
          resolved.push('र्', base, last);
        } else {
          resolved.push('र्', last);
        }
      }
    } else {
      resolved.push(tok);
    }
  }

  return resolved.join('');
}
