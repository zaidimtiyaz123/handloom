import React, { useState } from 'react';
import { Palette, RotateCcw, Download, Sliders, Layers, FileDown, BookmarkCheck, Check, Pipette, HelpCircle, Columns2, SplitSquareVertical, Sparkles } from 'lucide-react';
import { COLOR_PRESETS } from '../data/palette';
import { Language } from '../i18n/translations';
import { BorderConfig, BorderPattern, BorderSize, ComparisonInspectionMode, MetallicFinish } from '../types';
import { BORDER_PATTERN_META, BORDER_SIZE_META, DEFAULT_BORDER_CONFIG, METALLIC_FINISH_META } from '../services/colourEngine';

interface ColourStudioProps {
  activeColorHex: string;
  activeColorName: string;
  onColorSelect: (preset: { name: string; hex: string }) => void;
  onCustomColorChange: (hex: string) => void;
  tolerance: number;
  onToleranceChange: (val: number) => void;
  intensity: number;
  onIntensityChange: (val: number) => void;
  brightness: number;
  onBrightnessChange: (val: number) => void;
  preserveGold: boolean;
  onTogglePreserveGold: () => void;
  mode: 'single' | 'body-border-pallu';
  onModeChange: (mode: 'single' | 'body-border-pallu') => void;
  borderHex: string;
  onBorderHexChange: (hex: string) => void;
  palluHex: string;
  onPalluHexChange: (hex: string) => void;
  borderConfig?: BorderConfig;
  onBorderConfigChange?: (config: BorderConfig) => void;
  inspectionMode?: ComparisonInspectionMode;
  onInspectionModeChange?: (mode: ComparisonInspectionMode) => void;
  onResetOriginal: () => void;
  onToggleBeforeAfter?: () => void;
  onOpenMaskEditor: () => void;
  onDownloadPng: () => void;
  onDownloadJpeg: () => void;
  onSaveToGallery: () => void;
  onExportPdf: () => void;
  lastProcessingTimeMs: number | null;
  lang: Language;
}

const BORDER_CONTRAST_SWATCHES = [
  { name: 'Match Silk', hex: '' },
  { name: 'Maroon', hex: '#722F37' },
  { name: 'Royal Navy', hex: '#1B2A5C' },
  { name: 'Emerald', hex: '#0F4D2E' },
  { name: 'Plum', hex: '#5B2A86' },
  { name: 'Obsidian', hex: '#1C1C1C' },
];

const PatternThumbnailSvg: React.FC<{ pattern: BorderPattern; strokeColor: string }> = ({ pattern, strokeColor }) => {
  if (pattern === 'temple-teeth') {
    return (
      <svg viewBox="0 0 40 20" className="w-8 h-4">
        <path d="M2 18 L2 14 L5 14 L8 4 L11 14 L14 14 L14 18 L18 18 L18 14 L21 14 L24 4 L27 14 L30 14 L30 18 L34 18 L34 14 L38 4" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (pattern === 'chikki-paras') {
    return (
      <svg viewBox="0 0 40 20" className="w-8 h-4">
        <polygon points="10,3 17,10 10,17 3,10" fill="none" stroke={strokeColor} strokeWidth="1.8" />
        <polygon points="26,3 33,10 26,17 19,10" fill="none" stroke={strokeColor} strokeWidth="1.8" />
        <circle cx="10" cy="10" r="2" fill={strokeColor} />
        <circle cx="26" cy="10" r="2" fill={strokeColor} />
      </svg>
    );
  }
  if (pattern === 'peacock') {
    return (
      <svg viewBox="0 0 40 20" className="w-8 h-4">
        <circle cx="20" cy="10" r="8" fill="none" stroke={strokeColor} strokeWidth="1.5" strokeDasharray="2 1.5" />
        <path d="M15 13 Q20 14 23 11 Q25 8 22 6" fill="none" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M16 12 L11 6 M17 11 L15 4 M19 10 L19 3" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (pattern === 'lotus') {
    return (
      <svg viewBox="0 0 40 20" className="w-8 h-4">
        <path d="M20 3 Q24 9 20 15 Q16 9 20 3 Z" fill={strokeColor} />
        <path d="M20 15 Q12 12 10 6 Q15 8 20 15 Z" fill="none" stroke={strokeColor} strokeWidth="1.5" />
        <path d="M20 15 Q28 12 30 6 Q25 8 20 15 Z" fill="none" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="11" y1="17" x2="29" y2="17" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 20" className="w-8 h-4">
      <path d="M12 14 C8 9, 14 3, 21 6 C27 9, 25 16, 17 16 C14 16, 13 15, 12 14 Z" fill="none" stroke={strokeColor} strokeWidth="1.8" />
      <circle cx="18" cy="11" r="2" fill={strokeColor} />
      <path d="M27 10 Q32 6 35 11" fill="none" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
};

export const ColourStudio: React.FC<ColourStudioProps> = ({
  activeColorHex,
  activeColorName,
  onColorSelect,
  onCustomColorChange,
  tolerance,
  onToleranceChange,
  intensity,
  onIntensityChange,
  brightness,
  onBrightnessChange,
  preserveGold,
  onTogglePreserveGold,
  borderConfig = DEFAULT_BORDER_CONFIG,
  onBorderConfigChange,
  inspectionMode = 'off',
  onInspectionModeChange,
  onResetOriginal,
  onToggleBeforeAfter,
  onOpenMaskEditor,
  onDownloadPng,
  onDownloadJpeg,
  onSaveToGallery,
  onExportPdf,
  lastProcessingTimeMs,
}) => {
  const [customInputHex, setCustomInputHex] = useState(activeColorHex);
  const [customHue, setCustomHue] = useState(260); // default to purple
  const [shadeX, setShadeX] = useState(75); // Saturation %
  const [shadeY, setShadeY] = useState(40); // 0 (top = light) to 100 (bottom = dark)
  const [isDraggingShade, setIsDraggingShade] = useState(false);
  const shadingBoxRef = React.useRef<HTMLDivElement>(null);
  const [showAdvancedSliders, setShowAdvancedSliders] = useState(false);
  const [showMaskModal, setShowMaskModal] = useState(false);

  // Sync custom input when activeColorHex changes
  React.useEffect(() => {
    setCustomInputHex(activeColorHex);
  }, [activeColorHex]);

  // Convert HSL to Hex with custom Saturation and Lightness
  const hueToHex = (h: number, sVal = 70, lVal = 55): string => {
    const s = Math.max(0, Math.min(100, sVal)) / 100;
    const l = Math.max(0, Math.min(100, lVal)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h >= 0 && h < 60) { r = c; g = x; b = 0; }
    else if (h >= 60 && h < 120) { r = x; g = c; b = 0; }
    else if (h >= 120 && h < 180) { r = 0; g = c; b = x; }
    else if (h >= 180 && h < 240) { r = 0; g = x; b = c; }
    else if (h >= 240 && h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    const toHex = (n: number) => Math.max(0, Math.min(255, Math.round((n + m) * 255))).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  };

  const handleHueSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hue = Number(e.target.value);
    setCustomHue(hue);
    const sat = shadeX;
    const val = 1 - shadeY / 100;
    const lig = Math.round(val * (1 - sat / 200) * 100);
    const hex = hueToHex(hue, sat, Math.max(10, Math.min(90, lig)));
    setCustomInputHex(hex);
    onCustomColorChange(hex);
  };

  // Interactive 2D shading coordinate handler
  const updateShadeFromCoords = (clientX: number, clientY: number) => {
    if (!shadingBoxRef.current) return;
    const rect = shadingBoxRef.current.getBoundingClientRect();
    const xRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const yRatio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const sat = Math.round(xRatio * 100);
    const val = 1 - yRatio;
    const lig = Math.round(val * (1 - xRatio / 2) * 100);
    const clampedLig = Math.max(10, Math.min(90, lig));

    setShadeX(Math.round(xRatio * 100));
    setShadeY(Math.round(yRatio * 100));

    const hex = hueToHex(customHue, sat, clampedLig);
    setCustomInputHex(hex);
    onCustomColorChange(hex);
  };

  const handleQuickTone = (sat: number, lig: number) => {
    setShadeX(sat);
    setShadeY(Math.round((1 - lig / 100) * 100));
    const hex = hueToHex(customHue, sat, lig);
    setCustomInputHex(hex);
    onCustomColorChange(hex);
  };

  // Handle custom hex input
  const handleHexSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let clean = customInputHex.trim();
    if (!clean.startsWith('#')) clean = '#' + clean;
    if (/^#[0-9A-Fa-f]{6}$/.test(clean)) {
      onCustomColorChange(clean);
    }
  };

  // Browser EyeDropper API
  const handleEyeDropper = async () => {
    if ('EyeDropper' in window) {
      try {
        const eyeDropper = new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper();
        const result = await eyeDropper.open();
        if (result?.sRGBHex) {
          setCustomInputHex(result.sRGBHex);
          onCustomColorChange(result.sRGBHex);
        }
      } catch {
        // User cancelled
      }
    } else {
      // Graceful fallback: eye dropper not supported
    }
  };

  return (
    <div className="bg-[#FAF5EE] rounded-2xl p-5 border border-[#E4D3B0] shadow-sm flex flex-col space-y-4 select-none">
      
      {/* Title & Description matching Mockup */}
      <div>
        <h2 className="font-serif text-lg font-bold text-[#4A1020] flex items-center space-x-2">
          <Palette className="w-5 h-5 text-[#C9A24B]" />
          <span>Colour Studio</span>
        </h2>
        <p className="text-xs text-[#7A6656] mt-1 leading-relaxed">
          Change the fabric colour instantly. The design, gold work and motifs remain the same. No new generation is required.
        </p>
      </div>

      {/* 12 Color Swatches Grid — readable full names without truncation */}
      <div className="space-y-2">
        <div className="grid grid-cols-4 gap-2">
          {COLOR_PRESETS.map((preset) => {
            const isSelected = activeColorHex.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setCustomInputHex(preset.hex);
                  onColorSelect(preset);
                }}
                className="flex flex-col items-center group transition-transform duration-150 active:scale-95 cursor-pointer"
                title={`${preset.name} (${preset.hex})`}
              >
                <div
                  className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-all ${
                    isSelected
                      ? 'border-[#4A1020] ring-2 ring-[#C9A24B] scale-105 shadow-md'
                      : 'border-white/80 hover:scale-105 shadow-sm'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                >
                  {isSelected && (
                    <Check
                      className="w-4 h-4 stroke-[3]"
                      style={{ color: preset.textColor || '#FFFFFF' }}
                    />
                  )}
                </div>
                <span className="text-[10px] leading-tight text-center text-[#2B1A14] mt-1 font-medium break-words">
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Custom Colour indicator circle */}
        <div className="flex items-center space-x-2 pt-1">
          <div className="flex items-center space-x-2">
            <div 
              className="w-7 h-7 rounded-full p-0.5 border-2 border-[#E4D3B0] shadow-sm flex items-center justify-center cursor-pointer"
              style={{
                background: 'conic-gradient(from 180deg at 50% 50%, #FF0000 0deg, #FFFF00 60deg, #00FF00 120deg, #00FFFF 180deg, #0000FF 240deg, #FF00FF 300deg, #FF0000 360deg)'
              }}
            />
            <span className="text-[11px] text-[#4A1020] font-semibold">Custom Colour & Fabric Shading</span>
          </div>
        </div>
      </div>

      {/* Custom Colour & Shading Studio matching Mockups */}
      <div className="bg-[#F5EBDD] p-3.5 rounded-2xl border border-[#E4D3B0] space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-[#4A1020] flex items-center space-x-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>Interactive Colour & Shading Picker</span>
          </label>
          <span className="text-[10px] text-[#7A6656] font-medium">Live cloth update</span>
        </div>

        {/* 2D Shading Canvas Area & Rainbow Hue Bar */}
        <div className="flex space-x-2.5 items-stretch h-32">
          {/* 2D Shading Area (Saturation on X, Darkness on Y) */}
          <div 
            ref={shadingBoxRef}
            className="flex-1 relative rounded-xl overflow-hidden cursor-crosshair border border-[#C9A24B]/50 shadow-inner select-none touch-none"
            style={{
              backgroundColor: `hsl(${customHue}, 100%, 50%)`,
              backgroundImage: 'linear-gradient(to right, #fff, transparent), linear-gradient(to top, #000, transparent)'
            }}
            onMouseDown={(e) => {
              setIsDraggingShade(true);
              updateShadeFromCoords(e.clientX, e.clientY);
            }}
            onMouseMove={(e) => {
              if (isDraggingShade) {
                updateShadeFromCoords(e.clientX, e.clientY);
              }
            }}
            onMouseUp={() => setIsDraggingShade(false)}
            onMouseLeave={() => setIsDraggingShade(false)}
            onTouchStart={(e) => {
              setIsDraggingShade(true);
              if (e.touches[0]) updateShadeFromCoords(e.touches[0].clientX, e.touches[0].clientY);
            }}
            onTouchMove={(e) => {
              if (isDraggingShade && e.touches[0]) {
                updateShadeFromCoords(e.touches[0].clientX, e.touches[0].clientY);
              }
            }}
            onTouchEnd={() => setIsDraggingShade(false)}
            onClick={(e) => updateShadeFromCoords(e.clientX, e.clientY)}
          >
            {/* Visual Crosshair / Indicator Ring */}
            <div 
              className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.8)] pointer-events-none transition-transform active:scale-125"
              style={{
                left: `${shadeX}%`,
                top: `${shadeY}%`,
                backgroundColor: customInputHex
              }}
            />

            <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-mono pointer-events-none">
              Saturation & Darkness
            </div>
          </div>

          {/* Vertical Rainbow Hue Slider matching Mockup */}
          <div className="w-8 relative flex items-center justify-center rounded-xl overflow-hidden border border-[#C9A24B]/50 shadow-inner">
            <input
              type="range"
              min="0"
              max="360"
              value={customHue}
              onChange={handleHueSliderChange}
              aria-orientation="vertical"
              className="w-8 h-32 appearance-none cursor-pointer rotate-180"
              style={{
                writingMode: 'vertical-lr',
                direction: 'rtl',
                background: 'linear-gradient(to bottom, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)'
              }}
            />
          </div>
        </div>

        {/* Quick Tone Presets for Instant Shade Adjustment */}
        <div className="grid grid-cols-4 gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => handleQuickTone(85, 26)}
            className="px-2 py-1 rounded-lg bg-white border border-[#E4D3B0] hover:border-[#C9A24B] text-[10px] font-bold text-[#4A1020] text-center transition-colors shadow-2xs"
            title="Deep Rich Silk Tone"
          >
            Deep Tone
          </button>
          <button
            type="button"
            onClick={() => handleQuickTone(90, 48)}
            className="px-2 py-1 rounded-lg bg-white border border-[#E4D3B0] hover:border-[#C9A24B] text-[10px] font-bold text-[#4A1020] text-center transition-colors shadow-2xs"
            title="Vibrant Royal Jewel Shade"
          >
            Royal Jewel
          </button>
          <button
            type="button"
            onClick={() => handleQuickTone(65, 62)}
            className="px-2 py-1 rounded-lg bg-white border border-[#E4D3B0] hover:border-[#C9A24B] text-[10px] font-bold text-[#4A1020] text-center transition-colors shadow-2xs"
            title="Lustrous Silk Sheen"
          >
            Lustrous
          </button>
          <button
            type="button"
            onClick={() => handleQuickTone(45, 82)}
            className="px-2 py-1 rounded-lg bg-white border border-[#E4D3B0] hover:border-[#C9A24B] text-[10px] font-bold text-[#4A1020] text-center transition-colors shadow-2xs"
            title="Soft Pastel Tint"
          >
            Pastel Tint
          </button>
        </div>

        {/* Custom Hex Code & Apply Button */}
        <form onSubmit={handleHexSubmit} className="flex items-center space-x-2">
          {/* Swatch Preview with Native Picker as backup */}
          <div
            className="relative w-9 h-8 rounded-lg border border-[#C9A24B] overflow-hidden flex-shrink-0 shadow-sm"
            style={{ backgroundColor: activeColorHex }}
          >
            <input
              type="color"
              value={/^#[0-9A-Fa-f]{6}$/.test(activeColorHex) ? activeColorHex : '#722F37'}
              onChange={(e) => {
                const hex = e.target.value.toUpperCase();
                setCustomInputHex(hex);
                onCustomColorChange(hex);
              }}
              className="absolute -top-3 -left-3 w-16 h-16 cursor-pointer opacity-0"
              title="Click for system color picker"
            />
          </div>

          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={customInputHex}
              onChange={(e) => setCustomInputHex(e.target.value)}
              placeholder="#1F4FBF"
              maxLength={7}
              className="w-full bg-white border border-[#E4D3B0] rounded-xl px-2.5 py-1.5 text-xs text-[#2B1A14] font-mono font-bold tracking-wide focus:outline-none focus:ring-1 focus:ring-[#C9A24B]"
            />
          </div>

          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold hover:bg-[#5A1428] transition-colors shadow-xs active:scale-95 cursor-pointer"
          >
            Apply
          </button>

          {'EyeDropper' in window && (
            <button
              type="button"
              onClick={handleEyeDropper}
              className="p-1.5 rounded-xl bg-white border border-[#E4D3B0] text-[#4A1020] hover:bg-[#FAF5EE] transition-colors cursor-pointer"
              title="Pick color from screen"
            >
              <Pipette className="w-3.5 h-3.5 text-[#C9A24B]" />
            </button>
          )}
        </form>

        {/* Live Shading Sliders (Brightness & Vividness) */}
        <div className="space-y-2 pt-1 border-t border-[#E4D3B0]/60">
          <div>
            <div className="flex justify-between text-[11px] text-[#7A6656] font-medium mb-1">
              <span>Fabric Brightness: {brightness > 0 ? `+${brightness}` : brightness}</span>
              <span className="text-[10px] text-[#C9A24B]">{brightness > 10 ? 'Bright Silk' : brightness < -10 ? 'Deep Fold Shadow' : 'Balanced'}</span>
            </div>
            <input
              type="range"
              min="-35"
              max="35"
              value={brightness}
              onChange={(e) => onBrightnessChange(Number(e.target.value))}
              className="w-full h-1.5 bg-[#E4D3B0] rounded-lg appearance-none cursor-pointer accent-[#4A1020]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#7A6656] font-medium mb-1">
              <span>Shading Intensity (Vividness): {intensity}%</span>
              <span className="text-[10px] text-[#C9A24B]">{intensity > 110 ? 'Vibrant Silk' : intensity < 70 ? 'Muted Brocade' : 'Authentic'}</span>
            </div>
            <input
              type="range"
              min="30"
              max="140"
              value={intensity}
              onChange={(e) => onIntensityChange(Number(e.target.value))}
              className="w-full h-1.5 bg-[#E4D3B0] rounded-lg appearance-none cursor-pointer accent-[#4A1020]"
            />
          </div>
        </div>

      </div>

      {/* Border Size, Traditional Pattern & Metallic Zari Craft */}
      <div className="bg-[#F5EBDD] dark:bg-[#241618] p-3.5 rounded-2xl border border-[#E4D3B0] dark:border-[#C9A24B]/30 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-[#4A1020] dark:text-[#E3C77E] flex items-center space-x-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>Border Size &amp; Zari Patterns</span>
          </div>
          {borderConfig.size !== 'original' && (
            <button
              type="button"
              onClick={() =>
                onBorderConfigChange?.({
                  ...borderConfig,
                  size: 'original',
                  contrastClothHex: undefined,
                })
              }
              className="text-[11px] font-semibold text-[#7A6656] hover:text-[#4A1020] underline whitespace-nowrap"
            >
              Revert Border
            </button>
          )}
        </div>

        {/* 1. Border Width Scale: Original · Small (2") · Medium (4") · Large (8"+) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#7A6656] dark:text-[#C9B69E]">
            <span className="font-medium">Border Width</span>
            <span className="tabular-nums font-semibold text-[#4A1020] dark:text-[#E3C77E]">
              {BORDER_SIZE_META[borderConfig.size].label} · {BORDER_SIZE_META[borderConfig.size].inches}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(['original', 'small', 'medium', 'large'] as BorderSize[]).map((sz) => {
              const active = borderConfig.size === sz;
              const meta = BORDER_SIZE_META[sz];
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onBorderConfigChange?.({ ...borderConfig, size: sz })}
                  className={`py-1.5 px-1.5 rounded-xl border text-center transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#4A1020] text-[#E3C77E] border-[#4A1020] shadow-xs font-bold'
                      : 'bg-white dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:border-[#C9A24B]'
                  }`}
                  title={meta.description}
                >
                  <div className="text-[11px] leading-tight">{meta.label}</div>
                  <div className={`text-[9px] tabular-nums ${active ? 'text-[#E3C77E]/85' : 'text-[#7A6656] dark:text-[#C9B69E]'}`}>
                    {meta.inches}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Traditional Weave Pattern Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#7A6656] dark:text-[#C9B69E]">
            <span className="font-medium">Border Weave Pattern</span>
            <span className="font-semibold text-[#4A1020] dark:text-[#E3C77E]">
              {BORDER_PATTERN_META[borderConfig.pattern].name}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {(Object.keys(BORDER_PATTERN_META) as BorderPattern[]).map((patKey) => {
              const pat = BORDER_PATTERN_META[patKey];
              const active = borderConfig.pattern === patKey && borderConfig.size !== 'original';
              const finishHex = METALLIC_FINISH_META[borderConfig.metallicFinish].hex;
              return (
                <button
                  key={patKey}
                  type="button"
                  onClick={() =>
                    onBorderConfigChange?.({
                      ...borderConfig,
                      pattern: patKey,
                      size: borderConfig.size === 'original' ? 'medium' : borderConfig.size,
                    })
                  }
                  className={`p-1.5 rounded-xl border flex flex-col items-center justify-center space-y-1 transition-all ${
                    active
                      ? 'bg-[#4A1020] text-[#E3C77E] border-[#4A1020] shadow-xs'
                      : 'bg-white dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:border-[#C9A24B]'
                  }`}
                  title={`${pat.name} — ${pat.subtitle}`}
                >
                  <PatternThumbnailSvg pattern={patKey} strokeColor={finishHex} />
                  <span className="text-[9px] font-semibold leading-tight truncate max-w-full">
                    {pat.name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Metallic Zari Finish & Optional Contrast Border Cloth */}
        <div className="grid grid-cols-1 gap-2 pt-0.5">
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#7A6656] dark:text-[#C9B69E] block">
              Metallic Zari Finish
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(METALLIC_FINISH_META) as MetallicFinish[]).map((finKey) => {
                const fin = METALLIC_FINISH_META[finKey];
                const active = borderConfig.metallicFinish === finKey;
                return (
                  <button
                    key={finKey}
                    type="button"
                    onClick={() =>
                      onBorderConfigChange?.({
                        ...borderConfig,
                        metallicFinish: finKey,
                        size: borderConfig.size === 'original' ? 'medium' : borderConfig.size,
                      })
                    }
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#4A1020] text-[#E3C77E] border-[#4A1020]'
                        : 'bg-white dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:border-[#C9A24B]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 flex-shrink-0"
                      style={{ backgroundColor: fin.hex }}
                    />
                    <span>{fin.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#7A6656] dark:text-[#C9B69E] block">
              Contrast Border Cloth
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {BORDER_CONTRAST_SWATCHES.map((sw) => {
                const selected = (borderConfig.contrastClothHex || '') === sw.hex;
                return (
                  <button
                    key={sw.name}
                    type="button"
                    onClick={() =>
                      onBorderConfigChange?.({
                        ...borderConfig,
                        contrastClothHex: sw.hex || undefined,
                        size: borderConfig.size === 'original' ? 'medium' : borderConfig.size,
                      })
                    }
                    className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center space-x-1 transition-all whitespace-nowrap shrink-0 ${
                      selected
                        ? 'border-[#4A1020] bg-[#4A1020] text-[#E3C77E]'
                        : 'border-[#E4D3B0] bg-white dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] hover:border-[#C9A24B]'
                    }`}
                    title={sw.name}
                  >
                    {sw.hex ? (
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/40 flex-shrink-0"
                        style={{ backgroundColor: sw.hex }}
                      />
                    ) : null}
                    <span>{sw.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons: Reset Original, Split Slider & Side-by-Side Comparison */}
      <div className="space-y-2 pt-1">
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={onResetOriginal}
            className="py-2 px-2 rounded-xl border border-[#E4D3B0] bg-[#FAF5EE] text-[#4A1020] text-xs font-semibold hover:bg-white flex items-center justify-center space-x-1 transition-colors shadow-sm whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onInspectionModeChange) {
                onInspectionModeChange(inspectionMode === 'split-slider' ? 'off' : 'split-slider');
              } else {
                onToggleBeforeAfter?.();
              }
            }}
            className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1 transition-colors shadow-sm whitespace-nowrap shrink-0 ${
              inspectionMode === 'split-slider'
                ? 'bg-[#C9A24B] text-[#380C16]'
                : 'bg-[#4A1020] text-[#E3C77E] hover:bg-[#551325]'
            }`}
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onInspectionModeChange) {
                onInspectionModeChange(inspectionMode === 'side-by-side' ? 'off' : 'side-by-side');
              } else {
                onToggleBeforeAfter?.();
              }
            }}
            className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1 transition-colors shadow-sm whitespace-nowrap shrink-0 ${
              inspectionMode === 'side-by-side'
                ? 'bg-[#C9A24B] text-[#380C16]'
                : 'bg-[#4A1020] text-[#E3C77E] hover:bg-[#551325]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Side-by-Side</span>
          </button>
        </div>
        {lastProcessingTimeMs !== null && (
          <div className="text-[11px] text-[#7A6656] text-right tabular-nums">
            Rendered in {lastProcessingTimeMs} ms
          </div>
        )}
      </div>

      {/* Download Section matching Mockup */}
      <div className="space-y-1.5 pt-1">
        <label className="text-[11px] font-bold text-[#4A1020] flex items-center space-x-1">
          <Download className="w-3.5 h-3.5 text-[#C9A24B]" />
          <span>Download</span>
        </label>
        
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onDownloadPng}
            className="py-2.5 px-3 rounded-xl bg-[#4A1020] text-[#FAF5EE] text-xs font-semibold hover:bg-[#551325] flex items-center justify-center space-x-1.5 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-[#E3C77E]" />
            <span>Download PNG</span>
          </button>

          <button
            onClick={onDownloadJpeg}
            className="py-2.5 px-3 rounded-xl bg-[#4A1020] text-[#FAF5EE] text-xs font-semibold hover:bg-[#551325] flex items-center justify-center space-x-1.5 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-[#E3C77E]" />
            <span>Download JPEG</span>
          </button>
        </div>
      </div>

      {/* Mask Tools (if needed) matching Mockup */}
      <div className="space-y-1.5 pt-1">
        <label className="text-[11px] font-bold text-[#4A1020] flex items-center space-x-1">
          <Layers className="w-3.5 h-3.5 text-[#C9A24B]" />
          <span>Mask Tools (if needed)</span>
        </label>
        
        <div className="grid grid-cols-2 gap-2 items-center">
          <button
            onClick={onOpenMaskEditor}
            className="py-2 px-3 rounded-xl border border-[#4A1020] bg-white text-[#4A1020] text-xs font-semibold hover:bg-[#FAF5EE] flex items-center justify-center space-x-1.5 transition-colors shadow-sm"
          >
            <span>Edit Mask</span>
          </button>

          <button
            onClick={() => setShowMaskModal(true)}
            className="text-[11px] text-blue-700 hover:text-blue-900 font-medium flex items-center space-x-1 cursor-pointer truncate"
          >
            <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">Why might a mask be needed?</span>
          </button>
        </div>
      </div>

      {/* Amber Warning Card matching Mockup */}
      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start space-x-2 leading-relaxed">
        <span className="text-amber-700 font-bold mt-0.5">⚠️</span>
        <div>
          <strong>Note:</strong> Colour segmentation may struggle where maroon fabric and gold embroidery overlap. Use the mask editor if you need to refine the selection.
        </div>
      </div>

      {/* Green Disclaimer matching Mockup */}
      <div className="p-3 rounded-xl bg-[#E7F3EA] border border-[#2F7D4F]/30 text-[#2F7D4F] text-[11px] flex items-center space-x-2 font-medium">
        <div className="w-4 h-4 rounded-full bg-[#2F7D4F] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">
          ✓
        </div>
        <div>
          Colour variations use the existing image and do not regenerate it.
        </div>
      </div>

      {/* Quick Harmonies & Advanced Fine-Tuning Drawer */}
      <div className="pt-2 border-t border-[#E4D3B0] flex items-center justify-between text-xs">
        <button
          onClick={() => setShowAdvancedSliders(!showAdvancedSliders)}
          className="text-[#7A6656] hover:text-[#4A1020] font-semibold flex items-center space-x-1"
        >
          <Sliders className="w-3.5 h-3.5 text-[#C9A24B]" />
          <span>Fine-Tune Tolerances</span>
        </button>

        <div className="flex items-center space-x-2">
          <button
            onClick={onSaveToGallery}
            className="text-[11px] font-semibold text-[#4A1020] hover:underline flex items-center space-x-1"
          >
            <BookmarkCheck className="w-3 h-3 text-[#C9A24B]" />
            <span>Save to Gallery</span>
          </button>
          <span>&bull;</span>
          <button
            onClick={onExportPdf}
            className="text-[11px] font-semibold text-[#4A1020] hover:underline flex items-center space-x-1"
          >
            <FileDown className="w-3 h-3 text-[#C9A24B]" />
            <span>PDF Sheet</span>
          </button>
        </div>
      </div>

      {showAdvancedSliders && (
        <div className="space-y-2.5 bg-[#F5EBDD] p-3 rounded-xl border border-[#E4D3B0] text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#7A6656]">Preserve Gold Zari:</span>
            <button
              onClick={onTogglePreserveGold}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                preserveGold ? 'bg-[#4A1020] text-[#E3C77E]' : 'bg-white text-[#7A6656]'
              }`}
            >
              {preserveGold ? 'Active (Protected)' : 'Off (Recolour All)'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#7A6656] mb-1">
              <span>Fabric Tolerance: {tolerance}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="90"
              value={tolerance}
              onChange={(e) => onToleranceChange(Number(e.target.value))}
              className="w-full accent-[#C9A24B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#7A6656] mb-1">
              <span>Brightness Offset: {brightness > 0 ? `+${brightness}` : brightness}</span>
            </div>
            <input
              type="range"
              min="-30"
              max="30"
              value={brightness}
              onChange={(e) => onBrightnessChange(Number(e.target.value))}
              className="w-full accent-[#C9A24B]"
            />
          </div>
        </div>
      )}

      {/* Why Might a Mask Be Needed Modal */}
      {showMaskModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#FAF5EE] rounded-2xl max-w-md w-full p-6 border border-[#C9A24B] shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4D3B0] pb-2">
              <h3 className="font-serif font-bold text-[#4A1020] text-base">
                Why Might a Mask Be Needed?
              </h3>
              <button
                onClick={() => setShowMaskModal(false)}
                className="text-[#7A6656] hover:text-[#4A1020] text-lg font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-[#7A6656] leading-relaxed">
              In traditional Indian handloom textiles like Kanjeevaram and Banarasi sarees, heavy metallic zari threads (kamala lotus, peacock, temple borders) are densely intertwined with the warp silk yarns.
            </p>
            <p className="text-xs text-[#7A6656] leading-relaxed">
              When fabric and gold embroidery have similar luminance values or warm undertones, automatic color segmentation may accidentally tint fine zari lines. The <strong>Mask Editor</strong> allows you to manually paint or erase protected zones with complete pixel control.
            </p>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowMaskModal(false)}
                className="px-4 py-2 bg-[#4A1020] text-[#E3C77E] text-xs font-bold rounded-xl"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
