import React, { useState, useEffect, useRef } from 'react';
import {
  Palette, Check, ChevronLeft, ChevronRight,
  Download, Bookmark, RefreshCw
} from 'lucide-react';
import { SareeDesign } from '../types';
import { recolourSaree, downloadImageAsFormat } from '../services/colourEngine';
import { SareeImage } from './SareeImage';

export interface ColorwayOption {
  name: string;
  hex: string;
  tag: string;
}

export const ROYAL_COLORWAYS: ColorwayOption[] = [
  { name: 'Wine Maroon', hex: '#722F37', tag: 'Heritage Shade' },
  { name: 'Royal Blue', hex: '#1F4FBF', tag: 'Sapphire Silk' },
  { name: 'Emerald Green', hex: '#1F6B45', tag: 'Temple Green' },
  { name: 'Mustard Gold', hex: '#D9A520', tag: 'Turmeric Zari' },
  { name: 'Deep Purple', hex: '#5B2A86', tag: 'Imperial Drape' },
  { name: 'Rani Pink', hex: '#E0609A', tag: 'Festive Pink' },
  { name: 'Obsidian Black', hex: '#1C1C1C', tag: 'Midnight Zari' },
  { name: 'Royal Cream', hex: '#F1E4CE', tag: 'Mysore Ivory' },
];

interface SameDesignColorStripProps {
  currentDesign: SareeDesign;
  activeColorHex: string;
  onSelectColor: (hex: string, name: string) => void;
  onSaveVariation?: (colorName: string, colorHex: string, imageUrl: string) => void;
  onDownloadFeedback?: (message: string) => void;
}

export const SameDesignColorStrip: React.FC<SameDesignColorStripProps> = ({
  currentDesign,
  activeColorHex,
  onSelectColor,
  onSaveVariation,
  onDownloadFeedback,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [variationsMap, setVariationsMap] = useState<Record<string, string>>({});
  const [isRenderingVariations, setIsRenderingVariations] = useState(false);

  const scrollLeft = () => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: -220, behavior: 'smooth' });
  };

  const scrollRight = () => {
    if (scrollRef.current) scrollRef.current.scrollBy({ left: 220, behavior: 'smooth' });
  };

  // Always render every colorway thumbnail live through recolourSaree (no stale maroon-edged static JPEGs)
  useEffect(() => {
    let isCancelled = false;

    const generatePreviews = async () => {
      const initialMap: Record<string, string> = {};
      ROYAL_COLORWAYS.forEach((c) => {
        initialMap[c.hex.toLowerCase()] = currentDesign.originalImageUrl;
      });
      setVariationsMap(initialMap);
      setIsRenderingVariations(true);

      const nextMap: Record<string, string> = { ...initialMap };
      for (const c of ROYAL_COLORWAYS) {
        if (isCancelled) break;
        if (c.hex.toLowerCase() === currentDesign.currentColor.hex.toLowerCase()) {
          nextMap[c.hex.toLowerCase()] = currentDesign.originalImageUrl;
          continue;
        }
        try {
          const res = await recolourSaree(currentDesign.originalImageUrl, {
            targetHex: c.hex,
            tolerance: 45,
            intensity: 85,
            brightness: 0,
            preserveGold: true,
          });
          if (!isCancelled && res.dataUrl) {
            nextMap[c.hex.toLowerCase()] = res.dataUrl;
            setVariationsMap({ ...nextMap });
          }
        } catch {
          // keep original if a canvas render fails
        }
      }
      if (!isCancelled) setIsRenderingVariations(false);
    };

    generatePreviews();
    return () => {
      isCancelled = true;
    };
  }, [currentDesign.id, currentDesign.originalImageUrl, currentDesign.currentColor.hex]);

  const handleDownloadVariation = async (e: React.MouseEvent, imgUrl: string, colorName: string) => {
    e.stopPropagation();
    const safeName = `${currentDesign.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${colorName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const res = await downloadImageAsFormat(imgUrl, safeName, 'png');
    if (onDownloadFeedback) {
      onDownloadFeedback(res.success ? `Downloaded ${res.filename}` : res.error || 'Download failed.');
    }
  };

  const handleSave = (e: React.MouseEvent, colorName: string, colorHex: string, imgUrl: string) => {
    e.stopPropagation();
    if (onSaveVariation) {
      onSaveVariation(colorName, colorHex, imgUrl);
    }
  };

  return (
    <div className="bg-[#FAF5EE] rounded-2xl p-4 border border-[#E4D3B0] shadow-sm space-y-3 animate-fadeIn">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <span className="p-1.5 rounded-xl bg-[#4A1020] text-[#E3C77E] shrink-0">
            <Palette className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-serif text-sm font-bold text-[#4A1020] flex flex-wrap items-center gap-1.5">
              <span>Same Design in Different Colours</span>
              {isRenderingVariations && (
                <span className="flex items-center space-x-1 text-[10px] text-[#9A7422] font-sans font-normal">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>Rendering previews...</span>
                </span>
              )}
            </h3>
            <p className="text-[11px] text-[#7A6656]">
              Live in-browser recolour previews • Body, edges, tassels & border recoloured
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1 shrink-0">
          <button
            type="button"
            onClick={scrollLeft}
            className="p-1 rounded-lg bg-white border border-[#E4D3B0] text-[#4A1020] hover:bg-[#F5EBDD] cursor-pointer"
            title="Scroll left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={scrollRight}
            className="p-1 rounded-lg bg-white border border-[#E4D3B0] text-[#4A1020] hover:bg-[#F5EBDD] cursor-pointer"
            title="Scroll right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex space-x-3 overflow-x-auto pb-1 pt-0.5">
        {ROYAL_COLORWAYS.map((colorway) => {
          const hexKey = colorway.hex.toLowerCase();
          const isSelected = activeColorHex.toLowerCase() === hexKey;
          const previewImg = variationsMap[hexKey] || currentDesign.originalImageUrl;

          return (
            <div
              key={colorway.name}
              onClick={() => onSelectColor(colorway.hex, colorway.name)}
              className={`flex-shrink-0 w-36 sm:w-40 bg-white rounded-xl overflow-hidden border transition-all duration-200 cursor-pointer group flex flex-col ${
                isSelected
                  ? 'border-[#4A1020] ring-2 ring-[#C9A24B] shadow-md'
                  : 'border-[#E4D3B0] hover:border-[#C9A24B] hover:shadow-sm'
              }`}
            >
              <div className="relative aspect-[3/4] w-full bg-[#EFE6D8] overflow-hidden">
                <SareeImage
                  src={previewImg}
                  alt={`${currentDesign.title} in ${colorway.name}`}
                  designName={`${currentDesign.title} (${colorway.name})`}
                  colorHex={colorway.hex}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />

                {isSelected && (
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#4A1020] text-[#E3C77E] text-[10px] font-bold flex items-center space-x-1 shadow">
                    <Check className="w-3 h-3 stroke-[3]" />
                    <span>Active</span>
                  </div>
                )}

                <div className="absolute bottom-1.5 right-1.5 flex items-center space-x-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => handleDownloadVariation(e, previewImg, colorway.name)}
                    className="p-1.5 rounded-md bg-black/75 hover:bg-black text-white shadow cursor-pointer"
                    title={`Download ${colorway.name} PNG`}
                  >
                    <Download className="w-3 h-3" />
                  </button>
                  {onSaveVariation && (
                    <button
                      type="button"
                      onClick={(e) => handleSave(e, colorway.name, colorway.hex, previewImg)}
                      className="p-1.5 rounded-md bg-[#4A1020]/90 hover:bg-[#4A1020] text-[#E3C77E] shadow cursor-pointer"
                      title={`Save ${colorway.name} to gallery`}
                    >
                      <Bookmark className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-2 flex flex-col justify-between flex-1 space-y-1 bg-white">
                <div className="flex items-center space-x-1.5">
                  <span
                    className="w-3 h-3 rounded-full border border-black/20 flex-shrink-0"
                    style={{ backgroundColor: colorway.hex }}
                  />
                  <span className="font-semibold text-xs text-[#4A1020] leading-tight">
                    {colorway.name}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10px] text-[#7A6656] pt-0.5">
                  <span>{colorway.tag}</span>
                  <span className="text-[9px] font-mono font-semibold text-[#4A1020]/70">
                    {colorway.hex}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
