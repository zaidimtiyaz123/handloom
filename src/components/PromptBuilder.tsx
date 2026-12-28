import React, { useState } from 'react';
import { Sparkles, Wand2, Mic, MicOff, Sliders, Upload, History, X, Check, AlertCircle } from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { ApiService, GenerationUsage } from '../services/api';

interface PromptBuilderProps {
  prompt: string;
  onPromptChange: (newPrompt: string) => void;
  onGenerate: (prompt: string, options: { aspectRatio: string; fusionRatio: number; negativePrompt: string }) => void;
  isGenerating: boolean;
  generationStep: number; // 0 to 4
  error: string | null;
  refCodes?: string[];
  lastProvider?: string | null;
  onClearError: () => void;
  notice?: string | null;
  onClearNotice?: () => void;
  usage?: GenerationUsage | null;
  lang: Language;
}

const FABRICS = ['Mysore Silk', 'Ilkal Silk-Cotton', 'Kanjeevaram', 'Pure Cotton', 'Patola-inspired', 'Chanderi'];
const MOTIFS = ['Lotus', 'Mango / Paisley', 'Peacock', 'Elephant', 'Rudraksha', 'Gopuram', 'Temple Teeth', 'Floral Vine'];
const BORDERS = ['Temple Border (Mokkulu)', 'Zari Stripe', 'Checks & Gold', 'Contrast Korvai'];
const PALLUS = ['Intricate Lotus Medallions', 'Grand Zari Weft', 'Tope Teni Striped', 'Kadhwa Brocade'];
const OCCASIONS = ['Wedding & Reception', 'Festive Celebration', 'Puja & Temple', 'Daily Elegance'];
const REGIONS = ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Odisha', 'Telangana', 'Bengal', 'Gujarat', 'Maharashtra', 'Assam'];
const COLORS = ['Deep Wine-Maroon', 'Royal Blue', 'Emerald Green', 'Mustard Gold', 'Imperial Purple', 'Rani Pink', 'Temple Cream', 'Obsidian Black'];

const EXAMPLE_PROMPTS = [
  'Deep wine-maroon silk saree with golden lotus motifs, Karnataka-inspired temple border, intricate pallu, fine zari weaving, traditional festive appearance.',
  'Royal blue Kanjeevaram silk saree with peacock motifs, heavy contrast gold zari border, grand festive pallu.',
  'Emerald green Mysore silk saree with delicate jasmine flower buttas, continuous temple border, shimmering gold zari pallu.',
  'Warm mustard yellow Pochampally silk saree with double ikat chevron patterns, rich maroon border, sacred rudraksha lines.'
];

export const PromptBuilder: React.FC<PromptBuilderProps> = ({
  prompt,
  onPromptChange,
  onGenerate,
  isGenerating,
  generationStep,
  error,
  refCodes,
  lastProvider,
  onClearError,
  notice,
  onClearNotice,
  usage,
  lang,
}) => {
  const t = TRANSLATIONS[lang];
  const [showBuilder, setShowBuilder] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('3:4');
  const [fusionRatio, setFusionRatio] = useState(15); // 0% traditional to 100% modern
  const [negativePrompt, setNegativePrompt] = useState('distorted border, modern graphics, watermarks, blurry texture');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [promptHistory, setPromptHistory] = useState<string[]>(EXAMPLE_PROMPTS.slice(0, 3));
  const [showHistory, setShowHistory] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [isAnalysingUpload, setIsAnalysingUpload] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Structured selections
  const [selectedFabric, setSelectedFabric] = useState('Mysore Silk');
  const [selectedMotif, setSelectedMotif] = useState('Lotus');
  const [selectedBorder, setSelectedBorder] = useState('Temple Border (Mokkulu)');
  const [selectedPallu, setSelectedPallu] = useState('Intricate Lotus Medallions');
  const [selectedOccasion, setSelectedOccasion] = useState('Festive Celebration');
  const [selectedRegion, setSelectedRegion] = useState('Karnataka');
  const [selectedColor, setSelectedColor] = useState('Deep Wine-Maroon');

  // Handle prompt enhancement
  const handleEnhance = async () => {
    if (!prompt.trim() || isEnhancing) return;
    setIsEnhancing(true);
    try {
      const res = await ApiService.enhancePrompt(prompt, {
        fabric: selectedFabric,
        motif: selectedMotif,
        region: selectedRegion
      });
      if (res.success && res.enhancedPrompt) {
        onPromptChange(res.enhancedPrompt);
      }
    } catch {
      // Graceful local fallback already handled in ApiService
    } finally {
      setIsEnhancing(false);
    }
  };

  // Build prompt from structured selections
  const applyStructuredBuilder = () => {
    const composed = `${selectedColor} ${selectedFabric} saree with golden ${selectedMotif} motifs, ${selectedRegion}-inspired ${selectedBorder}, ${selectedPallu}, fine zari weaving, traditional ${selectedOccasion} appearance.`;
    onPromptChange(composed);
    setShowBuilder(false);
  };

  // Speech to Text (Voice input)
  const toggleVoiceInput = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any;
    const SpeechRecognitionClass = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      setVoiceError('Speech recognition is not supported in this browser.');
      return;
    }
    setVoiceError(null);

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          onPromptChange(prompt ? `${prompt} ${transcript}` : transcript);
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  // Reference Image Upload & Analysis with strict type & size validation
  const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploadStatus(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setUploadError('Unsupported file type. Please upload a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(`File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 5 MB.`);
      return;
    }

    setIsAnalysingUpload(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setIsAnalysingUpload(false);
      setUploadError('Could not read the selected image file.');
    };
    reader.onload = async () => {
      const base64 = reader.result as string;
      try {
        const res = await ApiService.analyseReference(base64, file.type);
        if (res.success) {
          const extracted = `${res.detectedColours?.[0] || 'Wine'} ${res.detectedFabric || 'silk'} saree featuring ${res.detectedMotifs?.join(', ') || 'lotus'} motifs and ${res.detectedBorder || 'temple border'}, authentic handloom appearance.`;
          onPromptChange(extracted);
          setUploadStatus(`Analysed "${file.name}" and updated the prompt.`);
        } else {
          setUploadError(res.error || 'Could not analyse the uploaded reference image.');
        }
      } catch {
        setUploadError('Reference analysis failed. Please try again.');
      } finally {
        setIsAnalysingUpload(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateClick = () => {
    if (!prompt.trim() || isGenerating) return;
    if (!promptHistory.includes(prompt)) {
      setPromptHistory([prompt, ...promptHistory.slice(0, 19)]);
    }
    onGenerate(prompt, { aspectRatio, fusionRatio, negativePrompt });
  };

  return (
    <div className="bg-[#F5EBDD] rounded-2xl p-5 border border-[#E4D3B0] shadow-sm flex flex-col space-y-4">
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#4A1020] flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-[#C9A24B]" />
            <span>{t.generateSaree}</span>
          </h2>
          <p className="text-xs text-[#7A6656] mt-0.5">
            Enter a natural language prompt describing the saree
          </p>
        </div>

        {/* History trigger */}
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="p-1.5 rounded-lg text-[#7A6656] hover:text-[#4A1020] hover:bg-[#E4D3B0]/50 transition-colors"
          title="Prompt History"
        >
          <History className="w-4 h-4" />
        </button>
      </div>

      {/* Prompt History Dropdown */}
      {showHistory && (
        <div className="bg-[#FAF5EE] rounded-xl p-3 border border-[#E4D3B0] shadow-inner text-xs space-y-2 max-h-40 overflow-y-auto">
          <div className="flex items-center justify-between font-semibold text-[#4A1020]">
            <span>Recent Prompts ({promptHistory.length})</span>
            <button onClick={() => setShowHistory(false)}><X className="w-3.5 h-3.5" /></button>
          </div>
          {promptHistory.map((item, idx) => (
            <div
              key={idx}
              onClick={() => { onPromptChange(item); setShowHistory(false); }}
              className="p-1.5 rounded hover:bg-[#E4D3B0]/50 cursor-pointer truncate text-[#2B1A14]"
            >
              {item}
            </div>
          ))}
        </div>
      )}

      {/* Main Prompt Textarea */}
      <div className="relative">
        <textarea
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value.slice(0, 500))}
          placeholder={t.promptPlaceholder}
          rows={4}
          disabled={isGenerating}
          className="w-full bg-[#FAF5EE] border border-[#E4D3B0] rounded-xl p-3 text-sm text-[#2B1A14] placeholder-[#7A6656]/60 focus:outline-none focus:ring-2 focus:ring-[#C9A24B] resize-none leading-relaxed transition-all shadow-inner disabled:opacity-60"
        />
        
        {/* Voice and Clear in Textarea */}
        <div className="absolute right-2.5 bottom-6 flex items-center space-x-1.5">
          <button
            onClick={toggleVoiceInput}
            className={`p-1.5 rounded-md transition-colors ${
              isListening ? 'bg-red-600 text-white animate-pulse' : 'bg-[#E4D3B0]/60 text-[#4A1020] hover:bg-[#E4D3B0]'
            }`}
            title="Voice Input (Speech to Text)"
          >
            {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Character Count */}
        <div className="flex justify-between items-center text-[11px] text-[#7A6656] mt-1 px-1">
          <span>Traditional Weave Description</span>
          <span>{prompt.length}/500</span>
        </div>
      </div>

      {/* Enhance Prompt & Structured Builder Buttons */}
      <div className="flex items-center space-x-2">
        <button
          onClick={handleEnhance}
          disabled={isEnhancing || isGenerating || !prompt.trim()}
          className="flex-1 py-1.5 px-3 rounded-lg border border-[#C9A24B] bg-[#FAF5EE] text-[#4A1020] text-xs font-semibold hover:bg-[#FAF5EE]/90 hover:border-[#6B1A2F] flex items-center justify-center space-x-1.5 transition-colors disabled:opacity-50"
        >
          <Wand2 className={`w-3.5 h-3.5 text-[#C9A24B] ${isEnhancing ? 'animate-spin' : ''}`} />
          <span>{isEnhancing ? 'Enhancing...' : t.enhanceBtn}</span>
        </button>

        <button
          onClick={() => setShowBuilder(!showBuilder)}
          className={`py-1.5 px-3 rounded-lg border text-xs font-semibold flex items-center space-x-1.5 transition-colors ${
            showBuilder 
              ? 'bg-[#4A1020] text-[#E3C77E] border-[#4A1020]' 
              : 'border-[#E4D3B0] bg-[#FAF5EE] text-[#2B1A14] hover:bg-[#E4D3B0]/40'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Design Builder</span>
        </button>
      </div>

      {/* Structured Design Builder Accordion */}
      {showBuilder && (
        <div className="bg-[#FAF5EE] rounded-xl p-3.5 border border-[#E4D3B0] text-xs space-y-3">
          <div className="font-semibold text-[#4A1020] flex items-center justify-between border-b border-[#E4D3B0] pb-1.5">
            <span>Structured Textile Builder</span>
            <button onClick={() => setShowBuilder(false)}><X className="w-3.5 h-3.5" /></button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-[#7A6656] uppercase font-bold block mb-1">Fabric</label>
              <select
                value={selectedFabric}
                onChange={(e) => setSelectedFabric(e.target.value)}
                className="w-full bg-white border border-[#E4D3B0] rounded p-1 text-xs"
              >
                {FABRICS.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-[#7A6656] uppercase font-bold block mb-1">Motifs</label>
              <select
                value={selectedMotif}
                onChange={(e) => setSelectedMotif(e.target.value)}
                className="w-full bg-white border border-[#E4D3B0] rounded p-1 text-xs"
              >
                {MOTIFS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-[#7A6656] uppercase font-bold block mb-1">Border</label>
              <select
                value={selectedBorder}
                onChange={(e) => setSelectedBorder(e.target.value)}
                className="w-full bg-white border border-[#E4D3B0] rounded p-1 text-xs"
              >
                {BORDERS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-[#7A6656] uppercase font-bold block mb-1">Region</label>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full bg-white border border-[#E4D3B0] rounded p-1 text-xs"
              >
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-[#7A6656] uppercase font-bold block mb-1">Colour</label>
              <select
                value={selectedColor}
                onChange={(e) => setSelectedColor(e.target.value)}
                className="w-full bg-white border border-[#E4D3B0] rounded p-1 text-xs"
              >
                {COLORS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-[#7A6656] uppercase font-bold block mb-1">Occasion</label>
              <select
                value={selectedOccasion}
                onChange={(e) => setSelectedOccasion(e.target.value)}
                className="w-full bg-white border border-[#E4D3B0] rounded p-1 text-xs"
              >
                {OCCASIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          <button
            onClick={applyStructuredBuilder}
            className="w-full py-1.5 rounded-lg bg-[#4A1020] text-[#E3C77E] font-medium flex items-center justify-center space-x-1.5 hover:bg-[#551325]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply to Description</span>
          </button>
        </div>
      )}

      {/* Advanced Parameters: Aspect Ratio & Reference Image Upload */}
      <div className="space-y-2 pt-1 border-t border-[#E4D3B0]/60">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center space-x-1.5">
            <span className="text-[#7A6656] font-medium">Ratio:</span>
            {['3:4', '1:1', '4:5'].map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspectRatio(ratio)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold border cursor-pointer ${
                  aspectRatio === ratio
                    ? 'bg-[#C9A24B] text-[#4A1020] border-[#C9A24B]'
                    : 'bg-[#FAF5EE] text-[#7A6656] border-[#E4D3B0]'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <label className="flex items-center space-x-1 text-[#4A1020] hover:text-[#6B1A2F] font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>{isAnalysingUpload ? 'Analysing...' : t.uploadReference}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              disabled={isAnalysingUpload}
              className="hidden"
            />
          </label>
        </div>

        <p className="text-[10.5px] text-[#7A6656] leading-snug">
          {t.uploadHelp}
        </p>

        {voiceError && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            {voiceError}
          </p>
        )}

        {uploadError && (
          <div className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 flex items-start justify-between gap-2">
            <span>{uploadError}</span>
            <button type="button" onClick={() => setUploadError(null)} className="shrink-0 cursor-pointer"><X className="w-3 h-3" /></button>
          </div>
        )}

        {uploadStatus && (
          <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-start justify-between gap-2">
            <span>{uploadStatus}</span>
            <button type="button" onClick={() => setUploadStatus(null)} className="shrink-0 cursor-pointer"><X className="w-3 h-3" /></button>
          </div>
        )}
      </div>

      {/* Main Generate Button (Prominent Wine with Gold Glow) */}
      <button
        onClick={handleGenerateClick}
        disabled={isGenerating || !prompt.trim()}
        className="w-full py-3.5 px-4 rounded-xl font-serif text-base font-bold text-[#FAF5EE] bg-gradient-to-r from-[#4A1020] via-[#6B1A2F] to-[#4A1020] hover:from-[#551325] hover:to-[#551325] shadow-md hover:shadow-lg border border-[#C9A24B]/50 flex items-center justify-center space-x-2 transition-all transform active:scale-[0.99] disabled:opacity-50"
      >
        <Sparkles className={`w-5 h-5 text-[#E3C77E] ${isGenerating ? 'animate-spin' : ''}`} />
        <span>{isGenerating ? 'Weaving Digital Design...' : t.generateBtn}</span>
      </button>

      {/* Generation Progress Indicator (4 Stages) */}
      {isGenerating && (
        <div className="bg-[#FAF5EE] rounded-xl p-3 border border-[#C9A24B]/40 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#4A1020]">
            <span>Generation Pipeline</span>
            <span>Stage {generationStep} of 4</span>
          </div>

          <div className="w-full bg-[#E4D3B0]/40 rounded-full h-1.5 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-[#C9A24B] to-[#6B1A2F] h-full transition-all duration-300"
              style={{ width: `${(generationStep / 4) * 100}%` }}
            />
          </div>

          <div className="grid grid-cols-4 gap-1 text-[10px] text-center text-[#7A6656]">
            <span className={generationStep >= 1 ? 'text-[#4A1020] font-bold' : ''}>1. Parse</span>
            <span className={generationStep >= 2 ? 'text-[#4A1020] font-bold' : ''}>2. Compose</span>
            <span className={generationStep >= 3 ? 'text-[#4A1020] font-bold' : ''}>3. Generate</span>
            <span className={generationStep >= 4 ? 'text-[#4A1020] font-bold' : ''}>4. Finalise</span>
          </div>
        </div>
      )}

      {/* Informational Notice if any (e.g. smart synthesis notification) */}
      {notice && (
        <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-[#C9A24B] text-[#4A1020] dark:text-[#E3C77E] text-xs flex items-start space-x-2 shadow-sm">
          <Sparkles className="w-4 h-4 text-[#C9A24B] flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-xs text-[#4A1020] dark:text-[#E3C77E]">Smart Textile Synthesis</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#7A6656] dark:text-[#E4D3B0]">{notice}</p>
          </div>
          {onClearNotice && (
            <button onClick={onClearNotice} className="p-0.5 hover:bg-black/5 rounded"><X className="w-3.5 h-3.5 text-[#7A6656]" /></button>
          )}
        </div>
      )}

      {/* Error Callout if any */}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs flex items-start space-x-2">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <p className="font-semibold">Generation Failed</p>
              <p className="mt-0.5 text-[11px] leading-relaxed break-words">{error}</p>
              {refCodes && refCodes.length > 0 && (
                <p className="mt-1 text-[10px] text-red-700/75 font-mono break-words">
                  Ref: {refCodes.join(' · ')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleGenerateClick}
              disabled={isGenerating || !prompt.trim()}
              className="inline-flex items-center px-2.5 py-1 rounded-md bg-red-700 hover:bg-red-800 text-white text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
          <button type="button" onClick={onClearError} className="cursor-pointer"><X className="w-3.5 h-3.5 text-red-800" /></button>
        </div>
      )}

      {/* Honest Server-Side Generation Info & Daily Cap Counter */}
      <div className="p-3 rounded-xl bg-[#FAF5EE] border border-[#E4D3B0] flex items-center space-x-3">
        <div className="w-8 h-8 rounded-lg bg-[#4A1020] flex items-center justify-center flex-shrink-0">
          <Sparkles className="w-4 h-4 text-[#E3C77E]" />
        </div>
        <div className="text-xs flex-1 min-w-0">
          <p className="font-semibold text-[#4A1020]">Hosted Design Generation</p>
          <p className="text-[11px] text-[#7A6656]">
            {usage
              ? usage.capConfigured === false
                ? 'Disabled until daily cap (AI_GENERATION_CAP) is configured on the server'
                : `${usage.remaining} of ${usage.cap} daily generations remaining`
              : 'Rate-limited server-side generation'}
          </p>
          {lastProvider && (
            <p className="text-[10px] text-[#7A6656]/80 mt-0.5">Generated via {lastProvider}</p>
          )}
        </div>
      </div>

      {/* How It Works Guidance Box */}
      <div className="p-3.5 rounded-xl bg-[#FAF5EE] border border-[#E4D3B0] text-xs text-[#2B1A14] space-y-1.5">
        <div className="font-semibold text-[#4A1020] flex items-center space-x-1.5">
          <span>💡</span>
          <span>{t.howItWorks}</span>
        </div>
        <ol className="list-decimal list-inside space-y-1 text-[#7A6656] text-[11.5px] leading-relaxed">
          <li>{t.step1}</li>
          <li>{t.step2}</li>
          <li>{t.step3}</li>
        </ol>
      </div>

      {/* Example Prompt Chips */}
      <div>
        <p className="text-[11px] font-semibold text-[#7A6656] uppercase mb-1.5">Traditional Examples:</p>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((ex, i) => (
            <button
              key={i}
              onClick={() => onPromptChange(ex)}
              className="text-left text-[11px] px-2.5 py-1 rounded-md bg-[#FAF5EE] border border-[#E4D3B0] text-[#4A1020] hover:border-[#C9A24B] hover:bg-white truncate max-w-full transition-colors"
            >
              {ex.slice(0, 42)}...
            </button>
          ))}
        </div>
      </div>

    </div>
  );
};
