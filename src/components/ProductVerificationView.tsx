import React, { useState, useEffect } from 'react';
import { QrCode, CheckCircle, ShieldCheck, Search, Calendar, XCircle, Loader2 } from 'lucide-react';
import { SAMPLE_PRODUCTS } from '../data/products';
import { generateQrCodeDataUrl } from '../services/qr';
import { ApiService, VerifyCodeResponse } from '../services/api';

interface ProductVerificationViewProps {
  initialCode?: string;
}

export const ProductVerificationView: React.FC<ProductVerificationViewProps> = ({ initialCode }) => {
  const [searchCode, setSearchCode] = useState(initialCode || '');
  const [result, setResult] = useState<VerifyCodeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const handleVerify = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setResult(null);
      setQrDataUrl('');
      return;
    }
    setIsLoading(true);
    setQrDataUrl('');
    const response = await ApiService.verifyProductCode(clean);
    setResult(response);
    setIsLoading(false);

    if (response.found && response.code) {
      const url = await generateQrCodeDataUrl(
        `${window.location.origin}/verify?code=${encodeURIComponent(response.code)}`
      );
      setQrDataUrl(url);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setSearchCode(initialCode);
      handleVerify(initialCode);
    }
  }, [initialCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleVerify(searchCode);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Title */}
      <div className="text-center space-y-2 pb-4 border-b border-[#E4D3B0]">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#4A1020] flex items-center justify-center gap-3">
          <QrCode className="w-7 h-7 sm:w-8 sm:h-8 text-[#C9A24B] shrink-0" />
          <span>QR Registry Verification</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#7A6656] max-w-xl mx-auto">
          Look up a registration code directly against the server product registry. Only codes that exist in the database can verify.
        </p>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#F5EBDD] p-4 sm:p-5 rounded-2xl border border-[#E4D3B0] shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            placeholder="Enter code (e.g. HL-MYS-8821)"
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-[#D4C3A3] rounded-xl font-mono uppercase font-semibold text-[#2B1A14] focus:outline-none focus:ring-2 focus:ring-[#C9A24B]"
          />
          <Search className="w-4 h-4 text-[#7A6656] absolute left-3 top-3" />
        </div>

        <button
          type="submit"
          disabled={isLoading || !searchCode.trim()}
          className="px-6 py-2.5 bg-[#4A1020] text-[#E3C77E] rounded-xl text-xs font-bold hover:bg-[#551325] shadow transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          <span>{isLoading ? 'Checking...' : 'Verify Code'}</span>
        </button>
      </form>

      {/* Quick sample pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="text-[#7A6656] font-semibold">Registered Sample Codes:</span>
        {SAMPLE_PRODUCTS.map((p) => (
          <button
            key={p.code}
            type="button"
            onClick={() => {
              setSearchCode(p.code);
              handleVerify(p.code);
            }}
            className="px-2.5 py-1 rounded-md bg-white border border-[#E4D3B0] font-mono text-[11px] text-[#4A1020] hover:border-[#C9A24B] cursor-pointer"
          >
            {p.code}
          </button>
        ))}
      </div>

      {/* NOT FOUND state */}
      {result && !result.found && (
        <div className="bg-red-50 rounded-2xl p-6 border-2 border-red-300 shadow-sm space-y-2 text-center animate-fadeIn">
          <XCircle className="w-10 h-10 text-red-600 mx-auto" />
          <h2 className="font-serif text-xl font-bold text-red-900">
            Not found — could not verify
          </h2>
          <p className="text-sm text-red-800">
            Code <span className="font-mono font-bold">{result.code || searchCode.toUpperCase()}</span> does not exist in our registry database.
          </p>
          <p className="text-xs text-red-700/90 max-w-md mx-auto">
            {result.message || 'No weaver, cooperative, or fabric details are issued for unregistered codes.'}
          </p>
        </div>
      )}

      {/* FOUND state */}
      {result && result.found && result.product && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#C9A24B] shadow-xl space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#E4D3B0]">
            <div>
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Found in Sample Catalog Registry
                </span>
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#4A1020] mt-1">
                {result.product.name}
              </h2>
              <p className="text-xs font-mono font-bold text-[#9A7422]">
                CODE: {result.product.code}
              </p>
            </div>

            {qrDataUrl && (
              <div className="flex flex-col items-center p-2 rounded-xl border border-[#E4D3B0] bg-[#FAF5EE]">
                <img src={qrDataUrl} alt={`QR code for ${result.product.code}`} className="w-24 h-24" />
                <span className="text-[9px] font-mono font-bold text-[#7A6656] mt-1">SCAN TO LOOK UP</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-[#FAF5EE] p-3.5 rounded-xl border border-[#E4D3B0] space-y-1">
              <span className="text-[11px] font-bold text-[#7A6656] uppercase">Listed Weaver / Source</span>
              <p className="font-bold text-[#4A1020] text-sm">{result.product.artisanName}</p>
              <p className="text-[#7A6656]">{result.product.region}</p>
            </div>

            <div className="bg-[#FAF5EE] p-3.5 rounded-xl border border-[#E4D3B0] space-y-1">
              <span className="text-[11px] font-bold text-[#7A6656] uppercase">Fabric & Weave</span>
              <p className="font-bold text-[#4A1020] text-sm">{result.product.fabric}</p>
              <p className="text-[#7A6656]">{result.product.weave}</p>
            </div>

            <div className="bg-[#FAF5EE] p-3.5 rounded-xl border border-[#E4D3B0] space-y-1">
              <span className="text-[11px] font-bold text-[#7A6656] uppercase">Recorded Date</span>
              <p className="font-bold text-[#4A1020] text-sm flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>{result.product.registeredDate}</span>
              </p>
              <p className="text-[#7A6656]">Server Sample Catalog Entry</p>
            </div>

            <div className="bg-[#FAF5EE] p-3.5 rounded-xl border border-[#E4D3B0] space-y-1">
              <span className="text-[11px] font-bold text-[#7A6656] uppercase">Listed Reference Price</span>
              <p className="font-bold text-[#6B1A2F] text-base">₹{result.product.priceInr.toLocaleString('en-IN')}</p>
              <p className="text-[#7A6656]">Catalog listing value</p>
            </div>
          </div>

          <div className="text-xs text-[#4A3B31] leading-relaxed">
            <p className="font-semibold text-[#4A1020] mb-1">Description:</p>
            <p>{result.product.description}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug space-y-1">
            <p className="font-bold text-amber-800">Important Scope Notice</p>
            <p>
              This lookup confirms only that the code exists in this application&apos;s sample database. It is not an official Silk Mark India certificate, GI tag confirmation, or physical fiber lab test.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
