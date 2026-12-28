import React, { useState } from 'react';
import { Users, MapPin, Building, MessageSquare, Send, Info } from 'lucide-react';
import { SAMPLE_ARTISANS } from '../data/artisans';
import { Artisan, User } from '../types';
import { ArtisanAvatar } from './ArtisanAvatar';

interface ArtisansViewProps {
  currentUser: User | null;
}

interface CommentThread {
  id: string;
  artisanName: string;
  userName: string;
  userRole: string;
  message: string;
  timestamp: string;
}

export const ArtisansView: React.FC<ArtisansViewProps> = ({ currentUser }) => {
  const [selectedArtisan, setSelectedArtisan] = useState<Artisan>(SAMPLE_ARTISANS[0]);
  const [threads, setThreads] = useState<CommentThread[]>([]);
  const [newComment, setNewComment] = useState('');

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const thread: CommentThread = {
      id: 'th-' + Date.now(),
      artisanName: selectedArtisan.name,
      userName: currentUser?.name || 'Local Visitor',
      userRole: currentUser?.role || 'Guest',
      message: newComment.trim(),
      timestamp: new Date().toLocaleTimeString(),
    };

    setThreads((prev) => [thread, ...prev]);
    setNewComment('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Title */}
      <div className="pb-4 border-b border-[#E4D3B0]">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#4A1020] flex items-center gap-3">
          <Users className="w-7 h-7 sm:w-8 sm:h-8 text-[#C9A24B] shrink-0" />
          <span>Weaver Stories &amp; Regional Profiles</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#7A6656] mt-1">
          Explore weaving lineages across India&apos;s regional handloom clusters.
        </p>
      </div>

      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          <strong>Illustrative Profiles:</strong> Entries below represent regional handloom craft traditions for design context. Ratings, earnings, and live endorsements are omitted unless backed by verified cooperative records.
        </span>
      </div>

      {/* Grid of profiles with monogram avatars (zero broken external photos) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {SAMPLE_ARTISANS.map((artisan) => {
          const isSelected = selectedArtisan.id === artisan.id;
          return (
            <div
              key={artisan.id}
              onClick={() => setSelectedArtisan(artisan)}
              className={`bg-[#F5EBDD] rounded-2xl p-5 border cursor-pointer transition-all duration-200 ${
                isSelected
                  ? 'border-[#C9A24B] ring-2 ring-[#4A1020] shadow-md'
                  : 'border-[#E4D3B0] hover:border-[#C9A24B] shadow-sm'
              }`}
            >
              <div className="flex items-start space-x-3.5">
                <ArtisanAvatar name={artisan.name} size="lg" />
                <div className="flex-1 min-w-0">
                  <h2 className="font-serif text-base font-bold text-[#4A1020]">
                    {artisan.name}
                  </h2>
                  <p className="text-xs text-[#9A7422] font-semibold flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>{artisan.region}, {artisan.state}</span>
                  </p>
                  <p className="text-[11px] text-[#7A6656] mt-1">
                    {artisan.experienceYears} yrs craft lineage (illustrative)
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E4D3B0]/60 text-xs space-y-1.5 text-[#4A3B31]">
                <p className="font-semibold text-[#4A1020]">Specialisation:</p>
                <p>{artisan.specialization}</p>
                <p className="text-[11px] text-[#7A6656] flex items-center gap-1">
                  <Building className="w-3 h-3 text-[#C9A24B] shrink-0" />
                  <span>{artisan.cooperative}</span>
                </p>
                <p className="text-[11px] text-[#4A3B31] pt-1 leading-relaxed">{artisan.bio}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Local Notes Board */}
      <div className="bg-[#F5EBDD] rounded-2xl p-5 sm:p-6 border border-[#E4D3B0] shadow-sm space-y-4">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#4A1020] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#C9A24B]" />
            <span>Session Notes &bull; {selectedArtisan.name}</span>
          </h2>
          <p className="text-xs text-[#7A6656]">
            Draft local design notes for this weaving style (stored in this browser session only).
          </p>
        </div>

        <form onSubmit={handlePostComment} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={`Add a note about ${selectedArtisan.region} borders or motifs...`}
            className="flex-1 p-3 text-xs bg-white border border-[#E4D3B0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C9A24B]"
          />
          <button
            type="submit"
            className="px-5 py-3 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#551325] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Add Note</span>
          </button>
        </form>

        {threads.length > 0 && (
          <div className="space-y-2">
            {threads.map((th) => (
              <div key={th.id} className="p-3.5 rounded-xl bg-white border border-[#E4D3B0] text-xs space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#4A1020]">{th.userName}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#FAF5EE] border border-[#E4D3B0] text-[#7A6656] font-semibold">
                    {th.userRole}
                  </span>
                  <span className="text-[11px] text-[#7A6656]">{th.timestamp}</span>
                </div>
                <p className="text-[#4A3B31]">{th.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
