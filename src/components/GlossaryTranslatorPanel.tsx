import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  Copy,
  Languages,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  LegalGlossaryEntry,
  loadMergedGlossary,
  saveCustomGlossaryEntries,
} from '../config/legalGlossary';
import { useTranslation } from '../i18n/LanguageContext';

interface GlossaryTranslatorPanelProps {
  isOpen: boolean;
  isOnline?: boolean;
  activeDraftText: string;
  onInsertTerm: (termText: string) => void;
  onApplyTranslationToDraft: (translatedText: string) => void;
  onClose: () => void;
}

export const GlossaryTranslatorPanel: React.FC<GlossaryTranslatorPanelProps> = ({
  isOpen,
  isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true,
  activeDraftText,
  onInsertTerm,
  onApplyTranslationToDraft,
  onClose,
}) => {
  const { language, t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'translate' | 'glossary'>('translate');
  const [glossary, setGlossary] = useState<LegalGlossaryEntry[]>(() =>
    loadMergedGlossary()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Custom glossary entry form state
  const [newNepali, setNewNepali] = useState('');
  const [newTranslit, setNewTranslit] = useState('');
  const [newEnglish, setNewEnglish] = useState('');
  const [newCategory, setNewCategory] =
    useState<LegalGlossaryEntry['category']>('Property');

  // Translation state
  const [direction, setDirection] = useState<'ne-to-en' | 'en-to-ne'>('ne-to-en');
  const [sourceText, setSourceText] = useState(
    'निवेदकले मालपोत कार्यालयमा लालपुर्जा र कित्ता नम्बर प्रमाणित गरी वारेसनामा पेश गरेको छ।'
  );
  const [translatedText, setTranslatedText] = useState('');
  const [matchedTerms, setMatchedTerms] = useState<string[]>([]);
  const [translationModeNote, setTranslationModeNote] = useState<string | null>(null);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);

  const filteredGlossary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return glossary;
    return glossary.filter(
      (item) =>
        item.nepali.toLowerCase().includes(q) ||
        item.transliteration.toLowerCase().includes(q) ||
        item.english.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q)
    );
  }, [glossary, searchQuery]);

  if (!isOpen) return null;

  const handleAddGlossaryEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNepali.trim() || !newEnglish.trim()) return;

    const entry: LegalGlossaryEntry = {
      id: `custom-${Date.now()}`,
      nepali: newNepali.trim(),
      transliteration: newTranslit.trim() || newNepali.trim(),
      english: newEnglish.trim(),
      category: newCategory,
      note: 'Custom chamber glossary term added for consistent translation.',
      isCustom: true,
    };

    const next = [entry, ...glossary];
    setGlossary(next);
    saveCustomGlossaryEntries(next);
    setNewNepali('');
    setNewTranslit('');
    setNewEnglish('');
    setShowAddForm(false);
  };

  const handleTranslate = async () => {
    const trimmed = sourceText.trim();
    if (!trimmed) {
      setTranslationError(t('glossary.errEmpty'));
      return;
    }
    if (!isOnline) {
      setTranslationError(
        language === 'ne'
          ? 'AI कानुनी अनुवादका लागि इन्टरनेट जडान आवश्यक छ। अफलाइनमा कानुनी शब्दकोश ट्याब प्रयोग गर्न सक्नुहुन्छ।'
          : 'An internet connection is required for AI legal translation. The Legal Glossary dictionary remains available offline.'
      );
      return;
    }

    setIsTranslating(true);
    setTranslationError(null);
    setTranslationModeNote(null);

    try {
      const res = await fetch('/api/gemini/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          direction,
          glossaryEntries: glossary.map((g) => ({
            nepali: g.nepali,
            transliteration: g.transliteration,
            english: g.english,
          })),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setTranslationError(payload.error || 'Translation request failed.');
        return;
      }

      setTranslatedText(payload.data?.translatedText ?? '');
      setMatchedTerms(payload.data?.matchedTerms ?? []);
      setTranslationModeNote(
        payload.mode === 'demo-fallback'
          ? `Offline Glossary Mode · ${payload.data?.notes || payload.reason}`
          : `Gemini AI · ${payload.data?.notes || 'Glossary enforced'}`
      );
    } catch (err) {
      setTranslationError(
        err instanceof Error ? err.message : 'Unable to reach translation endpoint.'
      );
    } finally {
      setIsTranslating(false);
    }
  };

  const handleCopyTranslation = async () => {
    if (!translatedText) return;
    try {
      await navigator.clipboard.writeText(translatedText);
      setCopiedOutput(true);
      window.setTimeout(() => setCopiedOutput(false), 2000);
    } catch {
      setCopiedOutput(false);
    }
  };

  return (
    <aside
      aria-label={t('glossary.title')}
      className="bg-white dark:bg-[#161B22] border border-[#D8CFBE] dark:border-[#2B3340] rounded-2xl p-4 sm:p-6 shadow-sm space-y-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EFE9DC] dark:border-[#2B3340]">
        <div>
          <h3 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
            {t('glossary.title')}
          </h3>
          <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
            {t('glossary.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] flex items-center justify-center text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] dark:bg-[#1C222B] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('translate')}
          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'translate'
              ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
              : 'text-[#57534E] dark:text-[#B4BCC8]'
          }`}
        >
          <Languages className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('glossary.tabTranslate')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('glossary')}
          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'glossary'
              ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
              : 'text-[#57534E] dark:text-[#B4BCC8]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('glossary.tabGlossary', { count: glossary.length })}</span>
        </button>
      </div>

      {activeTab === 'translate' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setDirection((prev) => (prev === 'ne-to-en' ? 'en-to-ne' : 'ne-to-en'))
              }
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
            >
              <span>
                {direction === 'ne-to-en' ? t('glossary.neToEn') : t('glossary.enToNe')}
              </span>
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setSourceText(activeDraftText)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
            >
              {t('glossary.loadDraft')}
            </button>
          </div>

          <div>
            <label
              htmlFor="glossary-translate-source"
              className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
            >
              {t('glossary.sourceLabel')}
            </label>
            <textarea
              id="glossary-translate-source"
              rows={4}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder={t('glossary.sourcePh')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
            />
          </div>

          <button
            type="button"
            onClick={handleTranslate}
            disabled={isTranslating}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            {isTranslating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{t('glossary.translating')}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{t('glossary.translateBtn')}</span>
              </>
            )}
          </button>

          {translationError && (
            <p className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]" role="alert">
              {translationError}
            </p>
          )}

          {translatedText && (
            <div className="rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] p-4 space-y-3">
              {translationModeNote && (
                <p className="text-[11px] text-[#78716C] dark:text-[#8B949E] border-b border-[#E5DEC9] dark:border-[#2B3340] pb-2">
                  {translationModeNote}
                </p>
              )}

              <div className="text-sm text-[#1C1917] dark:text-[#F5F3EE] whitespace-pre-line leading-relaxed">
                {translatedText}
              </div>

              {matchedTerms.length > 0 && (
                <div className="pt-2 border-t border-[#E5DEC9] dark:border-[#2B3340] text-xs text-[#57534E] dark:text-[#B4BCC8]">
                  <span className="font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                    {t('glossary.appliedTerms')}{' '}
                  </span>
                  {matchedTerms.join(' · ')}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyTranslation}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedOutput ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#166534] dark:text-[#86EFAC]" aria-hidden="true" />
                      <span>{t('common.copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('glossary.copyBtn')}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onApplyTranslationToDraft(translatedText)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--brand-tint)',
                    color: 'var(--brand-accent-text)',
                  }}
                >
                  {t('glossary.applyToDraft')}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Glossary Search + Add Custom Term */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#78716C] dark:text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('glossary.searchPh')}
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-xs sm:text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#F2EDE4] dark:bg-[#1C222B] hover:bg-[#E7DEC9] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showAddForm ? t('common.cancel') : t('glossary.addTerm')}</span>
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddGlossaryEntry}
              className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newNepali}
                  onChange={(e) => setNewNepali(e.target.value)}
                  placeholder={t('glossary.nepaliTermPh')}
                  required
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681]"
                />
                <input
                  type="text"
                  value={newTranslit}
                  onChange={(e) => setNewTranslit(e.target.value)}
                  placeholder={t('glossary.translitPh')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681]"
                />
                <input
                  type="text"
                  value={newEnglish}
                  onChange={(e) => setNewEnglish(e.target.value)}
                  placeholder={t('glossary.englishMeaningPh')}
                  required
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681]"
                />
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as LegalGlossaryEntry['category'])
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                >
                  <option value="Property">{t('glossary.catProperty')}</option>
                  <option value="Court & Procedure">{t('glossary.catCourt')}</option>
                  <option value="Civic & Municipal">{t('glossary.catCivic')}</option>
                  <option value="Contracts">{t('glossary.catContracts')}</option>
                </select>
              </div>
              <button
                type="submit"
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }}
              >
                {t('glossary.saveTerm')}
              </button>
            </form>
          )}

          {/* Glossary List */}
          <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
            {filteredGlossary.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] p-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-[#78716C] dark:text-[#8B949E]">
                    {entry.category}
                    {entry.transliteration ? ` · ${entry.transliteration}` : ''}
                    {entry.isCustom ? ` · ${t('common.custom')}` : ''}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-0.5">
                    {entry.nepali} → {entry.english}
                  </div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] mt-1 leading-relaxed">
                    {entry.note}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onInsertTerm(`${entry.nepali} (${entry.english})`)}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-[11px] font-medium text-[#1C1917] dark:text-[#F5F3EE] shrink-0 cursor-pointer"
                >
                  {t('glossary.insert')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
