import React, { useEffect, useState } from 'react';
import { Calculator, Info, Layers, Sparkles, Clock } from 'lucide-react';
import { ApiService } from '../services/api';

const FABRIC_OPTIONS = [
  { id: 'cotton-silk', label: 'Cotton-Silk Blend (e.g. Ilkal)', baseCost: 4200, days: 6 },
  { id: 'mysore-crepe', label: 'Mulberry Silk Crepe (e.g. Mysore)', baseCost: 11500, days: 10 },
  { id: 'double-ikat', label: 'Double Ikat Silk (e.g. Pochampally)', baseCost: 13500, days: 16 },
  { id: 'katan-brocade', label: 'Katan Brocade Silk (e.g. Banarasi)', baseCost: 22000, days: 22 },
  { id: 'korvai-kanchi', label: 'Heavy 3-Ply Korvai Silk (e.g. Kanjeevaram)', baseCost: 24500, days: 24 },
];

const ZARI_OPTIONS = [
  { id: 'reshaam', label: 'Silk Thread / Minimal Zari', cost: 1200 },
  { id: 'tested-zari', label: 'Tested Metallic Zari', cost: 3800 },
  { id: 'antique-zari', label: 'Antique / Copper-Tone Zari', cost: 5200 },
  { id: 'rich-brocade', label: 'Heavy Brocade Zari Work', cost: 9500 },
];

const BORDER_OPTIONS = [
  { id: 'small', label: 'Small Border (2 in)', cost: 800, extraDays: 0 },
  { id: 'medium', label: 'Medium Border (4 in)', cost: 2200, extraDays: 2 },
  { id: 'large', label: 'Grand Large Border (8+ in)', cost: 4800, extraDays: 5 },
];

export const CostEstimatorView: React.FC = () => {
  const [fabricId, setFabricId] = useState('mysore-crepe');
  const [zariId, setZariId] = useState('tested-zari');
  const [borderId, setBorderId] = useState('medium');
  const [blousePiece, setBlousePiece] = useState(true);
  const [split, setSplit] = useState({
    platformPercent: 10,
    artisanPercent: 85,
    welfarePercent: 5,
  });

  useEffect(() => {
    ApiService.fetchPublicCommissionRate().then((res) => {
      if (res?.split) setSplit(res.split);
    });
  }, []);

  const fabric = FABRIC_OPTIONS.find((f) => f.id === fabricId) || FABRIC_OPTIONS[0];
  const zari = ZARI_OPTIONS.find((z) => z.id === zariId) || ZARI_OPTIONS[0];
  const border = BORDER_OPTIONS.find((b) => b.id === borderId) || BORDER_OPTIONS[0];

  const blouseCost = blousePiece ? 1400 : 0;
  const totalEstimate = fabric.baseCost + zari.cost + border.cost + blouseCost;
  const estimatedDays = fabric.days + border.extraDays;

  const platformShare = Math.round((totalEstimate * split.platformPercent) / 100);
  const welfareShare = Math.round((totalEstimate * split.welfarePercent) / 100);
  const weaverShare = totalEstimate - platformShare - welfareShare;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6 animate-fade-in">
      <div className="bg-white rounded-2xl border border-[#E4D3B0] shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#4A1020] via-[#68182C] to-[#4A1020] px-6 py-7 text-[#F5EBDD]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/10 border border-[#C99B3B]/40 flex items-center justify-center shrink-0">
              <Calculator className="w-6 h-6 text-[#C99B3B]" />
            </div>
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#F5EBDD]">
                Handloom Weaving Cost Estimator
              </h1>
              <p className="text-xs sm:text-sm text-[#EAD8BE] mt-0.5">
                Indicative planning tool for silk weave, zari grade, border width, and lead time.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-5">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                <strong>Illustrative Estimate Only:</strong> Figures below are indicative planning ranges and not binding supplier quotes. Final pricing depends on raw silk market rates and weaver cooperative quotation.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A1020] mb-2">
                Base Fabric & Weave
              </label>
              <select
                value={fabricId}
                onChange={(e) => setFabricId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4C3A3] bg-[#FAF5EE] text-sm text-[#2B1A14] focus:outline-none focus:ring-2 focus:ring-[#4A1020]/30"
              >
                {FABRIC_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} — ₹{f.baseCost.toLocaleString('en-IN')} base
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A1020] mb-2">
                Zari / Metallic Weft Grade
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ZARI_OPTIONS.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setZariId(z.id)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      zariId === z.id
                        ? 'border-[#4A1020] bg-[#4A1020]/5 text-[#4A1020]'
                        : 'border-[#E4D3B0] bg-white text-[#4A3B31] hover:bg-[#FAF5EE]'
                    }`}
                  >
                    <div className="text-xs font-bold">{z.label}</div>
                    <div className="text-[11px] text-[#7A6656] mt-0.5">
                      +₹{z.cost.toLocaleString('en-IN')}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A1020] mb-2">
                Border Width
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {BORDER_OPTIONS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBorderId(b.id)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      borderId === b.id
                        ? 'border-[#4A1020] bg-[#4A1020]/5 text-[#4A1020]'
                        : 'border-[#E4D3B0] bg-white text-[#4A3B31] hover:bg-[#FAF5EE]'
                    }`}
                  >
                    <div className="text-xs font-bold">{b.label}</div>
                    <div className="text-[11px] text-[#7A6656] mt-0.5">
                      +₹{b.cost.toLocaleString('en-IN')}
                      {b.extraDays > 0 ? ` · +${b.extraDays} days` : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={blousePiece}
                onChange={(e) => setBlousePiece(e.target.checked)}
                className="w-4 h-4 rounded accent-[#4A1020]"
              />
              <span className="text-sm text-[#4A3B31] font-medium">
                Include matching unstitched blouse piece (+₹1,400)
              </span>
            </label>
          </div>

          <div className="lg:col-span-2 bg-[#FAF5EE] rounded-2xl border border-[#E4D3B0] p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7A6656]">
                  Indicative Total
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A1020]">
                  <Clock className="w-3.5 h-3.5" />~{estimatedDays} loom days
                </span>
              </div>
              <div className="font-serif text-4xl font-bold text-[#4A1020]">
                ₹{totalEstimate.toLocaleString('en-IN')}
              </div>

              <div className="border-t border-[#E4D3B0] pt-4 space-y-2 text-xs">
                <div className="flex justify-between text-[#4A3B31]">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#7A6656]" />
                    Base weave
                  </span>
                  <span className="font-semibold">₹{fabric.baseCost.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-[#4A3B31]">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#C99B3B]" />
                    Zari weft
                  </span>
                  <span className="font-semibold">₹{zari.cost.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-[#4A3B31]">
                  <span>Border width</span>
                  <span className="font-semibold">₹{border.cost.toLocaleString('en-IN')}</span>
                </div>
                {blousePiece && (
                  <div className="flex justify-between text-[#4A3B31]">
                    <span>Blouse piece</span>
                    <span className="font-semibold">₹{blouseCost.toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-[#E4D3B0] pt-4 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A6656]">
                  Illustrative Distribution (Configured Rate)
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#4A3B31]">Weaver / Cooperative ({split.artisanPercent}%)</span>
                    <span className="font-bold text-emerald-800">
                      ₹{weaverShare.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4A3B31]">Platform Fee ({split.platformPercent}%)</span>
                    <span className="font-semibold text-[#4A1020]">
                      ₹{platformShare.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4A3B31]">Welfare Fund ({split.welfarePercent}%)</span>
                    <span className="font-semibold text-amber-800">
                      ₹{welfareShare.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#7A6656] leading-relaxed">
              Rates reflect the platform’s illustrative configuration and exclude shipping or applicable taxes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
