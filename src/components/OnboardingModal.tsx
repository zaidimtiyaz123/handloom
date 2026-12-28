import React, { useState } from 'react';
import { Sparkles, Palette, Layers, Check, X, ArrowRight, Heart } from 'lucide-react';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState(1);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 select-none animate-fadeIn">
      <div className="bg-[#FAF5EE] rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-[#C9A24B] shadow-2xl space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E4D3B0]">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#4A1020] text-[#E3C77E]">
              Step {step} of 3
            </span>
            <span className="font-serif text-sm font-bold text-[#4A1020]">
              Welcome to Digital Handloom Studio
            </span>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-[#7A6656] hover:text-[#4A1020]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Content */}
        {step === 1 && (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 rounded-full bg-[#4A1020] text-[#E3C77E] flex items-center justify-center mx-auto shadow-md border-2 border-[#C9A24B]">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl font-bold text-[#4A1020]">
              1. Describe or Select Weave Elements
            </h3>
            <p className="text-xs sm:text-sm text-[#7A6656] leading-relaxed">
              Input natural language prompts (or use the Structured Design Builder) describing fabrics like Mysore Silk, Ilkal, or Kanjeevaram, with temple borders, lotus buttas, and regional pallus.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 rounded-full bg-[#4A1020] text-[#E3C77E] flex items-center justify-center mx-auto shadow-md border-2 border-[#C9A24B]">
              <Layers className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl font-bold text-[#4A1020]">
              2. AI Generates Authentic Silk Drape
            </h3>
            <p className="text-xs sm:text-sm text-[#7A6656] leading-relaxed">
              Google Gemini generates a realistic high-resolution saree draped on a mannequin, preserving intricate gold zari metallic reflections and traditional motif fidelity.
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 rounded-full bg-[#4A1020] text-[#E3C77E] flex items-center justify-center mx-auto shadow-md border-2 border-[#C9A24B]">
              <Palette className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl font-bold text-[#4A1020]">
              3. Instant Client-Side Colour Studio
            </h3>
            <p className="text-xs sm:text-sm text-[#7A6656] leading-relaxed">
              Experiment with 12 traditional palettes or custom hex colours in milliseconds without regenerating the image. The fabric recolours on HTML5 Canvas while protecting pure gold zari!
            </p>
          </div>
        )}

        {/* Footer controls */}
        <div className="flex items-center justify-between pt-4 border-t border-[#E4D3B0]">
          <div className="flex space-x-1.5">
            {[1, 2, 3].map((dot) => (
              <span
                key={dot}
                className={`w-2.5 h-2.5 rounded-full transition-all ${
                  step === dot ? 'bg-[#4A1020] w-6' : 'bg-[#E4D3B0]'
                }`}
              />
            ))}
          </div>

          <div className="flex space-x-2">
            {step < 3 ? (
              <button
                onClick={() => setStep(step + 1)}
                className="px-5 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] font-bold text-xs flex items-center space-x-1 hover:bg-[#551325]"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#E3C77E] text-[#4A1020] font-bold text-xs flex items-center space-x-1 shadow"
              >
                <Check className="w-4 h-4" />
                <span>Start Designing</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
