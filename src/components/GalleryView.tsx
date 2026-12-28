import React, { useState } from 'react';
import { Image as ImageIcon, Search, Filter, Heart, Trash2, Copy, Download, Award, Eye, FileDown, Sparkles, AlertCircle } from 'lucide-react';
import { SareeDesign } from '../types';
import { exportDesignSheetPdf } from '../services/pdf';
import { SareeImage } from './SareeImage';

interface GalleryViewProps {
  designs: SareeDesign[];
  onSelectDesign: (design: SareeDesign) => void;
  onDeleteDesign: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSearchLog: (query: string) => void;
  onGenerateFromSearch: (searchQuery: string) => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  designs,
  onSelectDesign,
  onDeleteDesign,
  onToggleFavorite,
  onSearchLog,
  onGenerateFromSearch,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFabric, setSelectedFabric] = useState('All');
  const [selectedColor, setSelectedColor] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'score' | 'title'>('recent');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearchLog(searchQuery.trim());
    }
  };

  const filteredDesigns = designs.filter((d) => {
    if (onlyFavorites && !d.isFavorite) return false;
    if (selectedFabric !== 'All' && d.fabric !== selectedFabric) return false;
    if (selectedColor !== 'All' && d.currentColor?.name !== selectedColor) return false;
    if (selectedRegion !== 'All' && d.region !== selectedRegion) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (d.title || '').toLowerCase().includes(q);
      const matchPrompt = (d.prompt || '').toLowerCase().includes(q);
      const matchFabric = (d.fabric || '').toLowerCase().includes(q);
      const matchColor = (d.currentColor?.name || '').toLowerCase().includes(q);
      return matchTitle || matchPrompt || matchFabric || matchColor;
    }
    return true;
  }).sort((a, b) => {
    if (sortBy === 'score') return (b.authenticityScore || 0) - (a.authenticityScore || 0);
    if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
    return (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn select-none">
      
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E4D3B0]">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#4A1020] flex items-center space-x-3">
            <ImageIcon className="w-8 h-8 text-[#C9A24B]" />
            <span>Traditional Saree Design Gallery</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#7A6656] mt-1">
            Browse, search, delete, and manage user-created designs and regional starter collections.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="text-xs font-semibold text-[#4A1020] bg-[#F5EBDD] px-3.5 py-1.5 rounded-xl border border-[#E4D3B0]">
            Total Designs: {designs.length}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#F5EBDD] p-4 rounded-2xl border border-[#E4D3B0] shadow-sm space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Search design or cloth (e.g., Kanjeevaram royal blue, Mysore crepe lotus, Ilkal red border, Chanderi sheer)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 text-xs bg-[#FAF5EE] border border-[#E4D3B0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C9A24B]"
            />
            <Search className="w-4 h-4 text-[#7A6656] absolute left-3 top-3" />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#4A1020] text-[#E3C77E] text-xs font-bold rounded-xl hover:bg-[#551325]"
          >
            Search
          </button>
        </form>

        {/* Real-time Search Generation Banner */}
        {searchQuery.trim() && (
          <div className="p-3 bg-[#FAF5EE] rounded-xl border border-[#C9A24B] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-bold text-[#4A1020] flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>Looking for &ldquo;{searchQuery}&rdquo;?</span>
              </span>
              <p className="text-[11px] text-[#7A6656] mt-0.5">
                Weave a brand-new digital handloom saree design in real time based on your query.
              </p>
            </div>

            <button
              onClick={() => onGenerateFromSearch(searchQuery.trim())}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#E3C77E] text-[#4A1020] text-xs font-bold hover:opacity-95 shadow flex items-center space-x-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Design in Real-Time</span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-[#7A6656] font-semibold flex items-center space-x-1">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </span>

          {/* Fabric Filter */}
          <select
            value={selectedFabric}
            onChange={(e) => setSelectedFabric(e.target.value)}
            className="bg-[#FAF5EE] border border-[#E4D3B0] rounded-lg px-2.5 py-1 text-xs"
          >
            <option value="All">All Fabrics</option>
            <option value="Mysore Silk">Mysore Silk</option>
            <option value="Ilkal Silk-Cotton">Ilkal Silk-Cotton</option>
            <option value="Kanjeevaram">Kanjeevaram</option>
            <option value="Chanderi">Chanderi</option>
            <option value="Pochampally Ikat">Pochampally Ikat</option>
            <option value="Banarasi Katan Silk">Banarasi Katan Silk</option>
          </select>

          {/* Color Filter */}
          <select
            value={selectedColor}
            onChange={(e) => setSelectedColor(e.target.value)}
            className="bg-[#FAF5EE] border border-[#E4D3B0] rounded-lg px-2.5 py-1 text-xs"
          >
            <option value="All">All Colours</option>
            <option value="Wine">Wine</option>
            <option value="Royal Blue">Royal Blue</option>
            <option value="Emerald Green">Emerald Green</option>
            <option value="Purple">Purple</option>
            <option value="Pink">Pink</option>
            <option value="Mustard">Mustard</option>
            <option value="Black">Black</option>
            <option value="Cream">Cream</option>
          </select>

          {/* Sort By */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="bg-[#FAF5EE] border border-[#E4D3B0] rounded-lg px-2.5 py-1 text-xs"
          >
            <option value="recent">Sort: Most Recent</option>
            <option value="score">Sort: Highest Fidelity Score</option>
            <option value="title">Sort: Alphabetical</option>
          </select>

          {/* Only Favorites */}
          <button
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-colors ${
              onlyFavorites
                ? 'bg-[#4A1020] text-[#E3C77E]'
                : 'bg-[#FAF5EE] text-[#4A1020] border border-[#E4D3B0]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-[#E3C77E]' : ''}`} />
            <span>Favorites Only</span>
          </button>
        </div>
      </div>

      {/* Designs Grid */}
      {filteredDesigns.length === 0 ? (
        <div className="bg-[#F5EBDD] rounded-2xl p-10 text-center border border-[#E4D3B0] space-y-4">
          <p className="font-serif text-lg font-bold text-[#4A1020]">No Matching Designs Found for &ldquo;{searchQuery}&rdquo;</p>
          <p className="text-xs text-[#7A6656] max-w-md mx-auto">
            You can generate a custom design right now with AI based on this search query!
          </p>
          {searchQuery.trim() && (
            <button
              onClick={() => onGenerateFromSearch(searchQuery.trim())}
              className="px-6 py-2.5 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold hover:bg-[#551325] inline-flex items-center space-x-2 shadow"
            >
              <Sparkles className="w-4 h-4 text-[#C9A24B]" />
              <span>Weave &ldquo;{searchQuery}&rdquo; Saree Now</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredDesigns.map((design) => (
            <div
              key={design.id}
              className="bg-[#F5EBDD] rounded-2xl overflow-hidden border border-[#E4D3B0] shadow-sm flex flex-col group hover:border-[#C9A24B] transition-all duration-200"
            >
              {/* Image Preview with Hover Overlay */}
              <div 
                onClick={() => onSelectDesign(design)}
                className="relative aspect-[3/4] w-full bg-[#EFE6D8] overflow-hidden cursor-pointer"
              >
                <SareeImage
                  src={design.currentImageUrl || design.originalImageUrl}
                  alt={design.title}
                  designName={design.title}
                  colorHex={design.currentColor?.hex}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />

                {/* Color Dot & Score badge */}
                <div className="absolute top-2.5 left-2.5 flex items-center space-x-1.5">
                  <div
                    className="w-4 h-4 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: design.currentColor.hex }}
                    title={design.currentColor.name}
                  />
                  <span className="px-2 py-0.5 rounded-full bg-[#4A1020]/80 text-[#E3C77E] text-[10px] font-bold">
                    {design.currentColor.name}
                  </span>
                </div>

                {design.authenticityScore > 0 && (
                  <div className="absolute top-2.5 right-2.5 bg-white/90 text-[#4A1020] px-2 py-0.5 rounded-full text-[10px] font-bold shadow-sm flex items-center space-x-1">
                    <Award className="w-3 h-3 text-[#C9A24B]" />
                    <span>{design.authenticityScore}</span>
                  </div>
                )}

                {/* Favorite Heart on Image */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(design.id);
                  }}
                  className="absolute bottom-2.5 right-2.5 p-1.5 rounded-full bg-white/80 hover:bg-white text-red-600 shadow"
                  title="Favorite"
                >
                  <Heart className={`w-4 h-4 ${design.isFavorite ? 'fill-red-600' : ''}`} />
                </button>
              </div>

              {/* Details and Actions */}
              <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                <div>
                  <h4 
                    onClick={() => onSelectDesign(design)}
                    className="font-serif text-sm font-bold text-[#4A1020] truncate cursor-pointer hover:text-[#6B1A2F]"
                  >
                    {design.title}
                  </h4>
                  <p className="text-[11px] text-[#7A6656]">{design.fabric} &bull; {design.region}</p>
                </div>

                <div className="pt-2 border-t border-[#E4D3B0] flex items-center justify-between">
                  <button
                    onClick={() => onSelectDesign(design)}
                    className="px-2.5 py-1 rounded-lg bg-[#4A1020] text-[#E3C77E] text-[11px] font-bold hover:bg-[#551325]"
                  >
                    Open in Studio
                  </button>

                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => exportDesignSheetPdf(design)}
                      className="p-1.5 rounded-lg bg-[#FAF5EE] border border-[#E4D3B0] text-[#7A6656] hover:text-[#4A1020] hover:border-[#C9A24B]"
                      title="Export PDF Design Sheet"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                    </button>
                    
                    {/* Explicit Delete Button */}
                    <button
                      type="button"
                      onClick={() => onDeleteDesign(design.id)}
                      className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                      title="Delete from Gallery"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
