export interface LegalGlossaryEntry {
  id: string;
  nepali: string;
  transliteration: string;
  english: string;
  category: 'Property' | 'Court & Procedure' | 'Civic & Municipal' | 'Contracts';
  note: string;
  isCustom?: boolean;
}

export const DEFAULT_LEGAL_GLOSSARY: LegalGlossaryEntry[] = [
  {
    id: 'lalpurja',
    nepali: 'लालपुर्जा (जग्गा धनी प्रमाण पुर्जा)',
    transliteration: 'Lalpurja',
    english: 'Land Ownership Certificate',
    category: 'Property',
    note: 'Official land title deed issued by the Land Revenue Office confirming registered ownership.',
  },
  {
    id: 'malpot',
    nepali: 'मालपोत कार्यालय',
    transliteration: 'Malpot Karyalaya',
    english: 'Land Revenue Office',
    category: 'Property',
    note: 'Government registry handling land transfers (Rajinama), tax collection, and title records.',
  },
  {
    id: 'waresnama',
    nepali: 'वारेसनामा (अधिकृत वारेसनामा)',
    transliteration: 'Waresnama',
    english: 'Power of Attorney / Authorized Representative Deed',
    category: 'Court & Procedure',
    note: 'Written legal authorization empowering an attorney-in-fact to act in court or property matters.',
  },
  {
    id: 'sifaris',
    nepali: 'सिफारिस पत्र',
    transliteration: 'Sifaris Patra',
    english: 'Official Recommendation Letter',
    category: 'Civic & Municipal',
    note: 'Verification or recommendation issued by a local Ward Office or Municipality.',
  },
  {
    id: 'nibedan',
    nepali: 'निवेदन पत्र',
    transliteration: 'Nibedan',
    english: 'Formal Petition / Written Application',
    category: 'Court & Procedure',
    note: 'Formal prayer or application submitted before a court, CDO, or administrative authority.',
  },
  {
    id: 'kitta',
    nepali: 'कित्ता नम्बर',
    transliteration: 'Kitta No.',
    english: 'Cadastral Land Parcel Number',
    category: 'Property',
    note: 'Surveyed plot identification number recorded in the cadastral map and Lalpurja.',
  },
  {
    id: 'ghar-bahal',
    nepali: 'घर बहाल सम्झौता',
    transliteration: 'Ghar Bahal Samjhauta',
    english: 'House Rent / Tenancy Agreement',
    category: 'Contracts',
    note: 'Binding residential or commercial lease agreement under the Muluki Civil Code.',
  },
  {
    id: 'tamsuk',
    nepali: 'तमसुक (कपाली तमसुक)',
    transliteration: 'Tamsuk',
    english: 'Promissory / Monetary Loan Deed',
    category: 'Contracts',
    note: 'Written financial instrument acknowledging debt, interest terms, and repayment schedule.',
  },
  {
    id: 'darta',
    nepali: 'दर्ता',
    transliteration: 'Darta',
    english: 'Official Registration / Filing Entry',
    category: 'Civic & Municipal',
    note: 'Official log entry number assigned when a petition or deed is received by an office.',
  },
  {
    id: 'chalani',
    nepali: 'चलानी',
    transliteration: 'Chalani',
    english: 'Official Dispatch Number',
    category: 'Civic & Municipal',
    note: 'Outgoing correspondence reference number assigned on official letters and Sifaris.',
  },
  {
    id: 'rokka',
    nepali: 'रोक्का',
    transliteration: 'Rokka',
    english: 'Official Freeze / Restraint on Transfer',
    category: 'Property',
    note: 'Legal hold preventing sale or transfer of land or bank assets pending dispute or collateral.',
  },
  {
    id: 'teen-puste',
    nepali: 'तीन पुस्ते विवरण',
    transliteration: 'Teen Puste',
    english: 'Three-Generation Lineage Particulars',
    category: 'Court & Procedure',
    note: 'Mandatory identity record naming the applicant, father, and grandfather in Nepali deeds.',
  },
  {
    id: 'rajinama',
    nepali: 'राजीनामा लिखत',
    transliteration: 'Rajinama Likhat',
    english: 'Voluntary Deed of Sale / Conveyance',
    category: 'Property',
    note: 'Registered transfer deed conveying property ownership from seller to buyer.',
  },
  {
    id: 'muluki-ain',
    nepali: 'मुलुकी देवानी संहिता, २०७४',
    transliteration: 'Muluki Dewani Samhita, 2074',
    english: 'National Civil Code, 2017 (2074 B.S.)',
    category: 'Court & Procedure',
    note: 'Primary statutory civil code governing contracts, tenancy, property, and family law in Nepal.',
  },
];

export const GLOSSARY_STORAGE_KEY = 'whitelabel_legal_custom_glossary_v1';

export function loadMergedGlossary(): LegalGlossaryEntry[] {
  try {
    const raw = window.localStorage.getItem(GLOSSARY_STORAGE_KEY);
    if (!raw) return DEFAULT_LEGAL_GLOSSARY;
    const custom = JSON.parse(raw) as LegalGlossaryEntry[];
    if (!Array.isArray(custom)) return DEFAULT_LEGAL_GLOSSARY;
    return [...custom, ...DEFAULT_LEGAL_GLOSSARY];
  } catch {
    return DEFAULT_LEGAL_GLOSSARY;
  }
}

export function saveCustomGlossaryEntries(entries: LegalGlossaryEntry[]): void {
  try {
    const customOnly = entries.filter((e) => e.isCustom);
    window.localStorage.setItem(GLOSSARY_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota errors
  }
}
