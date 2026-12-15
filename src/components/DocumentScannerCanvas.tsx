import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crop,
  Image as ImageIcon,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';

interface DocumentScannerCanvasProps {
  sourceImageUrl: string | null;
  onLoadImageUrl: (dataUrl: string) => void;
  onTriggerCamera: () => void;
  onTriggerGallery: () => void;
  onApplyScan: (processedDataUrl: string) => void;
}

interface ScannerState {
  rotation: 0 | 90 | 180 | 270;
  brightness: number;
  contrast: number;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
}

const DEFAULT_SCANNER_STATE: ScannerState = {
  rotation: 0,
  brightness: 100,
  contrast: 105,
  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,
};

function createSampleCitizenshipDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Ivory paper card backdrop
  ctx.fillStyle = '#F7F2E6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle card border
  ctx.strokeStyle = '#9E8E74';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Header band
  ctx.fillStyle = '#8B1E24';
  ctx.fillRect(24, 24, canvas.width - 48, 86);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEPAL CITIZENSHIP CERTIFICATE (SPECIMEN)', canvas.width / 2, 66);
  ctx.font = '18px sans-serif';
  ctx.fillText('नेपाल सरकार · नागरिकता प्रमाणपत्र नमुना', canvas.width / 2, 96);

  // Photo box placeholder
  ctx.fillStyle = '#E5DEC9';
  ctx.fillRect(58, 146, 170, 210);
  ctx.strokeStyle = '#A89B86';
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 146, 170, 210);
  ctx.fillStyle = '#57534E';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('APPLICANT', 143, 246);
  ctx.fillText('PHOTO', 143, 268);

  // Specimen fields
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1C1917';
  const rows = [
    ['Citizenship No.:', '27-01-75-09314 (Kathmandu)'],
    ['Full Name:', 'Suman Raj Adhikari'],
    ['Father / Grandfather:', 'Krishna Prasad Adhikari / Hari Adhikari'],
    ['Permanent Address:', 'Kathmandu Metro-28, Bagbazar, Bagmati'],
    ['Date of Issue:', '2075-04-18 B.S. (2018-08-03)'],
  ];

  rows.forEach(([label, value], index) => {
    const y = 178 + index * 58;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = '#57534E';
    ctx.fillText(label, 262, y);
    ctx.font = 'bold 22px monospace';
    ctx.fillStyle = '#1C1917';
    ctx.fillText(value, 262, y + 27);
  });

  // Stamp seal
  ctx.strokeStyle = 'rgba(139, 30, 36, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(820, 470, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(139, 30, 36, 0.72)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPECIMEN', 820, 466);
  ctx.fillText('FOR DEMO', 820, 484);

  return canvas.toDataURL('image/png');
}

export const DocumentScannerCanvas: React.FC<DocumentScannerCanvasProps> = ({
  sourceImageUrl,
  onLoadImageUrl,
  onTriggerCamera,
  onTriggerGallery,
  onApplyScan,
}) => {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [scanner, setScanner] = useState<ScannerState>(DEFAULT_SCANNER_STATE);
  const [showCropControls, setShowCropControls] = useState(true);

  useEffect(() => {
    if (!sourceImageUrl) {
      setLoadedImage(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      setLoadedImage(img);
      setScanner(DEFAULT_SCANNER_STATE);
    };
    img.src = sourceImageUrl;
  }, [sourceImageUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isQuarterTurn = scanner.rotation === 90 || scanner.rotation === 270;
    const rotatedW = isQuarterTurn ? loadedImage.height : loadedImage.width;
    const rotatedH = isQuarterTurn ? loadedImage.width : loadedImage.height;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = rotatedW;
    tempCanvas.height = rotatedH;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return;

    tempCtx.filter = `brightness(${scanner.brightness}%) contrast(${scanner.contrast}%)`;
    tempCtx.translate(rotatedW / 2, rotatedH / 2);
    tempCtx.rotate((scanner.rotation * Math.PI) / 180);
    tempCtx.drawImage(
      loadedImage,
      -loadedImage.width / 2,
      -loadedImage.height / 2
    );

    const leftPx = Math.round((scanner.cropLeft / 100) * rotatedW);
    const rightPx = Math.round((scanner.cropRight / 100) * rotatedW);
    const topPx = Math.round((scanner.cropTop / 100) * rotatedH);
    const bottomPx = Math.round((scanner.cropBottom / 100) * rotatedH);

    const cropW = Math.max(40, rotatedW - leftPx - rightPx);
    const cropH = Math.max(40, rotatedH - topPx - bottomPx);

    canvas.width = cropW;
    canvas.height = cropH;
    ctx.clearRect(0, 0, cropW, cropH);
    ctx.drawImage(tempCanvas, leftPx, topPx, cropW, cropH, 0, 0, cropW, cropH);
  }, [loadedImage, scanner]);

  const handleRotate = (delta: 90 | -90) => {
    setScanner((prev) => {
      const next = (((prev.rotation + delta) % 360) + 360) % 360;
      return {
        ...prev,
        rotation: next as 0 | 90 | 180 | 270,
      };
    });
  };

  const handleApplyEnhancePreset = () => {
    setScanner((prev) => ({
      ...prev,
      brightness: 108,
      contrast: 138,
    }));
  };

  const handleCommitScan = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const processedUrl = canvas.toDataURL('image/jpeg', 0.92);
    onApplyScan(processedUrl);
  };

  const handleLoadSpecimen = () => {
    const sampleUrl = createSampleCitizenshipDataUrl();
    if (sampleUrl) {
      onLoadImageUrl(sampleUrl);
    }
  };

  if (!sourceImageUrl) {
    return (
      <div className="rounded-2xl border border-dashed border-[#CFC4AE] dark:border-[#343E4F] bg-[#FBF9F5] dark:bg-[#1C222B] p-6 sm:p-8 text-center">
        <p className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
          {t('scanner.emptyTitle')}
        </p>
        <p className="mt-1.5 text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] max-w-md mx-auto">
          {t('scanner.emptyDesc')}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onTriggerCamera}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('scanner.takePhoto')}</span>
          </button>
          <button
            type="button"
            onClick={onTriggerGallery}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#232A36] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
          >
            <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('scanner.pickGallery')}</span>
          </button>
          <button
            type="button"
            onClick={handleLoadSpecimen}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#F2EDE4] dark:bg-[#232A36] hover:bg-[#E8DFCE] dark:hover:bg-[#2C3544] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('scanner.loadSample')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Canvas Output */}
      <div className="rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#1C1917] dark:bg-[#0B0E12] p-3 sm:p-4 flex items-center justify-center min-h-[220px] max-h-[360px] overflow-hidden">
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[320px] w-auto h-auto rounded-lg object-contain shadow-sm"
        />
      </div>

      {/* Primary Scanner Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleRotate(-90)}
            className="min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('scanner.rotateLeft')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleRotate(90)}
            className="min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('scanner.rotateRight')}</span>
          </button>
          <button
            type="button"
            onClick={handleApplyEnhancePreset}
            className="min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('scanner.autoContrast')}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCropControls((prev) => !prev)}
            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              showCropControls
                ? 'border-[#1C1917] dark:border-[#F5F3EE] bg-[#F2EDE4] dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE]'
                : 'border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-[#57534E] dark:text-[#B4BCC8]'
            }`}
          >
            <Crop className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showCropControls ? t('scanner.hideCrop') : t('scanner.showCrop')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setScanner(DEFAULT_SCANNER_STATE)}
          className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE] cursor-pointer"
        >
          {t('scanner.reset')}
        </button>
      </div>

      {/* Brightness, Contrast & Edge Crop Sliders */}
      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#78716C] dark:text-[#8B949E]" aria-hidden="true" />
                {t('scanner.brightness')}
              </span>
              <span className="font-mono tabular-nums text-[#57534E] dark:text-[#B4BCC8]">{scanner.brightness}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={160}
              value={scanner.brightness}
              onChange={(e) =>
                setScanner((prev) => ({ ...prev, brightness: Number(e.target.value) }))
              }
              className="w-full accent-current"
              style={{ color: 'var(--brand-accent-text)' }}
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-[#1C1917] dark:text-[#F5F3EE]">
                {t('scanner.contrast')}
              </span>
              <span className="font-mono tabular-nums text-[#57534E] dark:text-[#B4BCC8]">{scanner.contrast}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={200}
              value={scanner.contrast}
              onChange={(e) =>
                setScanner((prev) => ({ ...prev, contrast: Number(e.target.value) }))
              }
              className="w-full accent-current"
              style={{ color: 'var(--brand-accent-text)' }}
            />
          </div>
        </div>

        {showCropControls && (
          <div className="pt-3 border-t border-[#E5DEC9] dark:border-[#2B3340] grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(
              [
                ['cropTop', t('scanner.cropTop')],
                ['cropBottom', t('scanner.cropBottom')],
                ['cropLeft', t('scanner.cropLeft')],
                ['cropRight', t('scanner.cropRight')],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[#57534E] dark:text-[#B4BCC8]">{label}</span>
                  <span className="font-mono tabular-nums text-[#1C1917] dark:text-[#F5F3EE]">
                    {scanner[key]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={scanner[key]}
                  onChange={(e) =>
                    setScanner((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full accent-current"
                  style={{ color: 'var(--brand-accent-text)' }}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Commit Scan Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTriggerCamera}
            className="min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
          >
            {t('scanner.retake')}
          </button>
          <button
            type="button"
            onClick={onTriggerGallery}
            className="min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
          >
            {t('scanner.replace')}
          </button>
        </div>

        <button
          type="button"
          onClick={handleCommitScan}
          className="min-h-[46px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-on-primary)',
          }}
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('scanner.applyScan')}</span>
        </button>
      </div>
    </div>
  );
};
