import React, { useState, useEffect } from 'react';
import { Columns, ArrowLeft, Info } from 'lucide-react';
import { SareeDesign } from '../types';
import { SareeImage } from './SareeImage';

interface CompareViewProps {
  designs: SareeDesign[];
  onNavigate: (tab: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({ designs, onNavigate }) => {
  const [leftId, setLeftId] = useState<string>(designs[0]?.id || '');
  const [rightId, setRightId] = useState<string>(designs[1]?.id || designs[0]?.id || '');
  const [sliderPos, setSliderPos] = useState(50);
  const [mode, setMode] = useState<'side-by-side' | 'split-slider'>('side-by-side');

  useEffect(() => {
    if (!designs.some((d) => d.id === leftId) && designs[0]) setLeftId(designs[0].id);
    if (!designs.some((d) => d.id === rightId)) {
      setRightId((designs[1] || designs[0])?.id || '');
    }
  }, [designs, leftId, rightId]);

  const left = designs.find((d) => d.id === leftId) || designs[0];
  const right = designs.find((d) => d.id === rightId) || designs[1] || designs[0];

  if (!left) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
        <Columns className="w-10 h-10 text-[#C99B3B] mx-auto" />
        <h1 className="font-serif text-2xl font-bold text-[#4A1020]">Side-by-Side Saree Compare</h1>
        <p className="text-sm text-[#7A6656]">Save or select designs in the studio or gallery to compare them side by side.</p>
        <button
          onClick={() => onNavigate('home')}
          className="px-4 py-2 rounded-xl bg-[#4A1020] text-[#F5EBDD] text-sm font-semibold cursor-pointer"
        >
          Go to Studio
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4A1020] hover:text-[#7A1E36] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Studio
          </button>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#4A1020] flex items-center gap-2">
              <Columns className="w-6 h-6 text-[#C99B3B]" />
              Side-by-Side Saree Compare
            </h1>
            <p className="text-xs text-[#7A6656]">
              Inspect two saved designs side by side or with an interactive split slider.
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-[#E4D3B0] bg-white p-1">
          <button
            onClick={() => setMode('side-by-side')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'side-by-side' ? 'bg-[#4A1020] text-[#F5EBDD]' : 'text-[#5B4535]'
            }`}
          >
            Side-by-Side
          </button>
          <button
            onClick={() => setMode('split-slider')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'split-slider' ? 'bg-[#4A1020] text-[#F5EBDD]' : 'text-[#5B4535]'
            }`}
          >
            Split Slider
          </button>
        </div>
      </div>

      {designs.length < 2 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0 text-amber-700" />
          <span>Save another colourway or design to compare two distinct sarees.</span>
        </div>
      )}

      {/* Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-4 rounded-2xl border border-[#E4D3B0]">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#7A6656] mb-1">
            Left Design
          </label>
          <select
            value={leftId}
            onChange={(e) => setLeftId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-[#FAF5EE] text-sm text-[#2B1A14]"
          >
            {designs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.currentColor.name})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#7A6656] mb-1">
            Right Design
          </label>
          <select
            value={rightId}
            onChange={(e) => setRightId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-[#FAF5EE] text-sm text-[#2B1A14]"
          >
            {designs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.currentColor.name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Comparison Stage */}
      {mode === 'side-by-side' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[left, right].map((item, idx) => (
            <div key={`${item.id}-${idx}`} className="bg-white rounded-2xl border border-[#E4D3B0] overflow-hidden shadow-sm">
              <div className="relative bg-[#FAF5EE] flex items-center justify-center p-3">
                <SareeImage
                  src={item.currentImageUrl || item.originalImageUrl}
                  alt={item.title}
                  designName={item.title}
                  colorHex={item.currentColor?.hex}
                  className="h-[380px] sm:h-[440px] w-full object-contain rounded-xl"
                />
                <span className="absolute top-4 left-4 px-2.5 py-1 rounded-md bg-black/70 text-[#F5EBDD] text-[11px] font-semibold">
                  {idx === 0 ? 'Left' : 'Right'}: {item.currentColor.name}
                </span>
              </div>
              <div className="p-4 space-y-2 border-t border-[#EFE3CB]">
                <h2 className="font-serif text-lg font-bold text-[#4A1020]">{item.title}</h2>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#4A3B31]">
                  <div><span className="text-[#7A6656]">Fabric:</span> {item.fabric || '—'}</div>
                  <div><span className="text-[#7A6656]">Region:</span> {item.region || '—'}</div>
                  <div><span className="text-[#7A6656]">Border:</span> {item.borderStyle || '—'}</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#7A6656]">Colour:</span>
                    <span className="w-3 h-3 rounded-sm border border-black/15" style={{ backgroundColor: item.currentColor.hex }} />
                    <span>{item.currentColor.hex}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E4D3B0] p-4 space-y-4">
          <div className="relative w-full max-w-2xl mx-auto aspect-[4/5] rounded-xl overflow-hidden bg-[#FAF5EE] select-none">
            <SareeImage
              src={right.currentImageUrl || right.originalImageUrl}
              alt={right.title}
              designName={right.title}
              colorHex={right.currentColor?.hex}
              className="absolute inset-0 w-full h-full object-contain"
            />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              <SareeImage
                src={left.currentImageUrl || left.originalImageUrl}
                alt={left.title}
                designName={left.title}
                colorHex={left.currentColor?.hex}
                className="w-full h-full object-contain"
              />
            </div>
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#C99B3B] shadow"
              style={{ left: `${sliderPos}%` }}
            />
            <span className="absolute top-3 left-3 px-2 py-1 rounded bg-black/70 text-[#F5EBDD] text-[11px] font-semibold">
              {left.currentColor.name}
            </span>
            <span className="absolute top-3 right-3 px-2 py-1 rounded bg-black/70 text-[#F5EBDD] text-[11px] font-semibold">
              {right.currentColor.name}
            </span>
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <input
              type="range"
              min={0}
              max={100}
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              className="w-full accent-[#4A1020] cursor-pointer"
              aria-label="Comparison slider"
            />
            <div className="flex justify-between text-[11px] text-[#7A6656]">
              <span>{left.title}</span>
              <span>{sliderPos}%</span>
              <span>{right.title}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
