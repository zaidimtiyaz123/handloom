import React from 'react';
import { Flower2, Sparkles, Layers, ArrowRight } from 'lucide-react';
import { TRADITIONAL_MOTIFS } from '../data/motifs';
import { TraditionalMotif } from '../types';

interface MotifsViewProps {
  onUseMotifInDesign: (motif: TraditionalMotif) => void;
  onOpenTilingTool: (motif: TraditionalMotif) => void;
}

export const MotifsView: React.FC<MotifsViewProps> = ({
  onUseMotifInDesign,
  onOpenTilingTool,
}) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn select-none">
      
      {/* Title */}
      <div className="pb-4 border-b border-[#E4D3B0]">
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#4A1020] flex items-center space-x-3">
          <Flower2 className="w-8 h-8 text-[#C9A24B]" />
          <span>Traditional Handloom Motif Library & Cultural Heritage</span>
        </h2>
        <p className="text-xs sm:text-sm text-[#7A6656] mt-1">
          Explore the sacred geometry, regional symbolism, and extra-warp Jacquard weave techniques of 12 iconic Indian handloom motifs.
        </p>
      </div>

      {/* Grid of 12 Motifs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {TRADITIONAL_MOTIFS.map((motif) => (
          <div
            key={motif.id}
            className="bg-[#F5EBDD] rounded-2xl p-5 border border-[#E4D3B0] shadow-sm flex flex-col justify-between group hover:border-[#C9A24B] transition-all duration-200"
          >
            <div>
              {/* Motif Icon Banner */}
              <div className="flex items-center justify-between pb-3 border-b border-[#E4D3B0]">
                <div className="w-12 h-12 rounded-xl bg-[#4A1020] border border-[#C9A24B] flex items-center justify-center p-2.5 shadow-sm">
                  <svg viewBox="0 0 24 24" className="w-full h-full fill-current text-[#E3C77E]">
                    <path d={motif.svgPath} />
                  </svg>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF5EE] text-[#4A1020] border border-[#C9A24B]/40">
                    {motif.category}
                  </span>
                  {motif.kannadaName && (
                    <p className="text-[11px] font-serif font-bold text-[#C9A24B] mt-0.5">
                      {motif.kannadaName}
                    </p>
                  )}
                </div>
              </div>

              {/* Title and Symbolism */}
              <div className="mt-3 space-y-1">
                <h3 className="font-serif text-base font-bold text-[#4A1020]">
                  {motif.name}
                </h3>
                <p className="text-[11.5px] font-semibold text-[#6B1A2F]">
                  Symbolism: {motif.symbolism}
                </p>
                <p className="text-xs text-[#2B1A14] leading-relaxed mt-2">
                  {motif.culturalNote}
                </p>
              </div>

              {/* Tags */}
              <div className="mt-3 flex flex-wrap gap-1">
                {motif.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-md bg-[#FAF5EE] text-[#7A6656] text-[10px] font-semibold border border-[#E4D3B0]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="mt-5 pt-3 border-t border-[#E4D3B0] grid grid-cols-2 gap-2">
              <button
                onClick={() => onUseMotifInDesign(motif)}
                className="py-1.5 px-3 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold hover:bg-[#551325] flex items-center justify-center space-x-1 transition-colors shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Use in Design</span>
              </button>

              <button
                onClick={() => onOpenTilingTool(motif)}
                className="py-1.5 px-3 rounded-xl bg-[#FAF5EE] border border-[#C9A24B] text-[#4A1020] text-xs font-bold hover:bg-white flex items-center justify-center space-x-1 transition-colors shadow-sm"
              >
                <Layers className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>Pattern Tiling</span>
              </button>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
