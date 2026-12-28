import React from 'react';
import { ScrollText, Handshake, ShieldAlert, Lock, ArrowLeft } from 'lucide-react';

export type PolicyPageId = 'charter' | 'fair-trade' | 'silk-mark' | 'privacy';

interface PolicyPagesViewProps {
  page: PolicyPageId;
  onNavigate: (tab: string) => void;
}

const POLICY_TABS: { id: PolicyPageId; label: string }[] = [
  { id: 'charter', label: 'Artisan Charter' },
  { id: 'fair-trade', label: 'Fair-Trade Policy' },
  { id: 'silk-mark', label: 'Silk Mark Guidelines' },
  { id: 'privacy', label: 'Privacy & Terms' },
];

export const PolicyPagesView: React.FC<PolicyPagesViewProps> = ({ page, onNavigate }) => {
  const content: Record<
    PolicyPageId,
    {
      title: string;
      subtitle: string;
      icon: React.ReactNode;
      sections: { heading: string; body: string[] }[];
    }
  > = {
    charter: {
      title: 'Artisan Charter',
      subtitle: 'Guiding principles for respectful digital representation of handloom craft.',
      icon: <ScrollText className="w-6 h-6 text-[#C99B3B]" />,
      sections: [
        {
          heading: 'Respect for Regional Weaving Heritage',
          body: [
            'This application is designed to help buyers, designers, and cooperative partners explore colourways, borders, and motifs inspired by regional Indian handloom clusters such as Ilkal, Mysore, Kanchipuram, Pochampally, Banaras, and Paithani.',
            'Digital mockups generated or recoloured in the studio are visualization aids only and must not be represented as physical woven cloth or GI-certified goods.',
          ],
        },
        {
          heading: 'Transparent Attribution',
          body: [
            'Profiles listed in the Artisans directory are illustrative regional templates unless explicitly onboarded and verified by an administrator.',
            'No weaver endorsement, award, or live earnings claim is published without explicit documented consent and verified records.',
          ],
        },
        {
          heading: 'Direct Collaboration',
          body: [
            'When a buyer submits a custom commission brief, pricing splits and delivery timelines must be agreed transparently between the client, weaving cooperative, and platform operator before any loom setup begins.',
          ],
        },
      ],
    },
    'fair-trade': {
      title: 'Fair-Trade Policy',
      subtitle: 'How illustrative commission splits and pricing transparency work on this platform.',
      icon: <Handshake className="w-6 h-6 text-[#C99B3B]" />,
      sections: [
        {
          heading: 'Illustrative Commission Structure',
          body: [
            'The Cost Estimator and Client–Designer Hub display a configurable platform commission rate (default 10%, with an illustrative 5% welfare contribution and 85% weaver/cooperative share).',
            'Actual splits, taxes, raw-material costs, and disbursement schedules are finalized offline or by an authorized administrator on each approved commission record.',
          ],
        },
        {
          heading: 'No Hidden Guarantees',
          body: [
            'Because this platform does not process live bank settlements or third-party escrow automatically, payout references displayed in the Admin Console are manual administrative tracking records.',
          ],
        },
        {
          heading: 'Fair Lead Times',
          body: [
            'Handloom weaving requires dedicated warp preparation, shuttle work, and finishing. Cost estimates include indicative loom-days so buyers set realistic expectations for handcrafted sarees.',
          ],
        },
      ],
    },
    'silk-mark': {
      title: 'Silk Mark & GI Guidelines',
      subtitle: 'Important scope notice regarding Silk Mark India labels and GI tags.',
      icon: <ShieldAlert className="w-6 h-6 text-[#C99B3B]" />,
      sections: [
        {
          heading: 'Not an Official Certification Body',
          body: [
            'The Digital Handloom Design Network is NOT affiliated with Silk Mark Organisation of India (SMOI), Central Silk Board, or the Geographical Indications Registry.',
            'We do not issue official Silk Mark tags, laboratory gold-zari purity certificates, or government GI authentication certificates.',
          ],
        },
        {
          heading: 'How Our QR Verify Tool Works',
          body: [
            'The Verify Code tool checks whether a code exists in this application’s sample product registry database. Unknown or unregistered codes return "Not found — could not verify" with no fabricated details.',
            'For official silk purity testing or GI verification of a physical saree, buyers should inspect the physical Silk Mark India hologram tag and verify through official government channels.',
          ],
        },
        {
          heading: 'Terminology in the Catalog',
          body: [
            'Catalog entries describe illustrative fabric specifications (such as mulberry silk crepe or Katan silk with zari weft) for design planning and ordering workflow demonstrations.',
          ],
        },
      ],
    },
    privacy: {
      title: 'Privacy & Terms',
      subtitle: 'How uploaded images, saved designs, and account records are handled.',
      icon: <Lock className="w-6 h-6 text-[#C99B3B]" />,
      sections: [
        {
          heading: 'Saved Designs & Local Browser Storage',
          body: [
            'Designs you save to your Gallery and orders placed in the local catalog workflow are stored inside your browser’s IndexedDB storage on your device.',
            'No other visitor can access your local browser gallery.',
          ],
        },
        {
          heading: 'Reference Image Uploads',
          body: [
            'Accepted reference files are PNG, JPEG, and WebP images up to 5 MB. Uploaded images are validated on the client and server, analysed on demand when you request analysis, and are not permanently stored in a public gallery by the server.',
          ],
        },
        {
          heading: 'Accounts, Authentication & Logs',
          body: [
            'Passwords are salted and hashed server-side using scrypt before storage in memory/session state. Authentication tokens are kept in memory only and cleared on sign-out or page reload.',
            'Administrative routes, user email lists, login logs, search logs, and commission summaries are restricted to authenticated Administrator accounts.',
          ],
        },
        {
          heading: 'Use of AI Design Features',
          body: [
            'Image generation and text analysis use server-side API credentials subject to a daily usage cap. Prompts are sent strictly to fulfil your request; no API keys are exposed to the browser.',
          ],
        },
      ],
    },
  };

  const active = content[page];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4A1020] hover:text-[#7A1E36] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Studio
        </button>

        <div className="flex flex-wrap gap-1.5">
          {POLICY_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => onNavigate(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                page === t.id
                  ? 'bg-[#4A1020] text-[#F5EBDD] border-[#4A1020]'
                  : 'bg-white text-[#5B4535] border-[#E4D3B0] hover:bg-[#FAF5EE]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E4D3B0] shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#4A1020] via-[#68182C] to-[#4A1020] px-6 py-7 text-[#F5EBDD]">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-11 h-11 rounded-xl bg-white/10 border border-[#C99B3B]/40 flex items-center justify-center shrink-0">
              {active.icon}
            </div>
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#F5EBDD]">
                {active.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#EAD8BE] mt-0.5">{active.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {active.sections.map((sec) => (
            <section key={sec.heading} className="space-y-2 border-b border-[#EFE3CB] last:border-b-0 pb-5 last:pb-0">
              <h2 className="font-serif text-lg font-bold text-[#4A1020]">{sec.heading}</h2>
              {sec.body.map((p, idx) => (
                <p key={idx} className="text-sm text-[#4A3B31] leading-relaxed">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
