import React, { useState } from 'react';
import { Shirt, X, Sparkles, Check } from 'lucide-react';
import { SareeDesign } from '../types';

interface GarmentPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  design: SareeDesign;
  activeColorHex: string;
}

export const GarmentPreviewModal: React.FC<GarmentPreviewModalProps> = ({
  isOpen,
  onClose,
  design,
  activeColorHex,
}) => {
  const [garmentType, setGarmentType] = useState<'saree' | 'blouse' | 'kurti'>('saree');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 select-none animate-fadeIn">
      <div className="bg-[#FAF5EE] rounded-2xl max-w-2xl w-full flex flex-col overflow-hidden border border-[#C9A24B] shadow-2xl">
        
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between border-b border-[#C9A24B]/30">
          <div>
            <h3 className="font-serif text-base font-bold text-[#E3C77E] flex items-center space-x-2">
              <Shirt className="w-4 h-4 text-[#C9A24B]" />
              <span>Virtual Garment Drape Simulation</span>
            </h3>
            <p className="text-[11px] text-[#E4D3B0]/80">
              Visualise fabric and zari motifs across tailored garments
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[#E3C77E] hover:bg-[#380C16]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Garment Selector */}
        <div className="px-5 py-3 bg-[#F5EBDD] border-b border-[#E4D3B0] flex items-center space-x-2 text-xs">
          <span className="font-semibold text-[#4A1020]">Silhouettes:</span>
          {(['saree', 'blouse', 'kurti'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setGarmentType(type)}
              className={`px-3 py-1.5 rounded-lg capitalize font-semibold transition-colors ${
                garmentType === type
                  ? 'bg-[#4A1020] text-[#E3C77E]'
                  : 'bg-[#FAF5EE] text-[#4A1020] border border-[#E4D3B0]'
              }`}
            >
              {type === 'saree' ? 'Full Saree Drape' : type === 'blouse' ? 'Designer Blouse' : 'Anarkali Kurti'}
            </button>
          ))}
        </div>

        {/* Preview Frame */}
        <div className="p-6 bg-[#EFE6D8] flex flex-col items-center justify-center min-h-[350px]">
          {garmentType === 'saree' && (
            <div className="relative aspect-[3/4] w-64 rounded-xl overflow-hidden shadow-lg border-2 border-[#C9A24B]">
              <img
                src={design.currentImageUrl || design.originalImageUrl}
                alt="Saree Drape"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 left-2 right-2 bg-[#4A1020]/90 backdrop-blur-sm p-1.5 rounded text-center text-[10px] text-[#E3C77E] font-semibold">
                Nivi Drape &bull; {design.currentColor.name} with Temple Pallu
              </div>
            </div>
          )}

          {garmentType === 'blouse' && (
            <div className="relative w-64 h-64 rounded-xl bg-white p-4 shadow-lg border border-[#E4D3B0] flex flex-col items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-48 h-48 drop-shadow">
                {/* Blouse Body */}
                <path
                  d="M25 20 L40 10 L60 10 L75 20 L88 35 L76 42 L72 32 L72 75 L28 75 L28 32 L24 42 L12 35 Z"
                  fill={activeColorHex || '#722F37'}
                  stroke="#4A1020"
                  strokeWidth="1.5"
                />
                {/* Gold Zari Neckline border */}
                <path
                  d="M40 10 C45 32 55 32 60 10"
                  fill="none"
                  stroke="#C9A24B"
                  strokeWidth="3"
                />
                {/* Sleeve Gold Zari borders */}
                <line x1="12" y1="35" x2="24" y2="42" stroke="#E3C77E" strokeWidth="2.5" />
                <line x1="88" y1="35" x2="76" y2="42" stroke="#E3C77E" strokeWidth="2.5" />
                {/* Bottom Waist Hem Zari */}
                <line x1="28" y1="75" x2="72" y2="75" stroke="#C9A24B" strokeWidth="3" />
              </svg>
              <p className="text-[11px] font-semibold text-[#4A1020] mt-2">
                Sweetheart Neck Blouse with Gold Zari Sleeves
              </p>
            </div>
          )}

          {garmentType === 'kurti' && (
            <div className="relative w-64 h-72 rounded-xl bg-white p-4 shadow-lg border border-[#E4D3B0] flex flex-col items-center justify-center">
              <svg viewBox="0 0 100 120" className="w-44 h-56 drop-shadow">
                {/* Kurti Flare */}
                <path
                  d="M32 15 L45 8 L55 8 L68 15 L80 30 L72 36 L66 26 L76 110 L24 110 L34 26 L28 36 L20 30 Z"
                  fill={activeColorHex || '#722F37'}
                  stroke="#4A1020"
                  strokeWidth="1.5"
                />
                {/* Temple Border along hem */}
                <path
                  d="M24 110 L30 102 L36 110 L42 102 L48 110 L54 102 L60 110 L66 102 L72 110 L76 110"
                  fill="#C9A24B"
                  stroke="#9E782F"
                  strokeWidth="1"
                />
                {/* Yoke Brocade */}
                <path
                  d="M45 8 C48 24 52 24 55 8 L55 38 L45 38 Z"
                  fill="#C9A24B"
                  opacity="0.8"
                />
              </svg>
              <p className="text-[11px] font-semibold text-[#4A1020] mt-1">
                A-Line Flared Kurti with Temple Border Hem
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F5EBDD] border-t border-[#E4D3B0] flex items-center justify-between text-xs text-[#7A6656]">
          <span>Garment previews illustrate fabric weave and border placement.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#4A1020] text-[#E3C77E] font-semibold"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
