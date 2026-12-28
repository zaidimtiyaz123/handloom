import React, { useState } from 'react';
import { Sparkles, Palette, ShieldCheck, Heart, ArrowRight, CheckCircle2, Mail, Landmark } from 'lucide-react';

interface FooterProps {
  onNavigate?: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const nav = (tab: string) => {
    if (onNavigate) {
      onNavigate(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim() && email.includes('@')) {
      setSubscribed(true);
      setEmail('');
      setTimeout(() => setSubscribed(false), 5000);
    }
  };

  return (
    <footer className="mt-16 bg-[#380C16] text-[#FAF5EE] border-t border-[#C9A24B]/30">
      {/* Decorative Golden Temple Line */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#C9A24B] via-[#E3C77E] to-[#C9A24B] opacity-90" />

      {/* Capabilities Strip — Honest copy */}
      <div className="border-b border-[#C9A24B]/20 bg-[#2A0910]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-[#4A1020] text-[#E3C77E] flex items-center justify-center border border-[#C9A24B]/30 flex-shrink-0">
                <Sparkles className="w-4 h-4 text-[#C9A24B]" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#E3C77E]">Design Synthesis</p>
                <p className="text-[10px] text-[#E4D3B0]/70">Server-side generation studio</p>
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-[#4A1020] text-[#E3C77E] flex items-center justify-center border border-[#C9A24B]/30 flex-shrink-0">
                <Palette className="w-4 h-4 text-[#C9A24B]" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#E3C77E]">Live Colour Studio</p>
                <p className="text-[10px] text-[#E4D3B0]/70">In-browser canvas recolouring</p>
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-[#4A1020] text-[#E3C77E] flex items-center justify-center border border-[#C9A24B]/30 flex-shrink-0">
                <ShieldCheck className="w-4 h-4 text-[#C9A24B]" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#E3C77E]">Registry Lookup</p>
                <p className="text-[10px] text-[#E4D3B0]/70">Database-backed QR verification</p>
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-[#4A1020] text-[#E3C77E] flex items-center justify-center border border-[#C9A24B]/30 flex-shrink-0">
                <Heart className="w-4 h-4 text-[#C9A24B]" />
              </div>
              <div>
                <p className="text-xs font-bold text-[#E3C77E]">Transparent Splits</p>
                <p className="text-[10px] text-[#E4D3B0]/70">Configurable commission model</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links & Newsletter */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Column 1: Brand & Mission */}
          <div className="sm:col-span-2 space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full border border-[#C9A24B] bg-[#4A1020] flex items-center justify-center p-2 shadow-inner">
                <Landmark className="w-5 h-5 text-[#E3C77E]" />
              </div>
              <h3 className="font-serif text-lg font-bold text-[#FAF5EE] tracking-wide">
                Digital Handloom Design Network
              </h3>
            </div>

            <p className="text-xs text-[#E4D3B0]/80 leading-relaxed max-w-sm">
              A collaborative design workspace for exploring colourways, borders, and traditional motifs inspired by Indian handloom weaving clusters.
            </p>

            {/* Newsletter */}
            <div className="pt-2">
              <p className="text-xs font-bold text-[#E3C77E] mb-2 flex items-center space-x-1">
                <Mail className="w-3.5 h-3.5" />
                <span>Newsletter (Local Preview)</span>
              </p>
              {subscribed ? (
                <div className="p-2.5 rounded-xl bg-[#2F7D4F]/30 border border-[#2F7D4F] text-[#FAF5EE] text-xs flex items-center space-x-1.5 max-w-sm">
                  <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                  <span>Thank you — email dispatch is not active in this demo yet.</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex items-center max-w-sm">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="flex-1 min-w-0 bg-[#2A0910] border border-[#C9A24B]/40 rounded-l-xl px-3 py-2 text-xs text-[#FAF5EE] placeholder-[#E4D3B0]/40 focus:outline-none focus:ring-1 focus:ring-[#C9A24B]"
                    required
                  />
                  <button
                    type="submit"
                    className="bg-[#C9A24B] hover:bg-[#E3C77E] text-[#4A1020] font-bold px-3.5 py-2 rounded-r-xl text-xs flex items-center space-x-1 transition-colors cursor-pointer shrink-0"
                  >
                    <span>Notify</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Column 2: Weaving Clusters */}
          <div className="space-y-3">
            <h4 className="font-serif text-xs font-bold text-[#E3C77E] uppercase tracking-wider">
              Weaving Clusters
            </h4>
            <ul className="space-y-2 text-xs text-[#E4D3B0]/80 font-medium">
              {[
                'Mysore Silk Crepe (Karnataka)',
                'Kanjeevaram Korvai (Tamil Nadu)',
                'Ilkal Tope Teni (Bagalkot)',
                'Banarasi Kadhwa (Varanasi)',
                'Pochampally Double Ikat',
                'Paithani (Maharashtra)',
              ].map((label) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => nav('marketplace')}
                    className="hover:text-[#E3C77E] transition-colors text-left cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Design Tools */}
          <div className="space-y-3">
            <h4 className="font-serif text-xs font-bold text-[#E3C77E] uppercase tracking-wider">
              Design Tools
            </h4>
            <ul className="space-y-2 text-xs text-[#E4D3B0]/80 font-medium">
              {[
                { label: 'AI Saree Generator', tab: 'home' },
                { label: 'Colour Studio', tab: 'colour-studio' },
                { label: 'Side-by-Side Saree Compare', tab: 'compare' },
                { label: 'Traditional Motifs Library', tab: 'motifs' },
                { label: 'QR Registry Verification', tab: 'verification' },
                { label: 'Weaving Cost Estimator', tab: 'cost-estimator' },
                { label: 'Weaver Stories & Directory', tab: 'artisans' },
                { label: 'Sample Catalog Marketplace', tab: 'marketplace' },
              ].map((item) => (
                <li key={item.tab}>
                  <button
                    type="button"
                    onClick={() => nav(item.tab)}
                    className="hover:text-[#E3C77E] transition-colors text-left cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Policies & Scope */}
          <div className="space-y-3">
            <h4 className="font-serif text-xs font-bold text-[#E3C77E] uppercase tracking-wider">
              Standards & Policies
            </h4>
            <ul className="space-y-2 text-xs text-[#E4D3B0]/80 font-medium">
              {[
                { label: 'Artisan Charter', tab: 'charter' },
                { label: 'Fair-Trade Policy', tab: 'fair-trade' },
                { label: 'Silk Mark Guidelines', tab: 'silk-mark' },
                { label: 'Privacy & Terms', tab: 'privacy' },
                { label: 'About This Project', tab: 'about' },
              ].map((item) => (
                <li key={item.tab}>
                  <button
                    type="button"
                    onClick={() => nav(item.tab)}
                    className="hover:text-[#E3C77E] transition-colors text-left cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-[10px] text-[#E4D3B0]/60 leading-relaxed pt-1">
              Not affiliated with Silk Mark India or the GI Registry. Verify physical garments using official government tags.
            </p>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-6 border-t border-[#C9A24B]/20 flex flex-col sm:flex-row items-center justify-between text-xs text-[#E4D3B0]/70 gap-3">
          <p className="text-center sm:text-left">
            &copy; 2026 Digital Handloom Design Network.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
            <button type="button" onClick={() => nav('charter')} className="hover:text-[#E3C77E] cursor-pointer">
              Artisan Charter
            </button>
            <span>&bull;</span>
            <button type="button" onClick={() => nav('fair-trade')} className="hover:text-[#E3C77E] cursor-pointer">
              Fair-Trade Policy
            </button>
            <span>&bull;</span>
            <button type="button" onClick={() => nav('silk-mark')} className="hover:text-[#E3C77E] cursor-pointer">
              Silk Mark Guidelines
            </button>
            <span>&bull;</span>
            <button type="button" onClick={() => nav('privacy')} className="hover:text-[#E3C77E] cursor-pointer">
              Privacy & Terms
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
