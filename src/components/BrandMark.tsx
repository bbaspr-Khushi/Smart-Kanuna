import React from 'react';
import { BrandLogoVariant } from '../config/whiteLabelConfig';

interface BrandMarkProps {
  variant: BrandLogoVariant;
  monogram: string;
  customLogoText?: string;
  imageUrl?: string;
  firmName: string;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  variant,
  monogram,
  customLogoText,
  imageUrl,
  firmName,
  className = 'w-9 h-9',
}) => {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={`${firmName} logo`}
        referrerPolicy="no-referrer"
        className={`${className} object-contain rounded-lg`}
      />
    );
  }

  if (customLogoText && customLogoText.trim().length > 0) {
    return (
      <div
        className={`${className} relative flex items-center justify-center rounded-lg border shrink-0 px-1.5 font-editorial font-bold text-xs tracking-wider uppercase`}
        style={{
          backgroundColor: 'var(--brand-tint)',
          borderColor: 'var(--brand-secondary-text)',
          color: 'var(--brand-accent-text)',
        }}
        aria-label={`${firmName} monogram`}
      >
        <span className="truncate">{customLogoText.slice(0, 5)}</span>
      </div>
    );
  }

  return (
    <div
      className={`${className} relative flex items-center justify-center rounded-lg border shrink-0`}
      style={{
        backgroundColor: 'var(--brand-tint)',
        borderColor: 'var(--brand-secondary-text)',
        color: 'var(--brand-accent-text)',
      }}
      aria-hidden="true"
    >
      {variant === 'scale' && (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M12 3v18M6 21h12M4 7h16" strokeLinecap="round" />
          <path d="M6 7l-3 6a3 3 0 0 0 6 0L6 7ZM18 7l-3 6a3 3 0 0 0 6 0l-3-6Z" strokeLinejoin="round" />
        </svg>
      )}
      {variant === 'pillars' && (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M3 7l9-4 9 4M4 10h16M4 20h16M7 10v10M12 10v10M17 10v10" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {variant === 'shield' && (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3Z" strokeLinejoin="round" />
          <path d="M9.5 12l1.8 1.8 3.5-3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <span className="sr-only">{monogram}</span>
    </div>
  );
};
