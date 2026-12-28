import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, ArrowRight, Trash2, Sparkles, Search } from 'lucide-react';
import { SareeDesign } from '../types';
import { SareeImage } from './SareeImage';

interface GalleryStripProps {
  designs: SareeDesign[];
  selectedDesignId: string;
  onSelectDesign: (design: SareeDesign) => void;
  onViewAll: () => void;
  onDeleteDesign?: (id: string) => void;
  onGenerateFromSearch?: (query: string) => void;
}

export const GalleryStrip: React.FC<GalleryStripProps> = ({
  designs,
  selectedDesignId,
  onSelectDesign,
  onViewAll,
  onDeleteDesign,
  onGenerateFromSearch,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [stripSearch, setStripSearch] = useState('');

  const scrollLeft = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: -260, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: 260, behavior: 'smooth' });
    }
  };

  const handleSearchGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (stripSearch.trim() && onGenerateFromSearch) {
      onGenerateFromSearch(stripSearch.trim());
      setStripSearch('');
    }
  };

  return (
    <div className="bg-[#FAF5EE] rounded-2xl p-4 border border-[#E4D3B0] shadow-sm select-none space-y-3">
      
      {/* Title & View All Header matching Mockup */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-1">
        <div className="flex items-center space-x-2">
          <ImageIcon className="w-4 h-4 text-[#C9A24B]" />
          <div>
            <h3 className="font-serif text-sm font-bold text-[#4A1020]">
              Gallery
            </h3>
            <p className="text-[11px] text-[#7A6656]">
              View your created designs ({designs.length} available)
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Quick AI Search & Generate input */}
          {onGenerateFromSearch && (
            <form onSubmit={handleSearchGenerate} className="flex items-center space-x-1">
              <div className="relative">
                <input
                  type="text"
                  value={stripSearch}
                  onChange={(e) => setStripSearch(e.target.value)}
                  placeholder="Search design to generate..."
                  className="bg-white border border-[#E4D3B0] rounded-lg pl-7 pr-2 py-1 text-xs text-[#2B1A14] w-44 sm:w-56 focus:outline-none focus:ring-1 focus:ring-[#C9A24B]"
                />
                <Search className="w-3.5 h-3.5 text-[#7A6656] absolute left-2 top-2" />
              </div>
              <button
                type="submit"
                disabled={!stripSearch.trim()}
                className="px-2.5 py-1 bg-[#4A1020] text-[#E3C77E] rounded-lg text-xs font-semibold hover:bg-[#551325] disabled:opacity-50 flex items-center space-x-1"
                title="Generate new saree from search query in real-time"
              >
                <Sparkles className="w-3 h-3" />
                <span>Weave</span>
              </button>
            </form>
          )}

          <button
            onClick={onViewAll}
            className="text-xs font-semibold text-[#4A1020] hover:text-[#6B1A2F] flex items-center space-x-1 pl-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          {/* Left/Right Arrows */}
          <div className="flex items-center space-x-1">
            <button
              onClick={scrollLeft}
              className="p-1 rounded-md bg-white border border-[#E4D3B0] text-[#4A1020] hover:bg-[#FAF5EE]"
              title="Scroll Left"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={scrollRight}
              className="p-1 rounded-md bg-white border border-[#E4D3B0] text-[#4A1020] hover:bg-[#FAF5EE]"
              title="Scroll Right"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Scrolling Strip */}
      <div
        ref={scrollContainerRef}
        className="flex items-center space-x-3 overflow-x-auto py-1 scroll-smooth"
        style={{ scrollbarWidth: 'thin' }}
      >
        {designs.map((design) => {
          const isSelected = design.id === selectedDesignId;
          return (
            <div
              key={design.id}
              onClick={() => onSelectDesign(design)}
              className={`relative flex-shrink-0 w-28 sm:w-32 group cursor-pointer rounded-xl overflow-hidden border-2 transition-all duration-200 transform hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[#C9A24B] ring-2 ring-[#4A1020] shadow-md scale-[1.02]'
                  : 'border-[#E4D3B0] bg-[#FAF5EE] hover:border-[#C9A24B]'
              }`}
            >
              {/* Prominent Delete Button */}
              {onDeleteDesign && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteDesign(design.id);
                  }}
                  className="absolute top-1 right-1 z-20 w-6 h-6 rounded-full bg-red-600/90 hover:bg-red-700 text-white flex items-center justify-center shadow-md transition-all hover:scale-110 cursor-pointer"
                  title="Remove from Gallery"
                >
                  <Trash2 className="w-3.5 h-3.5 stroke-[2.2]" />
                </button>
              )}

              {/* Thumbnail Image */}
              <div className="relative aspect-[3/4] w-full bg-[#EFE6D8] overflow-hidden">
                <SareeImage
                  src={design.currentImageUrl || design.originalImageUrl}
                  alt={design.title}
                  designName={design.title}
                  colorHex={design.currentColor?.hex}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />

                {/* Color Dot Badge */}
                <div 
                  className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full border border-white shadow-sm"
                  style={{ backgroundColor: design.currentColor.hex }}
                  title={design.currentColor.name}
                />

                {/* Active Indicator Badge */}
                {isSelected && (
                  <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#4A1020]/90 text-[#E3C77E] text-[9px] font-bold">
                    Active
                  </div>
                )}
              </div>

              {/* Title and Fabric info */}
              <div className="p-2 bg-white">
                <p className="text-[11px] font-bold text-[#4A1020] truncate">
                  {design.currentColor.name}
                </p>
                <p className="text-[10px] text-[#7A6656] truncate">
                  {design.fabric}
                </p>
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
};
