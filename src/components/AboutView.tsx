import React from 'react';
import { Sparkles, Palette, ShieldCheck, Globe, Columns, QrCode } from 'lucide-react';

export const AboutView: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-fadeIn">
      {/* Hero Header */}
      <div className="text-center space-y-4 pb-8 border-b border-[#E4D3B0]">
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#4A1020] tracking-tight">
          Digital Handloom Design Network
        </h1>
        <p className="font-serif text-lg text-[#9A7422] italic">
          Traditional Weaves &bull; Modern Technology &bull; Your Style
        </p>
        <p className="text-sm sm:text-base text-[#7A6656] max-w-3xl mx-auto leading-relaxed">
          An interactive design studio for exploring Indian handloom saree colourways, border proportions, motifs, and sample catalog workflows — built with honest data handling and clear scope boundaries.
        </p>
      </div>

      {/* Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#FAF5EE] p-6 rounded-2xl border border-[#E4D3B0] shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#4A1020] text-[#E3C77E] flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-[#C9A24B]" />
          </div>
          <h2 className="font-serif text-base font-bold text-[#4A1020]">Hosted Design Generation</h2>
          <p className="text-xs text-[#7A6656] leading-relaxed">
            Prompts are sent to a server-side generation route with daily usage limits. Errors are reported honestly without saving blank or failed outputs.
          </p>
        </div>

        <div className="bg-[#FAF5EE] p-6 rounded-2xl border border-[#E4D3B0] shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#4A1020] text-[#E3C77E] flex items-center justify-center">
            <Palette className="w-5 h-5 text-[#C9A24B]" />
          </div>
          <h2 className="font-serif text-base font-bold text-[#4A1020]">In-Browser Colour Studio</h2>
          <p className="text-xs text-[#7A6656] leading-relaxed">
            Recolour silk drapes and customize zari border sizes and motifs directly on an HTML canvas in your browser, with PNG, JPEG, and PDF export.
          </p>
        </div>

        <div className="bg-[#FAF5EE] p-6 rounded-2xl border border-[#E4D3B0] shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#4A1020] text-[#E3C77E] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#C9A24B]" />
          </div>
          <h2 className="font-serif text-base font-bold text-[#4A1020]">Honest Verification Scope</h2>
          <p className="text-xs text-[#7A6656] leading-relaxed">
            The QR registry lookup verifies only codes present in this app&apos;s sample database. Unknown codes are rejected without fabricated details.
          </p>
        </div>
      </div>

      {/* Clusters */}
      <div className="bg-[#F5EBDD] p-6 sm:p-8 rounded-3xl border border-[#E4D3B0] shadow-sm space-y-5">
        <div className="border-b border-[#E4D3B0] pb-3">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#4A1020] flex items-center gap-2">
            <Globe className="w-6 h-6 text-[#C9A24B]" />
            <span>Referenced Regional Weaving Traditions</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {[
            { name: 'Mysore Silk Crepe', region: 'Mysore, Karnataka', desc: 'Smooth mulberry silk paired with classic temple borders and restrained zari lines.' },
            { name: 'Kanchipuram Korvai', region: 'Kanchipuram, Tamil Nadu', desc: 'Interlocked contrast borders and dense peacock or floral zari pallus.' },
            { name: 'Ilkal Cotton-Silk', region: 'Bagalkot, Karnataka', desc: 'Pit-loom weaves known for Chikki Paras borders and striped Tope Teni pallus.' },
            { name: 'Banarasi Kadhwa', region: 'Varanasi, Uttar Pradesh', desc: 'Floral jaal brocade motifs framed by antique gold zari borders.' },
            { name: 'Pochampally Double Ikat', region: 'Telangana', desc: 'Geometric resist-dyed warp and weft patterns aligned on the loom.' },
            { name: 'Paithani', region: 'Yeola, Maharashtra', desc: 'Tapestry-style peacock pallus paired with rich solid-silk fields.' },
          ].map((c) => (
            <div key={c.name} className="bg-white p-4 rounded-2xl border border-[#E4D3B0] space-y-1">
              <h3 className="font-serif font-bold text-sm text-[#4A1020]">{c.name}</h3>
              <p className="text-[11px] font-semibold text-[#9A7422]">{c.region}</p>
              <p className="text-[#7A6656] leading-relaxed pt-1">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Extra Features */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="bg-[#FAF5EE] p-5 rounded-2xl border border-[#E4D3B0] flex items-start gap-3">
          <Columns className="w-5 h-5 text-[#C9A24B] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-serif font-bold text-sm text-[#4A1020]">Side-by-Side Comparison</h3>
            <p className="text-[#7A6656] mt-1">Inspect original vs. recoloured versions or compare two saved sarees side by side and via split slider.</p>
          </div>
        </div>
        <div className="bg-[#FAF5EE] p-5 rounded-2xl border border-[#E4D3B0] flex items-start gap-3">
          <QrCode className="w-5 h-5 text-[#C9A24B] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-serif font-bold text-sm text-[#4A1020]">Not an Official Certification Authority</h3>
            <p className="text-[#7A6656] mt-1">This application is independent of Silk Mark Organisation of India and the GI Registry. Always inspect official physical labels on garments.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
