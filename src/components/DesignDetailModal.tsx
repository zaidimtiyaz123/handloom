import React from 'react';
import { BookOpen, Award, X, Sparkles, FileDown } from 'lucide-react';
import { SareeDesign } from '../types';
import { exportDesignSheetPdf } from '../services/pdf';
import { SareeImage } from './SareeImage';

interface DesignDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  design: SareeDesign | null;
  onExportFeedback?: (msg: string) => void;
}

export const DesignDetailModal: React.FC<DesignDetailModalProps> = ({
  isOpen,
  onClose,
  design,
  onExportFeedback,
}) => {
  if (!isOpen || !design) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none animate-fadeIn">
      <div className="bg-[#FAF5EE] rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#C9A24B] shadow-2xl">
        
        {/* Header */}
        <div className="px-6 py-4 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between border-b border-[#C9A24B]/30">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#E3C77E] flex items-center space-x-2">
              <BookOpen className="w-5 h-5 text-[#C9A24B]" />
              <span>Textile Heritage & Design Breakdown</span>
            </h3>
            <p className="text-xs text-[#E4D3B0]/80">
              Cultural weave analysis and traditional fidelity indicators
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[#E3C77E] hover:bg-[#380C16]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-[#2B1A14]">
          
          {/* Top Summary Banner */}
          <div className="flex items-center space-x-4 bg-[#F5EBDD] p-4 rounded-2xl border border-[#E4D3B0]">
            <SareeImage
              src={design.currentImageUrl || design.originalImageUrl}
              alt={design.title}
              designName={design.title}
              colorHex={design.currentColor?.hex}
              compact
              className="w-20 h-28 object-cover rounded-xl border border-[#C9A24B] shadow shrink-0"
            />
            <div className="space-y-1">
              <h4 className="font-serif text-base font-bold text-[#4A1020]">{design.title}</h4>
              <p className="text-[#7A6656]">{design.fabric} &bull; {design.region}</p>
              <div className="flex items-center space-x-2 pt-1">
                <span className="px-2.5 py-0.5 rounded-full bg-[#FAF5EE] border border-[#C9A24B] text-[11px] font-bold text-[#4A1020]">
                  Color: {design.currentColor.name}
                </span>
                {design.authenticityScore > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-green-100 border border-green-300 text-green-900 text-[11px] font-bold flex items-center space-x-1">
                    <Award className="w-3 h-3" />
                    <span>{design.authenticityScore}/100 Fidelity</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Cultural Heritage & Weave Explanation */}
          <div className="space-y-2">
            <h4 className="font-serif text-sm font-bold text-[#4A1020] flex items-center space-x-1.5">
              <Sparkles className="w-4 h-4 text-[#C9A24B]" />
              <span>Weaving Heritage & Symbolism</span>
            </h4>
            <p className="leading-relaxed text-[#7A6656] bg-white p-4 rounded-xl border border-[#E4D3B0]">
              {design.explanation || 'This design draws from South Indian royal courts and temple traditions. The continuous interlocking temple teeth border (Mokkulu) reflects Dravidian gopuram architecture, joining warp threads with geometric symmetry to protect the wearer.'}
            </p>
          </div>

          {/* Specific Technical Parameters */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#F5EBDD] p-3 rounded-xl border border-[#E4D3B0]">
              <span className="text-[10px] font-bold text-[#7A6656] uppercase">Border Technique</span>
              <p className="font-bold text-[#4A1020] mt-0.5">{design.borderStyle}</p>
            </div>

            <div className="bg-[#F5EBDD] p-3 rounded-xl border border-[#E4D3B0]">
              <span className="text-[10px] font-bold text-[#7A6656] uppercase">Pallu Structure</span>
              <p className="font-bold text-[#4A1020] mt-0.5">{design.palluStyle}</p>
            </div>

            <div className="bg-[#F5EBDD] p-3 rounded-xl border border-[#E4D3B0]">
              <span className="text-[10px] font-bold text-[#7A6656] uppercase">Motif Motives</span>
              <p className="font-bold text-[#4A1020] mt-0.5">{(design.motifs || []).join(', ') || 'Lotus, Temple Border'}</p>
            </div>

            <div className="bg-[#F5EBDD] p-3 rounded-xl border border-[#E4D3B0]">
              <span className="text-[10px] font-bold text-[#7A6656] uppercase">Occasion & Suitability</span>
              <p className="font-bold text-[#4A1020] mt-0.5">{design.occasion}</p>
            </div>
          </div>

          {/* Original Prompt */}
          <div className="space-y-1">
            <span className="font-bold text-[#7A6656] uppercase text-[10px]">Natural Language Generation Prompt:</span>
            <p className="bg-white p-3 rounded-xl border border-[#E4D3B0] italic text-[#2B1A14]">
              &ldquo;{design.prompt}&rdquo;
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#F5EBDD] border-t border-[#E4D3B0] flex items-center justify-between">
          <button
            onClick={async () => {
              const res = await exportDesignSheetPdf(design);
              if (onExportFeedback) {
                onExportFeedback(res.success ? `Downloaded ${res.filename}` : (res.error || 'PDF export failed.'));
              }
            }}
            className="px-4 py-2 rounded-xl bg-white border border-[#C9A24B] text-[#4A1020] text-xs font-bold hover:bg-[#FAF5EE] flex items-center space-x-1.5 shadow-xs"
          >
            <FileDown className="w-4 h-4 text-[#C9A24B]" />
            <span>Download PDF Design Sheet</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold hover:bg-[#551325]"
          >
            Close Breakdown
          </button>
        </div>

      </div>
    </div>
  );
};
