import React, { useState, useEffect } from 'react';
import {
  Sparkles, Send, CheckCircle2, Coins, Eye, Plus, ChevronRight, Lock, Download, Info
} from 'lucide-react';
import { CommissionDeal, User, Artisan } from '../types';
import { ApiService } from '../services/api';
import { ARTISANS } from '../data/artisans';
import { ArtisanAvatar } from './ArtisanAvatar';

interface ClientDesignerHubProps {
  currentUser: User | null;
  onRequestSignIn: () => void;
  onViewInColourStudio?: (imageUrl: string, hex: string, colorName: string) => void;
}

export const ClientDesignerHub: React.FC<ClientDesignerHubProps> = ({
  currentUser,
  onRequestSignIn,
  onViewInColourStudio,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'deals' | 'commission-form' | 'directory'>('directory');
  const [deals, setDeals] = useState<CommissionDeal[]>([]);
  const [split, setSplit] = useState({ platformPercent: 10, artisanPercent: 85, welfarePercent: 5 });
  const [notification, setNotification] = useState<string | null>(null);

  const [selectedArtisanId, setSelectedArtisanId] = useState(ARTISANS[0]?.id || 'art-1');
  const [sareeTitle, setSareeTitle] = useState('Custom Temple Motif Silk Saree');
  const [occasion, setOccasion] = useState('Wedding Reception');
  const [weaveCluster, setWeaveCluster] = useState('Kanchipuram Silk Guild');
  const [fabricGrade, setFabricGrade] = useState('Mulberry Silk');
  const [primaryHex, setPrimaryHex] = useState('#722F37');
  const [primaryColorName, setPrimaryColorName] = useState('Wine Maroon');
  const [zariType, setZariType] = useState('Tested Metallic Zari');
  const [dealAmountInr, setDealAmountInr] = useState(45000);
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 35);
    return d.toISOString().slice(0, 10);
  });
  const [clientNotes, setClientNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    const rate = await ApiService.fetchPublicCommissionRate();
    if (rate?.split) setSplit(rate.split);
    if (currentUser) {
      const data = await ApiService.fetchCommissionDeals();
      setDeals(data);
    } else {
      setDeals([]);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser?.id]);

  const showToast = (message: string) => {
    setNotification(message);
    setTimeout(() => setNotification(null), 5000);
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequestSignIn();
      return;
    }
    setIsSubmitting(true);
    const selectedArtisan = ARTISANS.find((a: Artisan) => a.id === selectedArtisanId) || ARTISANS[0];
    const res = await ApiService.createCommissionDeal({
      clientName: currentUser.name,
      clientEmail: currentUser.email,
      artisanId: selectedArtisan.id,
      artisanName: selectedArtisan.name,
      artisanRegion: `${selectedArtisan.region}, ${selectedArtisan.state}`,
      sareeTitle,
      occasion,
      weaveCluster,
      fabricGrade,
      primaryHex,
      primaryColorName,
      zariType,
      dealAmountInr,
      deliveryDate,
      clientNotes: clientNotes.trim() || 'Custom weave brief.',
      proofImageUrl: '/assets/aistudio/saree_base.jpeg',
    });
    setIsSubmitting(false);

    if (res.success) {
      showToast('Commission brief submitted and linked to your account.');
      await loadData();
      setActiveSubTab('deals');
    } else {
      showToast(res.error || 'Could not submit commission brief.');
    }
  };

  const handleDownloadSpec = (deal: CommissionDeal) => {
    const text = [
      'DIGITAL HANDLOOM DESIGN NETWORK',
      'CUSTOM COMMISSION BRIEF (ILLUSTRATIVE SPLIT)',
      `Reference: ${deal.id}`,
      `Client: ${deal.clientName}`,
      `Weaver Profile: ${deal.artisanName} (${deal.artisanRegion})`,
      `Saree: ${deal.sareeTitle}`,
      `Colour: ${deal.primaryColorName} (${deal.primaryHex})`,
      `Value: INR ${deal.dealAmountInr.toLocaleString('en-IN')}`,
      `Platform Fee (${deal.platformCommissionRate}%): INR ${deal.platformCommissionEarned.toLocaleString('en-IN')}`,
      `Weaver Share: INR ${deal.artisanPayout.toLocaleString('en-IN')}`,
      `Welfare Reserve: INR ${deal.welfareContribution.toLocaleString('en-IN')}`,
      `Status: ${deal.status}`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Commission-${deal.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedArtisan = ARTISANS.find((a) => a.id === selectedArtisanId) || ARTISANS[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#380C16] text-[#E3C77E] px-5 py-3 rounded-xl border border-[#C9A24B] shadow-2xl flex items-center gap-2 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-[#C9A24B] shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Hero */}
      <div className="rounded-2xl bg-gradient-to-br from-[#3B0D11] via-[#4A1020] to-[#25070B] p-6 sm:p-8 border border-[#C9A24B]/40 shadow-xl text-[#FAF5EE] space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#380C16] text-[#E3C77E] text-xs font-semibold border border-[#C9A24B]/30">
          <Sparkles className="w-3.5 h-3.5 text-[#C9A24B]" />
          <span>Custom Saree Briefs</span>
        </div>
        <h1 className="font-serif text-2xl sm:text-4xl font-bold text-[#FAF5EE]">
          Client &amp; Designer Connection
        </h1>
        <p className="text-xs sm:text-sm text-[#E4D3B0] max-w-2xl leading-relaxed">
          Browse illustrative regional weaver profiles and submit custom saree specifications. Signed-in users see only their own briefs; administrators manage approvals and commission tracking.
        </p>

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('directory')}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              activeSubTab === 'directory' ? 'bg-[#E3C77E] text-[#380C16]' : 'bg-[#380C16] text-[#FAF5EE] border border-[#C9A24B]/40'
            }`}
          >
            Weaver Profiles ({ARTISANS.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('deals')}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              activeSubTab === 'deals' ? 'bg-[#E3C77E] text-[#380C16]' : 'bg-[#380C16] text-[#FAF5EE] border border-[#C9A24B]/40'
            }`}
          >
            My Briefs ({deals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('commission-form')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
              activeSubTab === 'commission-form' ? 'bg-[#E3C77E] text-[#380C16]' : 'bg-[#380C16] text-[#FAF5EE] border border-[#C9A24B]/40'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Brief</span>
          </button>
        </div>
      </div>

      {/* DIRECTORY */}
      {activeSubTab === 'directory' && (
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>Profiles below are illustrative regional templates. No unverified ratings or earnings are shown.</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ARTISANS.map((artisan) => (
              <div key={artisan.id} className="bg-[#FAF5EE] rounded-2xl border border-[#C9A24B]/40 p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <ArtisanAvatar name={artisan.name} size="lg" />
                    <div className="min-w-0">
                      <h2 className="font-serif text-base font-bold text-[#4A1020] truncate">{artisan.name}</h2>
                      <p className="text-xs text-[#9A7422] font-semibold">{artisan.region}, {artisan.state}</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#4A3B31] leading-relaxed">{artisan.bio}</p>
                  <div className="text-[11px] text-[#4A1020] font-semibold bg-[#FAF0E1] p-2 rounded-lg border border-[#E4D3B0]">
                    {artisan.specialization}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedArtisanId(artisan.id);
                    setWeaveCluster(`${artisan.region} Handloom Cluster`);
                    setActiveSubTab('commission-form');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>Start Brief</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MY BRIEFS (strictly gated behind login) */}
      {activeSubTab === 'deals' && (
        !currentUser ? (
          <div className="bg-[#FAF5EE] rounded-2xl border border-[#E4D3B0] p-10 text-center space-y-3">
            <Lock className="w-9 h-9 text-[#C9A24B] mx-auto" />
            <h2 className="font-serif text-xl font-bold text-[#4A1020]">Sign in to view your briefs</h2>
            <p className="text-xs text-[#7A6656] max-w-md mx-auto">
              For privacy, commission records and contact emails are never shown to logged-out visitors.
            </p>
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-5 py-2.5 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold cursor-pointer"
            >
              Sign In
            </button>
          </div>
        ) : deals.length === 0 ? (
          <div className="bg-[#FAF5EE] rounded-2xl border border-[#E4D3B0] p-10 text-center space-y-3">
            <Coins className="w-10 h-10 text-[#C9A24B] mx-auto opacity-70" />
            <h2 className="font-serif text-lg font-bold text-[#4A1020]">No briefs submitted yet</h2>
            <button
              type="button"
              onClick={() => setActiveSubTab('commission-form')}
              className="px-5 py-2.5 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold cursor-pointer"
            >
              Create Custom Brief
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {deals.map((deal) => (
              <div key={deal.id} className="bg-[#FAF5EE] rounded-2xl border border-[#C9A24B]/40 overflow-hidden shadow-sm">
                <div className="p-4 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-[#E3C77E]">{deal.id}</span>
                    <h3 className="font-serif text-base font-bold">{deal.sareeTitle}</h3>
                  </div>
                  <div className="text-right">
                    <div className="font-serif font-bold text-[#E3C77E]">₹{deal.dealAmountInr.toLocaleString('en-IN')}</div>
                    <div className="text-[10px] text-[#E4D3B0]/80">{deal.status}</div>
                  </div>
                </div>
                <div className="p-4 space-y-2 text-xs text-[#4A3B31]">
                  <p><strong>Weaver Profile:</strong> {deal.artisanName} ({deal.artisanRegion})</p>
                  <p><strong>Colour:</strong> {deal.primaryColorName} ({deal.primaryHex})</p>
                  <p><strong>Illustrative Split:</strong> {deal.platformCommissionRate}% Platform Fee (₹{deal.platformCommissionEarned.toLocaleString('en-IN')}) · Weaver ₹{deal.artisanPayout.toLocaleString('en-IN')}</p>
                  <div className="flex gap-2 pt-2">
                    {onViewInColourStudio && (
                      <button
                        type="button"
                        onClick={() => onViewInColourStudio(deal.proofImageUrl || '/assets/aistudio/saree_base.jpeg', deal.primaryHex, deal.primaryColorName)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#C9A24B] text-[#4A1020] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#C9A24B]" />
                        Preview
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadSpec(deal)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#C9A24B] text-[#4A1020] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C9A24B]" />
                      Download Brief
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* NEW BRIEF FORM */}
      {activeSubTab === 'commission-form' && (
        <div className="bg-[#FAF5EE] rounded-2xl border border-[#C9A24B]/50 p-5 sm:p-8 max-w-3xl mx-auto space-y-5">
          <h2 className="font-serif text-xl font-bold text-[#4A1020]">Submit Custom Saree Brief</h2>
          {!currentUser && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-2">
              <span>Please sign in to submit and track your commission brief.</span>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="px-3 py-1 rounded-lg bg-[#4A1020] text-[#E3C77E] font-bold cursor-pointer shrink-0"
              >
                Sign In
              </button>
            </div>
          )}

          <form onSubmit={handleCreateDeal} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[#4A1020] mb-1">Weaver Profile</label>
              <select
                value={selectedArtisanId}
                onChange={(e) => setSelectedArtisanId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#D4C3A3] bg-white text-[#2B1A14]"
              >
                {ARTISANS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {a.region}, {a.state}
                  </option>
                ))}
              </select>
              <div className="mt-2 p-3 rounded-xl bg-white border border-[#E4D3B0] flex items-center gap-3">
                <ArtisanAvatar name={selectedArtisan.name} size="md" />
                <div>
                  <div className="font-bold text-[#4A1020]">{selectedArtisan.name}</div>
                  <div className="text-[#7A6656]">{selectedArtisan.specialization}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#4A1020] mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={sareeTitle}
                  onChange={(e) => setSareeTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-[#2B1A14]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#4A1020] mb-1">Occasion</label>
                <input
                  type="text"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-[#2B1A14]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#4A1020] mb-1">Fabric Grade</label>
                <input
                  type="text"
                  value={fabricGrade}
                  onChange={(e) => setFabricGrade(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-[#2B1A14]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#4A1020] mb-1">Zari Preference</label>
                <input
                  type="text"
                  value={zariType}
                  onChange={(e) => setZariType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white text-[#2B1A14]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="font-bold text-[#4A1020]">Colour:</label>
              <input
                type="color"
                value={primaryHex}
                onChange={(e) => setPrimaryHex(e.target.value.toUpperCase())}
                className="w-9 h-9 rounded border border-[#C9A24B] cursor-pointer"
              />
              <input
                type="text"
                value={primaryHex}
                onChange={(e) => setPrimaryHex(e.target.value)}
                className="w-24 px-2 py-1.5 rounded-lg border border-[#D4C3A3] bg-white font-mono"
              />
              <input
                type="text"
                value={primaryColorName}
                onChange={(e) => setPrimaryColorName(e.target.value)}
                className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-[#D4C3A3] bg-white"
              />
            </div>

            <div className="bg-[#FAF0E1] p-4 rounded-xl border border-[#C9A24B]/40 space-y-2">
              <div className="flex justify-between font-bold text-[#4A1020]">
                <span>Estimated Budget</span>
                <span>₹{dealAmountInr.toLocaleString('en-IN')}</span>
              </div>
              <input
                type="range"
                min={15000}
                max={180000}
                step={5000}
                value={dealAmountInr}
                onChange={(e) => setDealAmountInr(Number(e.target.value))}
                className="w-full accent-[#4A1020]"
              />
              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="bg-white p-2 rounded-lg border border-[#E4D3B0]">
                  <div className="text-[#7A6656]">Weaver ({split.artisanPercent}%)</div>
                  <div className="font-bold text-emerald-800">₹{Math.round(dealAmountInr * split.artisanPercent / 100).toLocaleString('en-IN')}</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-[#E4D3B0]">
                  <div className="text-[#7A6656]">Platform ({split.platformPercent}%)</div>
                  <div className="font-bold text-[#4A1020]">₹{Math.round(dealAmountInr * split.platformPercent / 100).toLocaleString('en-IN')}</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-[#E4D3B0]">
                  <div className="text-[#7A6656]">Welfare ({split.welfarePercent}%)</div>
                  <div className="font-bold text-amber-800">₹{Math.round(dealAmountInr * split.welfarePercent / 100).toLocaleString('en-IN')}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#4A1020] mb-1">Target Date</label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#4A1020] mb-1">Notes</label>
              <textarea
                rows={3}
                value={clientNotes}
                onChange={(e) => setClientNotes(e.target.value)}
                placeholder="Describe border width, motif spacing, or blouse pairing..."
                className="w-full px-3 py-2 rounded-xl border border-[#D4C3A3] bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-[#4A1020] text-[#E3C77E] font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting...' : 'Submit Brief'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
