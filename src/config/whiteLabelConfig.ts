export type BrandLogoVariant = 'scale' | 'pillars' | 'shield';

export interface SocialLinkItem {
  platform: 'LinkedIn' | 'Facebook' | 'X' | 'Website';
  label: string;
  url: string;
}

export interface PracticeAreaItem {
  index: string;
  titleEn: string;
  titleNe: string;
  description: string;
  descriptionNe?: string;
  jurisdictionNote: string;
  jurisdictionNoteNe?: string;
}

export interface WhiteLabelBrandConfig {
  id: string;
  profileLabel: string;
  profileLabelNe?: string;
  firmType: string;
  firmTypeNe?: string;
  firmNameEn: string;
  firmNameNe: string;
  principalNameEn: string;
  principalNameNe: string;
  tagline: string;
  taglineNe?: string;
  heroSummary: string;
  heroSummaryNe?: string;
  licenseLabel: string;
  licenseLabelNe?: string;
  licenseNumber: string;
  establishedYear: string;
  logo: {
    variant: BrandLogoVariant;
    mode?: 'icon' | 'text' | 'image';
    imageUrl?: string;
    monogram: string;
  };
  theme: {
    primary: string;
    secondary: string;
    onPrimary: string;
    primaryTint: string;
    secondaryTint: string;
  };
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    officeAddressEn: string;
    officeAddressNe: string;
    officeHours: string;
    officeHoursNe?: string;
    googleMapsUrl?: string;
  };
  socialLinks: SocialLinkItem[];
  heroVisual: {
    imageUrl: string;
    alt: string;
    caption: string;
    captionNe?: string;
  };
  aboutBio?: string;
  aboutBioNe?: string;
  practiceAreas: PracticeAreaItem[];
  recommendedServiceIds: string[];
  legalDisclaimer: string;
  legalDisclaimerNe?: string;
  letterheadHeaderText?: string;
  letterheadFooterText?: string;
}

/**
 * Centralized White-Label Registry
 * --------------------------------
 * To rebrand the entire application for any lawyer, law firm, or legal clinic,
 * update the active configuration object or add a new entry here. Zero UI edits required.
 */
export const WHITE_LABEL_PROFILES: WhiteLabelBrandConfig[] = [
  {
    id: 'advocate-adhikari',
    profileLabel: 'Individual Advocate',
    profileLabelNe: 'व्यक्तिगत अधिवक्ता',
    firmType: 'Solo Legal Practice',
    firmTypeNe: 'एकल कानुनी अभ्यास',
    firmNameEn: 'Adhikari Legal Chamber',
    firmNameNe: 'अधिकारी कानुनी कक्ष',
    principalNameEn: 'Adv. Ramesh Prasad Adhikari',
    principalNameNe: 'अधिवक्ता रमेश प्रसाद अधिकारी',
    tagline: 'Precision Legal Drafting & Civic Counsel in Kathmandu',
    taglineNe: 'काठमाडौंमा भरपर्दो कानुनी मस्यौदा तथा नागरिक परामर्श सेवा',
    heroSummary:
      'Direct advocate-led drafting for property leases, powers of attorney, ward recommendations, and certified court petitions with clear timelines and fixed consultation guidance.',
    heroSummaryNe:
      'घर बहाल सम्झौता, अधिकृत वारेसनामा, वडा सिफारिस तथा अदालती निवेदनहरूको स्पष्ट समयसीमा र अनुभवी अधिवक्ताको प्रत्यक्ष मार्गदर्शनमा मस्यौदा सेवा।',
    licenseLabel: 'Nepal Bar Council License',
    licenseLabelNe: 'नेपाल बार काउन्सिल प्रमाणपत्र नं.',
    licenseNumber: 'NBC-14892',
    establishedYear: '2014',
    logo: {
      variant: 'scale',
      monogram: 'RA',
    },
    theme: {
      primary: '#8B1E24',
      secondary: '#9A6B2F',
      onPrimary: '#FFFFFF',
      primaryTint: 'rgba(139, 30, 36, 0.08)',
      secondaryTint: 'rgba(154, 107, 47, 0.11)',
    },
    contact: {
      phone: '+977-9841234567',
      whatsapp: '9779841234567',
      email: 'chamber@adhikarilegal.com.np',
      officeAddressEn: 'Ramshah Path, Putalisadak-28, Kathmandu (Opposite Supreme Court Gate)',
      officeAddressNe: 'रामशाह पथ, पुतलीसडक–२८, काठमाडौं (सर्वोच्च अदालत गेट अगाडि)',
      officeHours: 'Sun–Fri · 09:30–17:30 NPT',
      officeHoursNe: 'आइतबार–शुक्रबार · बिहान ९:३०–साँझ ५:३०',
      googleMapsUrl: 'https://maps.google.com/?q=Ramshah+Path+Putalisadak+Kathmandu',
    },
    socialLinks: [
      { platform: 'LinkedIn', label: 'LinkedIn Profile', url: 'https://linkedin.com' },
      { platform: 'Facebook', label: 'Chamber Updates', url: 'https://facebook.com' },
      { platform: 'Website', label: 'Bar Directory', url: 'https://nepalbarcouncil.org.np' },
    ],
    heroVisual: {
      imageUrl: '/src/assets/images/advocate_chamber_1797230059234.jpg',
      alt: 'Senior advocate reviewing legal folios at a sunlit teak desk in a Kathmandu chamber',
      caption: 'Chamber consultation desk · Ramshah Path, Kathmandu',
      captionNe: 'परामर्श कक्ष · रामशाह पथ, काठमाडौं',
    },
    aboutBio:
      'Founded in 2014 at Ramshah Path opposite the Supreme Court Gate, Adhikari Legal Chamber serves individuals, families, and diaspora Nepalis with clear, structured bilingual drafting. Every deed, ward Sifaris, and power of attorney is reviewed personally by Adv. Ramesh Prasad Adhikari for procedural readiness before district, municipal, and embassy desks.',
    aboutBioNe:
      'सन् २०१४ मा सर्वोच्च अदालत गेट अगाडि रामशाह पथमा स्थापित अधिकारी कानुनी कक्षले व्यक्ति, परिवार र विदेशमा रहनुभएका नेपालीहरूलाई स्पष्ट र व्यवस्थित नेपाली तथा अङ्ग्रेजी कानुनी मस्यौदा सेवा प्रदान गर्दै आएको छ। प्रत्येक लिखत, वडा सिफारिस र वारेसनामा अदालत, मालपोत तथा दूतावासको प्रक्रियाअनुसार अधिवक्ता रमेश प्रसाद अधिकारीद्वारा जाँच गरिन्छ।',
    practiceAreas: [
      {
        index: '01.',
        titleEn: 'Property & Tenancy Deeds',
        titleNe: 'घरजग्गा तथा बहाल सम्झौता',
        description:
          'Bilingual residential and commercial lease agreements, security deposit covenants, and ward registration compliance.',
        descriptionNe:
          'आवासीय र व्यावसायिक घर बहाल सम्झौता, धरौटी शर्त तथा वडा कार्यालय दर्ता प्रक्रिया अनुसारको लिखत तयारी।',
        jurisdictionNote: 'District & Municipal Compliance',
        jurisdictionNoteNe: 'जिल्ला तथा स्थानीय तह',
      },
      {
        index: '02.',
        titleEn: 'Authorized Waresnama',
        titleNe: 'अधिकृत वारेसनामा',
        description:
          'Court-ready special and general powers of attorney for diaspora Nepalis and domestic property representation.',
        descriptionNe:
          'स्वदेश तथा विदेशमा रहेका नागरिकका लागि अदालत, मालपोत र प्रशासनिक कार्यका निम्ति अधिकृत वारेसनामा।',
        jurisdictionNote: 'Muluki Civil Procedure Code',
        jurisdictionNoteNe: 'मुलुकी देवानी कार्यविधि संहिता',
      },
      {
        index: '03.',
        titleEn: 'Municipal Sifaris & Petitions',
        titleNe: 'वडा सिफारिस तथा निवेदन',
        description:
          'Structured ward recommendation drafts, relationship verifications, and formal administrative Nibedan submissions.',
        descriptionNe:
          'बसौबास, नाता प्रमाणित, नागरिकता तथा प्रशासनिक कामका लागि वडा सिफारिस र औपचारिक निवेदन मस्यौदा।',
        jurisdictionNote: 'Ward & CDO Offices',
        jurisdictionNoteNe: 'वडा तथा जिल्ला प्रशासन',
      },
      {
        index: '04.',
        titleEn: 'Notarized & Legal Translation',
        titleNe: 'प्रमाणित कानुनी अनुवाद',
        description:
          'Accurate English-Nepali translation of land ownership certificates (Lalpurja), citizenship, and court orders.',
        descriptionNe:
          'लालपुर्जा, नागरिकता, नाता प्रमाणित र अदालती आदेशहरूको शुद्ध अङ्ग्रेजी–नेपाली कानुनी अनुवाद।',
        jurisdictionNote: 'Embassy & Court Standard',
        jurisdictionNoteNe: 'दूतावास र अदालत स्तर',
      },
    ],
    recommendedServiceIds: ['sifaris', 'house-rent', 'waresnama', 'nibedan', 'legal-translation'],
    legalDisclaimer:
      'Preliminary drafts generated through this tool are prepared solely for client intake and structural clarity. They do not establish an advocate-client relationship or constitute formal legal advice until reviewed, stamped, and signed by Adv. Ramesh Prasad Adhikari.',
    legalDisclaimerNe:
      'यस उपकरणबाट तयार हुने प्रारम्भिक मस्यौदा केवल सेवाग्राहीको विवरण सङ्कलन र रूपरेखा स्पष्टताका लागि हो। अधिवक्ता रमेश प्रसाद अधिकारीद्वारा जाँच, सही र छाप नलागेसम्म यसलाई औपचारिक कानुनी सल्लाह वा वकालत सम्बन्ध मानिने छैन।',
  },
  {
    id: 'himalayan-apex-law',
    profileLabel: 'Corporate Law Firm',
    profileLabelNe: 'संस्थागत ल फर्म',
    firmType: 'Full-Service Corporate & Commercial Firm',
    firmTypeNe: 'व्यावसायिक तथा संस्थागत कानुनी फर्म',
    firmNameEn: 'Himalayan Apex Law Associates',
    firmNameNe: 'हिमालयन एपेक्स ल एसोसिएट्स',
    principalNameEn: 'Senior Partner: Adv. Sunita Sharma & Associates',
    principalNameNe: 'वरिष्ठ साझेदार: अधिवक्ता सुनिता शर्मा र सहयोगीहरू',
    tagline: 'Commercial Contracts, Cross-Border Counsel & Regulatory Drafting',
    taglineNe: 'व्यावसायिक करार, कम्पनी नियमन तथा प्रमाणित कानुनी मस्यौदा',
    heroSummary:
      'Structured legal documentation, commercial lease structuring, corporate representation mandates, and certified bilingual filings for enterprises and foreign-invested ventures across Nepal.',
    heroSummaryNe:
      'कम्पनी तथा व्यावसायिक संस्थाहरूका लागि व्यापारिक बहाल करार, संस्थागत अख्तियारी, नियमनकारी निवेदन तथा द्विभाषिक प्रमाणित कागजात तयारी।',
    licenseLabel: 'Firm Reg. & Bar Council',
    licenseLabelNe: 'फर्म दर्ता र बार काउन्सिल नं.',
    licenseNumber: 'NBC-F-0942 · OCR-21884',
    establishedYear: '2011',
    logo: {
      variant: 'pillars',
      monogram: 'HA',
    },
    theme: {
      primary: '#16324F',
      secondary: '#A67C2E',
      onPrimary: '#FFFFFF',
      primaryTint: 'rgba(22, 50, 79, 0.08)',
      secondaryTint: 'rgba(166, 124, 46, 0.11)',
    },
    contact: {
      phone: '+977-01-5529810',
      whatsapp: '9779851099810',
      email: 'counsel@himalayanapexlaw.com.np',
      officeAddressEn: 'Jhamsikhel Heritage Wing, Ward-3, Lalitpur Metropolitan City',
      officeAddressNe: 'झम्सिखेल हेरिटेज विङ, वडा–३, ललितपुर महानगरपालिका',
      officeHours: 'Mon–Fri · 09:00–18:00 NPT',
      officeHoursNe: 'सोमबार–शुक्रबार · बिहान ९:००–साँझ ६:००',
      googleMapsUrl: 'https://maps.google.com/?q=Jhamsikhel+Lalitpur+Nepal',
    },
    socialLinks: [
      { platform: 'LinkedIn', label: 'Corporate LinkedIn', url: 'https://linkedin.com' },
      { platform: 'X', label: 'Legal Briefings', url: 'https://x.com' },
      { platform: 'Website', label: 'Firm Portal', url: 'https://example.com' },
    ],
    heroVisual: {
      imageUrl: '/src/assets/images/corporate_law_firm_1797230059300.jpg',
      alt: 'Corporate legal associates seated at a walnut conference table overlooking the Himalayan foothills',
      caption: 'Commercial advisory suite · Jhamsikhel, Lalitpur',
      captionNe: 'व्यावसायिक परामर्श कक्ष · झम्सिखेल, ललितपुर',
    },
    aboutBio:
      'Himalayan Apex Law Associates advises domestic enterprises, joint ventures, and institutional landlords across Nepal from our Jhamsikhel advisory suite. Since 2011, our corporate and regulatory team has delivered bilingual lease frameworks, board mandates, and certified compliance filings.',
    aboutBioNe:
      'सन् २०११ देखि झम्सिखेल, ललितपुरबाट सञ्चालित हिमालयन एपेक्स ल एसोसिएट्सले स्वदेशी तथा विदेशी लगानीका कम्पनी र संस्थाहरूलाई व्यावसायिक करार, बोर्ड अख्तियारी र नियमनकारी कागजातहरूमा परामर्श दिँदै आएको छ।',
    practiceAreas: [
      {
        index: '01.',
        titleEn: 'Commercial & Office Leases',
        titleNe: 'व्यावसायिक भवन बहाल करार',
        description:
          'Institutional lease schedules, escalation clauses, tax withholding alignment, and corporate exit protections.',
        descriptionNe:
          'संस्थागत कार्यालय तथा व्यावसायिक भवनको बहाल करार, भाडा वृद्धि शर्त र कर कट्टी व्यवस्था।',
        jurisdictionNote: 'Commercial & Tax Compliance',
        jurisdictionNoteNe: 'व्यावसायिक तथा कर कानुन',
      },
      {
        index: '02.',
        titleEn: 'Corporate Attorney Mandates',
        titleNe: 'संस्थागत वारेसनामा तथा अख्तियारी',
        description:
          'Board-backed Waresnama and representation authorizations for regulatory hearings, OCR filings, and banking.',
        descriptionNe:
          'कम्पनी रजिष्ट्रार कार्यालय, बैंक तथा सरकारी निकायमा प्रतिनिधित्वका लागि संस्थागत अख्तियारनामा।',
        jurisdictionNote: 'OCR & Department of Industry',
        jurisdictionNoteNe: 'कम्पनी रजिष्ट्रार र उद्योग विभाग',
      },
      {
        index: '03.',
        titleEn: 'Regulatory Petitions & Filings',
        titleNe: 'नियमनकारी निवेदन तथा प्रतिवेदन',
        description:
          'Formal Nibedan, compliance clarifications, and statutory applications before ministries and tribunals.',
        descriptionNe:
          'मन्त्रालय, नियामक निकाय र न्यायाधिकरण समक्ष पेश गरिने वैधानिक निवेदन तथा स्पष्टीकरण।',
        jurisdictionNote: 'Tribunals & Ministries',
        jurisdictionNoteNe: 'न्यायाधिकरण र मन्त्रालय',
      },
      {
        index: '04.',
        titleEn: 'Bilingual Legal Translation',
        titleNe: 'द्विभाषिक प्रमाणित अनुवाद',
        description:
          'Certified translation of Memoranda of Association, audit resolutions, and judicial filings for cross-border counsel.',
        descriptionNe:
          'प्रबन्धपत्र, नियमावली, लेखापरीक्षण निर्णय र अदालती लिखतहरूको प्रमाणित द्विभाषिक अनुवाद।',
        jurisdictionNote: 'Notary & Diplomatic Use',
        jurisdictionNoteNe: 'नोटरी तथा कूटनीतिक प्रयोग',
      },
    ],
    recommendedServiceIds: ['house-rent', 'legal-translation', 'waresnama', 'nibedan', 'sifaris'],
    legalDisclaimer:
      'All automated document previews produced on this portal serve as preliminary commercial intake drafts only. Formal legal opinions and representation require an executed engagement letter with Himalayan Apex Law Associates.',
    legalDisclaimerNe:
      'यस पोर्टलबाट तयार हुने मस्यौदाहरू प्रारम्भिक व्यावसायिक रूपरेखा मात्र हुन्। औपचारिक कानुनी राय वा प्रतिनिधित्वका लागि हिमालयन एपेक्स ल एसोसिएट्ससँग लिखित सम्झौता आवश्यक पर्दछ।',
  },
  {
    id: 'nyaya-setu-clinic',
    profileLabel: 'Legal Aid Clinic',
    profileLabelNe: 'सामुदायिक कानुनी सहायता',
    firmType: 'Community & Civic Legal Aid Initiative',
    firmTypeNe: 'सामुदायिक तथा नागरिक कानुनी सहायता केन्द्र',
    firmNameEn: 'Nyaya Setu Community Legal Aid',
    firmNameNe: 'न्याय सेतु सामुदायिक कानुनी सहायता',
    principalNameEn: 'Coordinated by Adv. Binita Gurung & Paralegal Fellows',
    principalNameNe: 'संयोजक: अधिवक्ता विनिता गुरुङ तथा कानुनी सहयोगी समूह',
    tagline: 'Accessible Civic Documentation & Plain-Language Legal Support',
    taglineNe: 'सर्वसाधारणका लागि सरल भाषामा सुलभ नागरिक कागजात र कानुनी सहयोग',
    heroSummary:
      'Guided public-interest assistance for citizens preparing ward recommendations, fair housing agreements, family authorizations, and administrative petitions with zero technical barriers.',
    heroSummaryNe:
      'वडा सिफारिस, सरल घर बहाल सम्झौता, पारिवारिक वारेसनामा र प्रशासनिक निवेदन तयार पार्न आम नागरिकका लागि सहज र मार्गदर्शनयुक्त सेवा।',
    licenseLabel: 'Legal Aid Reg. & Bar ID',
    licenseLabelNe: 'सहायता केन्द्र दर्ता र बार नं.',
    licenseNumber: 'CLAC-407 · NBC-19204',
    establishedYear: '2019',
    logo: {
      variant: 'shield',
      monogram: 'NS',
    },
    theme: {
      primary: '#1B4D3E',
      secondary: '#A85D2A',
      onPrimary: '#FFFFFF',
      primaryTint: 'rgba(27, 77, 62, 0.08)',
      secondaryTint: 'rgba(168, 93, 42, 0.11)',
    },
    contact: {
      phone: '+977-01-4478219',
      whatsapp: '9779803344556',
      email: 'helpdesk@nyayasetu.org.np',
      officeAddressEn: 'Chabahil Civic Hub, Ward-7, Kathmandu (2nd Floor Public Desk)',
      officeAddressNe: 'चाबहिल नागरिक केन्द्र, वडा–७, काठमाडौं (दोस्रो तल्ला सार्वजनिक डेस्क)',
      officeHours: 'Sun–Fri · 10:00–16:30 NPT',
      officeHoursNe: 'आइतबार–शुक्रबार · बिहान १०:००–अपराह्न ४:३०',
      googleMapsUrl: 'https://maps.google.com/?q=Chabahil+Kathmandu+Nepal',
    },
    socialLinks: [
      { platform: 'Facebook', label: 'Community Helpdesk', url: 'https://facebook.com' },
      { platform: 'Website', label: 'Civic Resources', url: 'https://example.org' },
    ],
    heroVisual: {
      imageUrl: '/src/assets/images/legal_aid_clinic_1797230060676.jpg',
      alt: 'Legal aid counselor speaking warmly with a community member across an oak consultation table',
      caption: 'Public legal aid desk · Chabahil, Kathmandu',
      captionNe: 'सार्वजनिक कानुनी सहायता कक्ष · चाबहिल, काठमाडौं',
    },
    aboutBio:
      'Nyaya Setu Community Legal Aid bridges everyday citizens and public offices with accessible, plain-language legal documentation. Operating from Chabahil Civic Hub since 2019, our fellows and supervising advocates help tenants, seniors, and families prepare ward applications and fair agreements.',
    aboutBioNe:
      'सन् २०१९ देखि चाबहिल नागरिक केन्द्रबाट सञ्चालित न्याय सेतु सामुदायिक कानुनी सहायताले आम नागरिक, ज्येष्ठ नागरिक, विद्यार्थी र परिवारलाई सरल र स्पष्ट भाषामा वडा निवेदन तथा निष्पक्ष सम्झौता तयार पार्न सघाउँदै आएको छ।',
    practiceAreas: [
      {
        index: '01.',
        titleEn: 'Ward Sifaris & Civic Letters',
        titleNe: 'नागरिक तथा वडा सिफारिस सहायता',
        description:
          'Guided preparation of residency, birth/relationship, and social security ward recommendation applications.',
        descriptionNe:
          'बसोबास, जन्म/नाता प्रमाणित र सामाजिक सुरक्षा भत्ताका लागि वडा सिफारिस निवेदन लेखन सहयोग।',
        jurisdictionNote: 'Local Ward & Municipality',
        jurisdictionNoteNe: 'वडा र नगरपालिका',
      },
      {
        index: '02.',
        titleEn: 'Fair Tenant & Rent Deeds',
        titleNe: 'सरल घर बहाल सम्झौता',
        description:
          'Balanced plain-language tenancy agreements protecting both homeowners and student or family tenants.',
        descriptionNe:
          'घरधनी र बहालवाला दुवैको हक सुरक्षित हुने सरल भाषाको घर बहाल सम्झौता।',
        jurisdictionNote: 'Local Judicial Committee',
        jurisdictionNoteNe: 'स्थानीय न्यायिक समिति',
      },
      {
        index: '03.',
        titleEn: 'Family & Pension Waresnama',
        titleNe: 'पारिवारिक तथा पेन्सन वारेसनामा',
        description:
          'Clear authorization templates for elderly citizens, migrant workers, and dependents managing local errands.',
        descriptionNe:
          'ज्येष्ठ नागरिक, वैदेशिक रोजगारीमा रहेका व्यक्ति र परिवारका सदस्यका लागि मञ्जुरीनामा तथा वारेसनामा।',
        jurisdictionNote: 'District & Ward Verification',
        jurisdictionNoteNe: 'जिल्ला र वडा प्रमाणीकरण',
      },
      {
        index: '04.',
        titleEn: 'Citizen Nibedan & Translations',
        titleNe: 'नागरिक निवेदन र अनुवाद',
        description:
          'Accessible petition drafting for municipal offices, police reports, and essential document translations.',
        descriptionNe:
          'नगरपालिका, प्रशासन र अत्यावश्यक कागजातका लागि सरल निवेदन तथा अनुवाद सहायता।',
        jurisdictionNote: 'Public Administration Desk',
        jurisdictionNoteNe: 'सार्वजनिक प्रशासन सेवा',
      },
    ],
    recommendedServiceIds: ['sifaris', 'nibedan', 'house-rent', 'waresnama', 'legal-translation'],
    legalDisclaimer:
      'Nyaya Setu provides educational intake templates and preliminary civic drafting support. Final verification, court filing, or notarized attestation must be completed in person with our supervising licensed advocate.',
    legalDisclaimerNe:
      'न्याय सेतुले प्रारम्भिक नागरिक कागजात मस्यौदा र शैक्षिक सहयोग मात्र प्रदान गर्दछ। अन्तिम प्रमाणीकरण, अदालत दर्ता वा नोटरी कार्यका लागि हाम्रो अधिवक्तासँग प्रत्यक्ष भेटघाट आवश्यक हुन्छ।',
  },
];

export const DEFAULT_BRAND_ID = WHITE_LABEL_PROFILES[0].id;

export function getBrandById(id: string): WhiteLabelBrandConfig {
  return WHITE_LABEL_PROFILES.find((profile) => profile.id === id) ?? WHITE_LABEL_PROFILES[0];
}
