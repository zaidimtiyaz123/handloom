import React, { useState, useRef } from 'react';
import { 
  ZoomIn, ZoomOut, Maximize2, RotateCcw, ChevronLeft, ChevronRight, 
  SplitSquareVertical, BookOpen, Shirt, Sparkles, Columns2, 
  X, SlidersHorizontal, ArrowLeftRight
} from 'lucide-react';
import { BorderConfig, ComparisonInspectionMode, SareeDesign } from '../types';
import { BORDER_PATTERN_META, BORDER_SIZE_META, METALLIC_FINISH_META } from '../services/colourEngine';
import { SareeImage } from './SareeImage';

export interface ImageViewerProps {
  currentDesign: SareeDesign;
  displayImageUrl: string;
  isRecoloured: boolean;
  activeColorName: string;
  borderConfig?: BorderConfig;
  onResetOriginal: () => void;
  onClear: () => void;
  onPrevVariation?: () => void;
  onNextVariation?: () => void;
  onExplainDesign?: () => void;
  onOpenVirtualDrape?: () => void;
  isProcessing?: boolean;
  showSplitComparison?: boolean;
  onToggleSplitComparison?: () => void;
  inspectionMode?: ComparisonInspectionMode;
  onInspectionModeChange?: (mode: ComparisonInspectionMode) => void;
  // Multi-design comparison props
  designs?: SareeDesign[];
  onSelectDesign?: (design: SareeDesign) => void;
}

export const ImageViewer: React.FC<ImageViewerProps> = ({
  currentDesign,
  displayImageUrl,
  isRecoloured,
  activeColorName,
  borderConfig,
  onResetOriginal,
  onClear,
  onPrevVariation,
  onNextVariation,
  onExplainDesign,
  onOpenVirtualDrape,
  isProcessing = false,
  showSplitComparison: controlledSplit,
  onToggleSplitComparison: controlledToggleSplit,
  inspectionMode: controlledInspectionMode,
  onInspectionModeChange,
  designs = [],
  onSelectDesign,
}) => {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Original vs Recoloured/Border-Edited Inspection Mode ('off' | 'split-slider' | 'side-by-side')
  const [internalInspection, setInternalInspection] = useState<ComparisonInspectionMode>('off');
  const activeInspectionMode: ComparisonInspectionMode =
    controlledInspectionMode !== undefined
      ? controlledInspectionMode
      : controlledSplit
      ? 'split-slider'
      : internalInspection;

  const setInspectionMode = (nextMode: ComparisonInspectionMode) => {
    if (onInspectionModeChange) {
      onInspectionModeChange(nextMode);
    } else {
      setInternalInspection(nextMode);
      if (controlledToggleSplit && ((nextMode === 'off' && controlledSplit) || (nextMode !== 'off' && !controlledSplit))) {
        controlledToggleSplit();
      }
    }
    if (nextMode !== 'off') {
      setIsCompareMode(false);
    }
  };

  const [splitPosition, setSplitPosition] = useState(50); // percentage 5 - 95
  const [isSlidingSplit, setIsSlidingSplit] = useState(false);

  // Multi-design Gallery Compare State
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [compareDesignAId, setCompareDesignAId] = useState<string>(currentDesign.id);
  const [compareDesignBId, setCompareDesignBId] = useState<string>(
    designs.find(d => d.id !== currentDesign.id)?.id || currentDesign.id
  );
  const [compareViewMode, setCompareViewMode] = useState<'side-by-side' | 'slider'>('side-by-side');
  const [compareSliderPos, setCompareSliderPos] = useState(50);
  const [showSpecDiff, setShowSpecDiff] = useState(false);
  const [mobileActiveCompareTab, setMobileActiveCompareTab] = useState<'A' | 'B' | 'both'>('both');

  const containerRef = useRef<HTMLDivElement>(null);

  // Sync design A when currentDesign changes
  React.useEffect(() => {
    setCompareDesignAId(currentDesign.id);
  }, [currentDesign.id]);

  // Resolve Design A and Design B
  const designA = designs.find(d => d.id === compareDesignAId) || currentDesign;
  const designB = designs.find(d => d.id === compareDesignBId) || (designs.length > 1 ? designs[1] : currentDesign);

  const hasBorderCustomization = Boolean(borderConfig && borderConfig.size !== 'original');
  const hasAnyCustomization = isRecoloured || hasBorderCustomization;

  const activeBorderSummary =
    hasBorderCustomization && borderConfig
      ? `${BORDER_SIZE_META[borderConfig.size].label} (${BORDER_SIZE_META[borderConfig.size].inches}) · ${BORDER_PATTERN_META[borderConfig.pattern].name} · ${METALLIC_FINISH_META[borderConfig.metallicFinish].name}`
      : null;

  // Zoom handlers (shared across single & side-by-side panes)
  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => {
    setZoomLevel((prev) => {
      const next = Math.max(prev - 0.25, 1);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetZoom = () => {
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
  };

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  // Drag pan (enabled in Standard Single view, Gallery Side-by-Side, and Original vs Recoloured Side-by-Side when zoomed > 1)
  const isPanAllowed =
    zoomLevel > 1 &&
    activeInspectionMode !== 'split-slider' &&
    !(isCompareMode && compareViewMode === 'slider');

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isPanAllowed) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsSlidingSplit(false);
  };

  // Split slider drag for Original vs Recoloured
  const updateSplitFromPointer = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(5, Math.min(95, (x / rect.width) * 100));
    setSplitPosition(percentage);
  };

  // Split slider drag for two-design gallery compare mode
  const handleCompareSliderDrag = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const x = clientX - rect.left;
    const percentage = Math.max(5, Math.min(95, (x / rect.width) * 100));
    setCompareSliderPos(percentage);
  };

  const isInSideBySideOriginalVsEdited = !isCompareMode && activeInspectionMode === 'side-by-side';
  const isInSplitSliderOriginalVsEdited = !isCompareMode && activeInspectionMode === 'split-slider';

  return (
    <div className="flex flex-col space-y-3 w-full select-none">
      
      {/* Top Floating Original vs. Recoloured Comparison Bar */}
      {!isCompareMode && activeInspectionMode !== 'off' && (
        <div className="bg-[#FAF5EE] dark:bg-[#241618] rounded-2xl p-3 border border-[#C9A24B] shadow-md flex flex-wrap items-center justify-between gap-2 animate-fadeIn">
          <div className="flex items-center space-x-2 min-w-0">
            <span className="p-1.5 rounded-lg bg-[#4A1020] text-[#E3C77E] flex-shrink-0">
              <SplitSquareVertical className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="font-serif font-bold text-xs sm:text-sm text-[#4A1020] dark:text-[#E3C77E] truncate">
                Original vs. Recoloured Inspection
              </div>
              <div className="text-[11px] text-[#7A6656] dark:text-[#C9B69E] truncate tabular-nums">
                {currentDesign.currentColor.name} → {activeColorName}
                {activeBorderSummary ? ` · ${activeBorderSummary}` : ''}
                {zoomLevel > 1 ? ` · Synced Zoom ${zoomLevel.toFixed(2)}×` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            <div className="flex items-center bg-[#EFE6D8] dark:bg-[#382325] p-0.5 rounded-xl border border-[#E4D3B0] dark:border-[#C9A24B]/30 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInspectionMode('split-slider')}
                className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center space-x-1 ${
                  activeInspectionMode === 'split-slider'
                    ? 'bg-[#4A1020] text-[#E3C77E] shadow-xs'
                    : 'text-[#7A6656] dark:text-[#E4D3B0] hover:text-[#4A1020]'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Split Slider</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectionMode('side-by-side')}
                className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center space-x-1 ${
                  activeInspectionMode === 'side-by-side'
                    ? 'bg-[#4A1020] text-[#E3C77E] shadow-xs'
                    : 'text-[#7A6656] dark:text-[#E4D3B0] hover:text-[#4A1020]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Side-by-Side</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setInspectionMode('off')}
              className="p-1.5 rounded-xl bg-[#FAF5EE] dark:bg-[#382325] hover:bg-[#F5EBDD] text-[#7A6656] hover:text-[#4A1020] border border-[#E4D3B0] dark:border-[#C9A24B]/30 transition-colors"
              title="Exit Inspection Mode"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Floating Gallery Compare Controller (Design A vs Design B) */}
      {isCompareMode && (
        <div className="bg-[#FAF5EE] dark:bg-[#241618] rounded-2xl p-3 border border-[#C9A24B] shadow-md flex flex-col space-y-2.5 animate-fadeIn">
          
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <span className="p-1 rounded-lg bg-[#4A1020] text-[#E3C77E]">
                <Columns2 className="w-4 h-4" />
              </span>
              <span className="font-serif font-bold text-sm text-[#4A1020] dark:text-[#E3C77E]">
                Gallery Design Comparison
              </span>
            </div>

            {/* View Mode & Close buttons */}
            <div className="flex items-center space-x-1.5">
              <div className="hidden sm:flex items-center bg-[#EFE6D8] p-0.5 rounded-xl border border-[#E4D3B0] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCompareViewMode('side-by-side')}
                  className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    compareViewMode === 'side-by-side'
                      ? 'bg-[#4A1020] text-[#E3C77E] shadow-xs'
                      : 'text-[#7A6656] hover:text-[#4A1020]'
                  }`}
                >
                  Dual View
                </button>
                <button
                  type="button"
                  onClick={() => setCompareViewMode('slider')}
                  className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    compareViewMode === 'slider'
                      ? 'bg-[#4A1020] text-[#E3C77E] shadow-xs'
                      : 'text-[#7A6656] hover:text-[#4A1020]'
                  }`}
                >
                  Split Slider
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSpecDiff(!showSpecDiff)}
                className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors flex items-center space-x-1 whitespace-nowrap shrink-0 ${
                  showSpecDiff
                    ? 'bg-[#C9A24B] text-[#4A1020] border-[#C9A24B]'
                    : 'bg-[#FAF5EE] text-[#4A1020] border-[#E4D3B0] hover:bg-[#F5EBDD]'
                }`}
                title="View Technical Specification Differences"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Spec Diff</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCompareMode(false)}
                className="p-1.5 rounded-xl bg-[#FAF5EE] hover:bg-[#F5EBDD] text-[#7A6656] hover:text-[#4A1020] border border-[#E4D3B0] transition-colors"
                title="Exit Gallery Comparison Mode"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Saree Selection Selectors (Design A vs Design B) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {/* Design A Selector */}
            <div className="flex items-center space-x-2 bg-white p-2 rounded-xl border border-[#E4D3B0]">
              <span className="w-5 h-5 rounded-full bg-[#4A1020] text-[#E3C77E] flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                A
              </span>
              <SareeImage
                src={designA.currentImageUrl || designA.originalImageUrl}
                alt={designA.title}
                designName={designA.title}
                colorHex={designA.currentColor?.hex}
                compact
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-[#E4D3B0] flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <label className="text-[10px] text-[#7A6656] block font-medium">Saree A (Primary)</label>
                <select
                  value={compareDesignAId}
                  onChange={(e) => {
                    setCompareDesignAId(e.target.value);
                    const sel = designs.find(d => d.id === e.target.value);
                    if (sel && onSelectDesign) onSelectDesign(sel);
                  }}
                  className="w-full font-semibold text-[#4A1020] truncate bg-transparent focus:outline-none cursor-pointer"
                >
                  {designs.map(d => (
                    <option key={d.id} value={d.id}>{d.title} ({d.currentColor.name})</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Design B Selector */}
            <div className="flex items-center space-x-2 bg-white p-2 rounded-xl border border-[#E4D3B0]">
              <span className="w-5 h-5 rounded-full bg-[#C9A24B] text-[#4A1020] flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                B
              </span>
              <SareeImage
                src={designB.currentImageUrl || designB.originalImageUrl}
                alt={designB.title}
                designName={designB.title}
                colorHex={designB.currentColor?.hex}
                compact
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-[#E4D3B0] flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <label className="text-[10px] text-[#7A6656] block font-medium">Saree B (Comparison)</label>
                <select
                  value={compareDesignBId}
                  onChange={(e) => setCompareDesignBId(e.target.value)}
                  className="w-full font-semibold text-[#4A1020] truncate bg-transparent focus:outline-none cursor-pointer"
                >
                  {designs.map(d => (
                    <option key={d.id} value={d.id}>{d.title} ({d.currentColor.name})</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Mobile responsive view switcher */}
          <div className="sm:hidden flex items-center justify-center space-x-1 pt-0.5">
            <button
              type="button"
              onClick={() => setMobileActiveCompareTab('A')}
              className={`flex-1 py-1 rounded-lg text-xs font-semibold ${
                mobileActiveCompareTab === 'A' ? 'bg-[#4A1020] text-[#E3C77E]' : 'bg-[#EFE6D8] text-[#7A6656]'
              }`}
            >
              View A
            </button>
            <button
              type="button"
              onClick={() => setMobileActiveCompareTab('both')}
              className={`flex-1 py-1 rounded-lg text-xs font-semibold ${
                mobileActiveCompareTab === 'both' ? 'bg-[#4A1020] text-[#E3C77E]' : 'bg-[#EFE6D8] text-[#7A6656]'
              }`}
            >
              Dual Split
            </button>
            <button
              type="button"
              onClick={() => setMobileActiveCompareTab('B')}
              className={`flex-1 py-1 rounded-lg text-xs font-semibold ${
                mobileActiveCompareTab === 'B' ? 'bg-[#4A1020] text-[#E3C77E]' : 'bg-[#EFE6D8] text-[#7A6656]'
              }`}
            >
              View B
            </button>
          </div>

        </div>
      )}

      {/* Main Image Viewport Frame */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative w-full bg-[#EFE6D8] dark:bg-[#190F10] rounded-2xl overflow-hidden border border-[#E4D3B0] dark:border-[#C9A24B]/30 shadow-md group select-none flex items-center justify-center transition-all duration-200 ${
          isCompareMode || isInSideBySideOriginalVsEdited
            ? 'min-h-[460px] sm:min-h-[540px] aspect-[4/3] sm:aspect-auto'
            : 'aspect-[3/4]'
        }`}
        style={{
          cursor: isPanAllowed ? (isDragging ? 'grabbing' : 'grab') : 'default',
        }}
      >
        {/* Clean Status Readout (Single view or split slider) */}
        {!isCompareMode && !isInSideBySideOriginalVsEdited && (
          <div className="absolute top-3.5 left-3.5 z-20 max-w-[60%] pointer-events-none">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-[#4A1020]/88 text-[#FAF5EE] text-xs font-medium backdrop-blur-sm border border-[#C9A24B]/40 shadow">
              <span className="truncate">
                {hasAnyCustomization
                  ? `${isRecoloured ? activeColorName : currentDesign.currentColor.name}${
                      hasBorderCustomization && borderConfig
                        ? ` · ${BORDER_SIZE_META[borderConfig.size].label} ${BORDER_PATTERN_META[borderConfig.pattern].name}`
                        : ''
                    }`
                  : 'Original Saree Drape'}
              </span>
            </div>
          </div>
        )}

        {/* Viewport Control Tools Overlay */}
        <div className="absolute top-3.5 right-3.5 z-20 flex items-center space-x-1 bg-[#FAF5EE]/92 dark:bg-[#241618]/92 backdrop-blur-sm p-1 rounded-xl border border-[#E4D3B0] dark:border-[#C9A24B]/30 shadow-sm">
          {/* Original vs Recoloured Split Slider Button */}
          {!isCompareMode && (
            <button
              type="button"
              onClick={() => setInspectionMode(activeInspectionMode === 'split-slider' ? 'off' : 'split-slider')}
              className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center space-x-1 whitespace-nowrap shrink-0 ${
                activeInspectionMode === 'split-slider'
                  ? 'bg-[#4A1020] text-[#E3C77E]'
                  : 'text-[#4A1020] dark:text-[#FAF5EE] hover:bg-[#E4D3B0]/50'
              }`}
              title="Inspect Original vs. Recoloured on a Split-Pane Slider"
            >
              <SplitSquareVertical className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span className="hidden xl:inline">Split</span>
            </button>
          )}

          {/* Original vs Recoloured Side-by-Side Button */}
          {!isCompareMode && (
            <button
              type="button"
              onClick={() => setInspectionMode(activeInspectionMode === 'side-by-side' ? 'off' : 'side-by-side')}
              className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center space-x-1 whitespace-nowrap shrink-0 ${
                activeInspectionMode === 'side-by-side'
                  ? 'bg-[#4A1020] text-[#E3C77E]'
                  : 'text-[#4A1020] dark:text-[#FAF5EE] hover:bg-[#E4D3B0]/50'
              }`}
              title="Inspect Original & Recoloured Side-by-Side with Synced Zoom"
            >
              <Columns2 className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span className="hidden sm:inline">Side-by-Side</span>
            </button>
          )}

          {/* Gallery Compare (Design A vs Design B) */}
          <button
            type="button"
            onClick={() => {
              const next = !isCompareMode;
              setIsCompareMode(next);
              if (next) setInspectionMode('off');
            }}
            className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1 whitespace-nowrap shrink-0 ${
              isCompareMode
                ? 'bg-[#4A1020] text-[#E3C77E] shadow-sm ring-1 ring-[#C9A24B]'
                : 'text-[#4A1020] dark:text-[#FAF5EE] hover:bg-[#E4D3B0]/60'
            }`}
            title="Compare two different saree designs from the gallery"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span className="hidden xl:inline">Gallery</span>
          </button>

          <button
            type="button"
            onClick={handleZoomIn}
            className="p-1.5 rounded-lg text-[#4A1020] dark:text-[#FAF5EE] hover:bg-[#E4D3B0]/50 transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleZoomOut}
            className="p-1.5 rounded-lg text-[#4A1020] dark:text-[#FAF5EE] hover:bg-[#E4D3B0]/50 transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          {zoomLevel > 1 && (
            <button
              type="button"
              onClick={handleResetZoom}
              className="p-1.5 rounded-lg text-[#4A1020] dark:text-[#FAF5EE] hover:bg-[#E4D3B0]/50 transition-colors"
              title="Reset Zoom"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg text-[#4A1020] dark:text-[#FAF5EE] hover:bg-[#E4D3B0]/50 transition-colors"
            title="Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* VIEW TYPE 1: MULTI-DESIGN GALLERY COMPARISON (A vs B)         */}
        {/* ------------------------------------------------------------- */}
        {isCompareMode ? (
          compareViewMode === 'slider' ? (
            /* Interactive Curtain Split Slider between Design A and Design B */
            <div 
              className="relative w-full h-full cursor-ew-resize overflow-hidden"
              onMouseMove={handleCompareSliderDrag}
              onTouchMove={handleCompareSliderDrag}
            >
              {/* Left Side: Design A */}
              <SareeImage
                src={designA.currentImageUrl || designA.originalImageUrl}
                alt={designA.title}
                designName={designA.title}
                colorHex={designA.currentColor?.hex}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
              />

              {/* Overlaid Technical Metadata HUD for Design A (Left) */}
              <div className="absolute top-14 left-3 z-10 max-w-[200px] sm:max-w-[230px] bg-[#FAF5EE]/95 backdrop-blur-md p-2.5 rounded-xl border border-[#C9A24B]/50 shadow-md pointer-events-none text-left">
                <div className="flex items-center space-x-1.5 mb-1">
                  <span className="w-4 h-4 rounded-full bg-[#4A1020] text-[#E3C77E] text-[10px] font-bold flex items-center justify-center">A</span>
                  <span className="font-serif font-bold text-xs text-[#4A1020] truncate">{designA.title}</span>
                </div>
                <div className="space-y-0.5 text-[10px] text-[#2B1A14]">
                  <p>{designA.fabric} · {designA.region}</p>
                  <p className="truncate text-[#7A6656]">{designA.borderStyle}</p>
                  <div className="flex items-center space-x-1 pt-0.5 tabular-nums">
                    <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: designA.currentColor.hex }} />
                    <span className="font-semibold text-[#4A1020]">{designA.currentColor.name}</span>
                    {designA.authenticityScore > 0 && (
                      <span className="text-[#C9A24B] font-bold ml-auto">{designA.authenticityScore}/100</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Side: Design B with Clip Path */}
              <div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `polygon(${compareSliderPos}% 0, 100% 0, 100% 100%, ${compareSliderPos}% 100%)` }}
              >
                <SareeImage
                  src={designB.currentImageUrl || designB.originalImageUrl}
                  alt={designB.title}
                  designName={designB.title}
                  colorHex={designB.currentColor?.hex}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-contain"
                />

                {/* Overlaid Technical Metadata HUD for Design B (Right) */}
                <div className="absolute top-14 right-3 z-10 max-w-[200px] sm:max-w-[230px] bg-[#4A1020]/95 backdrop-blur-md p-2.5 rounded-xl border border-[#C9A24B]/60 shadow-md pointer-events-none text-left text-[#FAF5EE]">
                  <div className="flex items-center space-x-1.5 mb-1">
                    <span className="w-4 h-4 rounded-full bg-[#C9A24B] text-[#4A1020] text-[10px] font-bold flex items-center justify-center">B</span>
                    <span className="font-serif font-bold text-xs text-[#E3C77E] truncate">{designB.title}</span>
                  </div>
                  <div className="space-y-0.5 text-[10px] text-[#F5EBDD]">
                    <p>{designB.fabric} · {designB.region}</p>
                    <p className="truncate text-[#E4D3B0]">{designB.borderStyle}</p>
                    <div className="flex items-center space-x-1 pt-0.5 tabular-nums">
                      <span className="w-2.5 h-2.5 rounded-full border border-white/40" style={{ backgroundColor: designB.currentColor.hex }} />
                      <span className="font-semibold text-[#E3C77E]">{designB.currentColor.name}</span>
                      {designB.authenticityScore > 0 && (
                        <span className="text-[#E3C77E] font-bold ml-auto">{designB.authenticityScore}/100</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Slider Divider Bar & Center Handle */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#E3C77E] shadow-[0_0_10px_rgba(201,162,75,0.9)] z-20 pointer-events-none"
                style={{ left: `${compareSliderPos}%` }}
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#4A1020] border-2 border-[#E3C77E] flex items-center justify-center text-[#E3C77E] shadow-xl text-xs font-bold pointer-events-auto cursor-ew-resize active:scale-110 transition-transform">
                  ⇄
                </div>
              </div>
            </div>
          ) : (
            /* Gallery Side-by-Side Dual Viewport Mode */
            <div className="relative w-full h-full flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-[#C9A24B]/40 overflow-hidden bg-[#EFE6D8] dark:bg-[#190F10]">
              {(mobileActiveCompareTab === 'both' || mobileActiveCompareTab === 'A') && (
                <div className="relative flex-1 w-full h-full min-h-[240px] sm:min-h-0 overflow-hidden flex items-center justify-center p-2">
                  <SareeImage
                    src={designA.currentImageUrl || designA.originalImageUrl}
                    alt={designA.title}
                    designName={designA.title}
                    colorHex={designA.currentColor?.hex}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain transition-transform duration-100"
                    style={{
                      transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`,
                    }}
                  />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:max-w-[240px] bg-[#FAF5EE]/95 backdrop-blur-md p-2.5 rounded-xl border border-[#C9A24B]/60 shadow-lg text-left">
                    <div className="font-serif font-bold text-xs text-[#4A1020] truncate">A · {designA.title}</div>
                    <p className="text-[10px] text-[#7A6656] truncate mt-0.5">{designA.fabric} · {designA.region}</p>
                    <div className="flex items-center space-x-1 pt-0.5 text-[10px] tabular-nums">
                      <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: designA.currentColor.hex }} />
                      <span className="font-semibold text-[#4A1020]">{designA.currentColor.name}</span>
                      {designA.authenticityScore > 0 && (
                        <span className="text-[#C9A24B] font-bold ml-auto">{designA.authenticityScore}/100</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {(mobileActiveCompareTab === 'both' || mobileActiveCompareTab === 'B') && (
                <div className="relative flex-1 w-full h-full min-h-[240px] sm:min-h-0 overflow-hidden flex items-center justify-center p-2">
                  <SareeImage
                    src={designB.currentImageUrl || designB.originalImageUrl}
                    alt={designB.title}
                    designName={designB.title}
                    colorHex={designB.currentColor?.hex}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain transition-transform duration-100"
                    style={{
                      transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`,
                    }}
                  />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:max-w-[240px] bg-[#4A1020]/95 backdrop-blur-md p-2.5 rounded-xl border border-[#C9A24B]/60 shadow-lg text-left text-[#FAF5EE]">
                    <div className="font-serif font-bold text-xs text-[#E3C77E] truncate">B · {designB.title}</div>
                    <p className="text-[10px] text-[#E4D3B0] truncate mt-0.5">{designB.fabric} · {designB.region}</p>
                    <div className="flex items-center space-x-1 pt-0.5 text-[10px] tabular-nums">
                      <span className="w-2.5 h-2.5 rounded-full border border-white/40" style={{ backgroundColor: designB.currentColor.hex }} />
                      <span className="font-semibold text-[#E3C77E]">{designB.currentColor.name}</span>
                      {designB.authenticityScore > 0 && (
                        <span className="text-[#E3C77E] font-bold ml-auto">{designB.authenticityScore}/100</span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        ) : isInSideBySideOriginalVsEdited ? (
          /* ------------------------------------------------------------- */
          /* VIEW TYPE 2A: ORIGINAL VS RECOLOURED SIDE-BY-SIDE DUAL VIEW   */
          /* ------------------------------------------------------------- */
          <div className="relative w-full h-full grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#C9A24B]/40 overflow-hidden bg-[#EFE6D8] dark:bg-[#190F10]">
            {/* LEFT PANE: Original Untouched Saree */}
            <div className="relative w-full h-full min-h-[240px] sm:min-h-[460px] overflow-hidden flex items-center justify-center p-2">
              <SareeImage
                src={currentDesign.originalImageUrl}
                alt={`Original ${currentDesign.title}`}
                designName={currentDesign.title}
                colorHex={currentDesign.currentColor?.hex}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain pointer-events-none transition-transform duration-100"
                style={{
                  transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`,
                }}
              />

              <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-[#2B1A14]/85 text-[#FAF5EE] text-[11px] font-semibold backdrop-blur-xs border border-white/15">
                Original · {currentDesign.currentColor.name}
              </div>

              <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-[#FAF5EE]/94 dark:bg-[#241618]/94 backdrop-blur-md px-3 py-2 rounded-xl border border-[#E4D3B0] dark:border-[#C9A24B]/40 shadow-sm text-left pointer-events-none">
                <div className="text-[11px] font-bold text-[#4A1020] dark:text-[#E3C77E]">Original Source Weave</div>
                <div className="text-[10px] text-[#7A6656] dark:text-[#C9B69E] truncate tabular-nums">
                  {currentDesign.currentColor.name} ({currentDesign.currentColor.hex}) · {currentDesign.borderStyle}
                </div>
              </div>
            </div>

            {/* RIGHT PANE: Current Recoloured / Border-Customized Version */}
            <div className="relative w-full h-full min-h-[240px] sm:min-h-[460px] overflow-hidden flex items-center justify-center p-2">
              <SareeImage
                src={displayImageUrl}
                alt={`Recoloured ${currentDesign.title}`}
                designName={currentDesign.title}
                colorHex={currentDesign.currentColor?.hex}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-contain pointer-events-none transition-all duration-150 ${
                  isProcessing ? 'opacity-60 blur-xs' : 'opacity-100'
                }`}
                style={{
                  transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`,
                }}
              />

              <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-[#4A1020]/90 text-[#E3C77E] text-[11px] font-semibold backdrop-blur-xs border border-[#C9A24B]/50">
                {hasAnyCustomization ? `Current · ${isRecoloured ? activeColorName : 'Border Edit'}` : 'Current · No Edits Yet'}
              </div>

              <div className="absolute bottom-2.5 left-2.5 right-2.5 bg-[#4A1020]/95 backdrop-blur-md px-3 py-2 rounded-xl border border-[#C9A24B]/60 shadow-sm text-left text-[#FAF5EE] pointer-events-none">
                <div className="text-[11px] font-bold text-[#E3C77E]">
                  {hasAnyCustomization ? 'Active Recoloured Version' : 'Select a Shade or Border to Inspect Diff'}
                </div>
                <div className="text-[10px] text-[#E4D3B0] truncate tabular-nums">
                  {isRecoloured ? activeColorName : currentDesign.currentColor.name}
                  {activeBorderSummary ? ` · ${activeBorderSummary}` : ' · Original Border'}
                </div>
              </div>
            </div>
          </div>
        ) : isInSplitSliderOriginalVsEdited ? (
          /* ------------------------------------------------------------- */
          /* VIEW TYPE 2B: ORIGINAL VS RECOLOURED SPLIT-PANE SLIDER        */
          /* ------------------------------------------------------------- */
          <div
            className="relative w-full h-full cursor-ew-resize overflow-hidden touch-none"
            onMouseDown={(e) => {
              setIsSlidingSplit(true);
              updateSplitFromPointer(e.clientX);
            }}
            onMouseMove={(e) => {
              if (isSlidingSplit || e.buttons === 1) {
                updateSplitFromPointer(e.clientX);
              }
            }}
            onTouchStart={(e) => {
              setIsSlidingSplit(true);
              if (e.touches[0]) updateSplitFromPointer(e.touches[0].clientX);
            }}
            onTouchMove={(e) => {
              if (e.touches[0]) updateSplitFromPointer(e.touches[0].clientX);
            }}
            onClick={(e) => updateSplitFromPointer(e.clientX)}
          >
            {/* Background Layer: Original Design */}
            <SareeImage
              src={currentDesign.originalImageUrl}
              alt="Original Saree Design"
              designName={currentDesign.title}
              colorHex={currentDesign.currentColor?.hex}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none transition-transform duration-100"
              style={{
                transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`,
              }}
            />
            <div className="absolute bottom-3.5 left-3.5 z-10 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-xs text-white text-[11px] font-semibold border border-white/20 pointer-events-none">
              Original · {currentDesign.currentColor.name}
            </div>

            {/* Foreground Layer: Current Recoloured / Border-Customized Version */}
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none"
              style={{ clipPath: `polygon(${splitPosition}% 0, 100% 0, 100% 100%, ${splitPosition}% 100%)` }}
            >
              <SareeImage
                src={displayImageUrl}
                alt="Recoloured Saree Design"
                designName={currentDesign.title}
                colorHex={currentDesign.currentColor?.hex}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-100"
                style={{
                  transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`,
                }}
              />
              <div className="absolute bottom-3.5 right-3.5 z-10 px-2.5 py-1 rounded-lg bg-[#4A1020]/92 backdrop-blur-xs text-[#E3C77E] text-[11px] font-semibold border border-[#C9A24B]/50 shadow pointer-events-none">
                {isRecoloured ? `Recoloured · ${activeColorName}` : 'Current'}
                {hasBorderCustomization && borderConfig ? ` · ${BORDER_SIZE_META[borderConfig.size].label} Border` : ''}
              </div>
            </div>

            {/* Vertical Split Divider Line & Drag Handle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#E3C77E] shadow-[0_0_10px_rgba(201,162,75,0.9)] z-20 pointer-events-none"
              style={{ left: `${splitPosition}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#4A1020] border-2 border-[#E3C77E] flex items-center justify-center text-[#E3C77E] shadow-xl text-xs font-bold">
                ⇄
              </div>
            </div>

            {!hasAnyCustomization && (
              <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-lg bg-black/70 text-[#E3C77E] text-[11px] whitespace-nowrap pointer-events-none">
                Select any fabric colour or border style to compare against Original
              </div>
            )}
          </div>
        ) : (
          /* ------------------------------------------------------------- */
          /* VIEW TYPE 2C: STANDARD ZOOMABLE SINGLE DRAPE VIEWER           */
          /* ------------------------------------------------------------- */
          <div
            className="w-full h-full flex items-center justify-center overflow-hidden transition-transform duration-100 ease-out"
            style={{
              transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`,
            }}
          >
            <SareeImage
              src={displayImageUrl}
              alt={currentDesign.title}
              designName={currentDesign.title}
              colorHex={currentDesign.currentColor?.hex}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover transition-opacity duration-200 ${
                isProcessing ? 'opacity-60 blur-xs' : 'opacity-100'
              }`}
            />
          </div>
        )}

        {/* Processing Spinner Overlay */}
        {isProcessing && (
          <div className="absolute inset-0 z-30 bg-black/20 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
            <div className="px-4 py-2 rounded-xl bg-[#4A1020]/90 text-[#E3C77E] border border-[#C9A24B] text-xs font-semibold flex items-center space-x-2 shadow-lg">
              <Sparkles className="w-4 h-4 animate-spin text-[#E3C77E]" />
              <span>Weaving Custom Colour & Border...</span>
            </div>
          </div>
        )}

        {/* Variation Navigation Chevrons (when in standard single view) */}
        {!isCompareMode && activeInspectionMode === 'off' && onPrevVariation && (
          <button
            type="button"
            onClick={onPrevVariation}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FAF5EE]/85 hover:bg-[#FAF5EE] text-[#4A1020] flex items-center justify-center shadow-md border border-[#E4D3B0] transition-transform active:scale-95"
            title="Previous Design"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {!isCompareMode && activeInspectionMode === 'off' && onNextVariation && (
          <button
            type="button"
            onClick={onNextVariation}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FAF5EE]/85 hover:bg-[#FAF5EE] text-[#4A1020] flex items-center justify-center shadow-md border border-[#E4D3B0] transition-transform active:scale-95"
            title="Next Design"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* EXPANDABLE TECHNICAL SPECIFICATION DIFFERENCE MATRIX (Gallery Compare) */}
      {isCompareMode && showSpecDiff && (
        <div className="bg-[#FAF5EE] dark:bg-[#241618] p-4 rounded-2xl border border-[#C9A24B] shadow-sm animate-fadeIn text-xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#E4D3B0] pb-2">
            <h4 className="font-serif font-bold text-[#4A1020] dark:text-[#E3C77E] flex items-center space-x-1.5">
              <SlidersHorizontal className="w-4 h-4 text-[#C9A24B]" />
              <span>Technical Specification Differences</span>
            </h4>
            <span className="text-[11px] text-[#7A6656]">Handloom Engineering Metrics</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4D3B0] text-[11px] text-[#7A6656]">
                  <th className="py-1.5 pr-2">Specification</th>
                  <th className="py-1.5 px-2 bg-[#F5EBDD]/50 font-bold text-[#4A1020]">Saree A: {designA.title}</th>
                  <th className="py-1.5 pl-2 font-bold text-[#4A1020]">Saree B: {designB.title}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4D3B0]/60 text-[11px]">
                <tr>
                  <td className="py-2 pr-2 text-[#7A6656] font-medium">Fabric Base</td>
                  <td className="py-2 px-2 font-semibold bg-[#F5EBDD]/30">{designA.fabric}</td>
                  <td className="py-2 pl-2 font-semibold">{designB.fabric}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 text-[#7A6656] font-medium">Border Weave</td>
                  <td className="py-2 px-2 bg-[#F5EBDD]/30">{designA.borderStyle}</td>
                  <td className="py-2 pl-2">{designB.borderStyle}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 text-[#7A6656] font-medium">Pallu Engineering</td>
                  <td className="py-2 px-2 bg-[#F5EBDD]/30">{designA.palluStyle}</td>
                  <td className="py-2 pl-2">{designB.palluStyle}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 text-[#7A6656] font-medium">Motifs Present</td>
                  <td className="py-2 px-2 bg-[#F5EBDD]/30">{designA.motifs.join(', ')}</td>
                  <td className="py-2 pl-2">{designB.motifs.join(', ')}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 text-[#7A6656] font-medium">Heritage Region</td>
                  <td className="py-2 px-2 bg-[#F5EBDD]/30">{designA.region}</td>
                  <td className="py-2 pl-2">{designB.region}</td>
                </tr>
                {(designA.authenticityScore > 0 || designB.authenticityScore > 0) && (
                  <tr>
                    <td className="py-2 pr-2 text-[#7A6656] font-medium">Fidelity Rating</td>
                    <td className="py-2 px-2 font-bold text-[#C9A24B] bg-[#F5EBDD]/30 tabular-nums">
                      {designA.authenticityScore > 0 ? `${designA.authenticityScore}/100` : '—'}
                    </td>
                    <td className="py-2 pl-2 font-bold text-[#C9A24B] tabular-nums">
                      {designB.authenticityScore > 0 ? `${designB.authenticityScore}/100` : '—'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Caption & Quick Utilities Bar */}
      <div className="flex flex-wrap items-center justify-between text-xs bg-[#F5EBDD] dark:bg-[#241618] p-3 rounded-xl border border-[#E4D3B0] dark:border-[#C9A24B]/30 gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <span className="font-semibold text-[#4A1020] dark:text-[#E3C77E] truncate max-w-[180px]">
            {currentDesign.title}
          </span>
          <span className="text-[#7A6656]" aria-hidden="true">·</span>
          <span className="text-[#7A6656] dark:text-[#C9B69E] truncate">
            {activeBorderSummary || currentDesign.fabric}
          </span>
        </div>

        <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
          {/* Quick Split vs Side-by-Side Inspection Toggle */}
          <button
            type="button"
            onClick={() => setInspectionMode(activeInspectionMode === 'side-by-side' ? 'off' : 'side-by-side')}
            className={`px-2.5 py-1 rounded-lg border font-medium flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0 ${
              activeInspectionMode === 'side-by-side'
                ? 'bg-[#4A1020] text-[#E3C77E] border-[#4A1020]'
                : 'bg-[#FAF5EE] dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:border-[#C9A24B]'
            }`}
            title="View Original & Recoloured side-by-side"
          >
            <Columns2 className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>Side-by-Side</span>
          </button>

          <button
            type="button"
            onClick={() => setInspectionMode(activeInspectionMode === 'split-slider' ? 'off' : 'split-slider')}
            className={`px-2.5 py-1 rounded-lg border font-medium flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0 ${
              activeInspectionMode === 'split-slider'
                ? 'bg-[#4A1020] text-[#E3C77E] border-[#4A1020]'
                : 'bg-[#FAF5EE] dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:border-[#C9A24B]'
            }`}
            title="Inspect Original vs Recoloured using Split Slider"
          >
            <SplitSquareVertical className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span>Split Slider</span>
          </button>

          {/* Explain Design Heritage */}
          {onExplainDesign && (
            <button
              type="button"
              onClick={onExplainDesign}
              className="px-2.5 py-1 rounded-lg bg-[#FAF5EE] dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] border border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:border-[#C9A24B] font-medium flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0"
              title="Learn about the heritage of these motifs and weave"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span className="hidden sm:inline">Heritage</span>
            </button>
          )}

          {/* Virtual Drape */}
          {onOpenVirtualDrape && (
            <button
              type="button"
              onClick={onOpenVirtualDrape}
              className="px-2.5 py-1 rounded-lg bg-[#FAF5EE] dark:bg-[#382325] text-[#4A1020] dark:text-[#FAF5EE] border border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:border-[#C9A24B] font-medium flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0"
              title="Preview on blouse, kurti, and 3D silhouette"
            >
              <Shirt className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span className="hidden sm:inline">Drape</span>
            </button>
          )}

          {/* Clear / Reset Button */}
          <button
            type="button"
            onClick={() => {
              setInspectionMode('off');
              onResetOriginal();
              onClear();
            }}
            className="px-2.5 py-1 rounded-lg bg-[#FAF5EE] dark:bg-[#382325] text-[#7A6656] dark:text-[#E4D3B0] border border-[#E4D3B0] dark:border-[#C9A24B]/30 hover:text-[#4A1020] hover:bg-white font-medium flex items-center space-x-1 transition-colors whitespace-nowrap shrink-0"
            title="Reset to original saree"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

    </div>
  );
};
