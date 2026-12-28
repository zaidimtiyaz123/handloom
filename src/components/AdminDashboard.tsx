import React, { useState, useEffect } from 'react';
import {
  Shield, Search, Users, FileText, Download, RefreshCw, X, Trash2,
  Coins, Check, CheckCircle2, Sliders, Lock, Activity
} from 'lucide-react';
import { LoginLog, SearchLog, SareeDesign, CommissionDeal, AdminCommissionSummary, User } from '../types';
import { ApiService, GenerationUsage } from '../services/api';

interface AdminDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  designs: SareeDesign[];
  onDeleteDesign: (id: string) => void;
  onRequestAdminLogin: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isOpen,
  onClose,
  currentUser,
  designs,
  onDeleteDesign,
  onRequestAdminLogin,
}) => {
  const [activeTab, setActiveTab] = useState<'deals' | 'logins' | 'searches' | 'designs' | 'usage'>('deals');
  const [loginLogs, setLoginLogs] = useState<LoginLog[]>([]);
  const [searchLogs, setSearchLogs] = useState<SearchLog[]>([]);
  const [deals, setDeals] = useState<CommissionDeal[]>([]);
  const [commissionSummary, setCommissionSummary] = useState<AdminCommissionSummary | null>(null);
  const [commissionRate, setCommissionRate] = useState<number>(10);
  const [dealsFilter, setDealsFilter] = useState<'all' | 'pending' | 'approved' | 'settled'>('all');
  const [isUpdatingRate, setIsUpdatingRate] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [usageStats, setUsageStats] = useState<(GenerationUsage & { geminiConfigured: boolean }) | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const isAdmin = currentUser?.role === 'Admin';

  const showNotification = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 5000);
  };

  const loadData = async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    try {
      const [
        serverLogins,
        serverSearches,
        dealsData,
        summaryData,
        rateData,
        usageData,
      ] = await Promise.all([
        ApiService.fetchLoginHistory(),
        ApiService.fetchSearchHistory(),
        ApiService.fetchCommissionDeals(),
        ApiService.fetchCommissionSummary(),
        ApiService.fetchCommissionRate(),
        ApiService.fetchAdminGenerationUsage(),
      ]);

      setLoginLogs(serverLogins || []);
      setSearchLogs(serverSearches || []);
      setDeals(dealsData || []);
      setCommissionSummary(summaryData);
      if (rateData?.ratePercent) {
        setCommissionRate(rateData.ratePercent);
      }
      setUsageStats(usageData);
    } catch (e) {
      console.error('Failed to load admin data', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAdmin) {
      loadData();
    }
  }, [isOpen, isAdmin]);

  if (!isOpen) return null;

  // Hard gate for non-admin visitors
  if (!isAdmin) {
    return (
      <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
        <div className="bg-[#FAF5EE] rounded-2xl max-w-md w-full border border-[#C9A24B] shadow-2xl overflow-hidden">
          <div className="px-5 py-4 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between">
            <h2 className="font-serif text-base font-bold text-[#E3C77E] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#C9A24B]" />
              Administrator Access Required
            </h2>
            <button onClick={onClose} className="p-1 rounded-lg text-[#E3C77E] hover:bg-[#380C16] cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#4A1020]/10 text-[#4A1020] mx-auto flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <p className="text-sm text-[#4A3B31]">
              Administrative logs, user emails, commission summaries, and payout actions are restricted to signed-in Administrator accounts.
            </p>
            <div className="flex justify-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#D4C3A3] text-xs font-semibold text-[#5B4535] cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  onClose();
                  onRequestAdminLogin();
                }}
                className="px-4 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold cursor-pointer"
              >
                Sign In as Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleUpdateCommissionRate = async () => {
    setIsUpdatingRate(true);
    try {
      const res = await ApiService.updateCommissionRate(commissionRate);
      if (res.success) {
        showNotification(`Platform commission rate updated to ${commissionRate}%.`);
        await loadData();
      } else {
        showNotification(res.error || 'Failed to update commission rate.');
      }
    } finally {
      setIsUpdatingRate(false);
    }
  };

  const handleApproveDeal = async (dealId: string) => {
    const res = await ApiService.approveDealAndCommission(dealId);
    if (res.success) {
      showNotification(res.message || 'Deal approved.');
      await loadData();
    } else {
      showNotification(res.error || 'Failed to approve deal.');
    }
  };

  const handleSettlePayout = async (dealId: string) => {
    const res = await ApiService.settleArtisanPayout(dealId);
    if (res.success) {
      showNotification(res.message || 'Payout marked settled.');
      await loadData();
    } else {
      showNotification(res.error || 'Failed to settle payout.');
    }
  };

  const handleDownloadInvoice = (deal: CommissionDeal) => {
    const text = [
      'DIGITAL HANDLOOM DESIGN NETWORK',
      'COMMISSION SUMMARY VOUCHER',
      `Invoice Ref: INV-${deal.id}`,
      `Date: ${new Date().toLocaleDateString('en-IN')}`,
      `Client: ${deal.clientName} (${deal.clientEmail})`,
      `Artisan: ${deal.artisanName} — ${deal.artisanRegion}`,
      `Total Value: INR ${deal.dealAmountInr.toLocaleString('en-IN')}`,
      `Platform Fee (${deal.platformCommissionRate}%): INR ${deal.platformCommissionEarned.toLocaleString('en-IN')}`,
      `Welfare Contribution: INR ${deal.welfareContribution.toLocaleString('en-IN')}`,
      `Artisan Payout: INR ${deal.artisanPayout.toLocaleString('en-IN')}`,
      `Status: ${deal.status}`,
      `Payment Ref: ${deal.paymentRef || 'Pending'}`,
      `Payout Ref: ${deal.payoutRef || 'Unreleased'}`,
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Invoice-${deal.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportLoginsCsv = () => {
    const headers = 'ID,User Name,Email,Role,Timestamp,IP Address\n';
    const rows = loginLogs
      .map((l) => `"${l.id}","${l.userName}","${l.email}","${l.role}","${l.timestamp}","${l.ipAddress}"`)
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `handloom-login-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportSearchesCsv = () => {
    const headers = 'ID,User Name,Search Query,Timestamp\n';
    const rows = searchLogs
      .map((s) => `"${s.id}","${s.userName}","${s.query.replace(/"/g, '""')}","${s.timestamp}"`)
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `handloom-search-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredDeals = deals.filter((d) => {
    const q = filterQuery.toLowerCase();
    const matchesQuery =
      d.id.toLowerCase().includes(q) ||
      d.clientName.toLowerCase().includes(q) ||
      d.artisanName.toLowerCase().includes(q) ||
      d.sareeTitle.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (dealsFilter === 'pending') return d.status === 'In Discussion' || d.status === 'Proof Ready';
    if (dealsFilter === 'approved') return d.status === 'Deal Approved' || d.status === 'Loom Setup' || d.status === 'Weaving Active';
    if (dealsFilter === 'settled') return d.status === 'Payout Settled';
    return true;
  });

  const filteredLogins = loginLogs.filter(
    (l) =>
      l.userName.toLowerCase().includes(filterQuery.toLowerCase()) ||
      l.email.toLowerCase().includes(filterQuery.toLowerCase()) ||
      l.role.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const filteredSearches = searchLogs.filter(
    (s) =>
      s.query.toLowerCase().includes(filterQuery.toLowerCase()) ||
      s.userName.toLowerCase().includes(filterQuery.toLowerCase())
  );

  // Use true server totals (0 when no deals exist — never fabricated fallback numbers)
  const totalCommission = commissionSummary?.totalPlatformCommissionInr ?? 0;
  const totalGmv = commissionSummary?.totalGmvInr ?? 0;
  const totalPayouts = commissionSummary?.totalArtisanPayoutsInr ?? 0;
  const totalWelfare = commissionSummary?.totalWelfareFundInr ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 animate-fadeIn">
      <div className="bg-[#FAF5EE] rounded-2xl max-w-6xl w-full max-h-[94vh] flex flex-col overflow-hidden border border-[#C9A24B] shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#4A1020] text-[#FAF5EE] flex items-center justify-between gap-2 border-b border-[#C9A24B]/30">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#380C16] border border-[#C9A24B] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-[#E3C77E]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-base sm:text-lg font-bold text-[#E3C77E] truncate">
                Admin Console
              </h2>
              <p className="text-[11px] text-[#E4D3B0]/80 truncate">
                Commission tracking, audit logs, and daily usage limits
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={loadData}
              disabled={isLoading}
              className="p-2 rounded-lg bg-[#380C16] text-[#E3C77E] hover:bg-[#2A0910] border border-[#C9A24B]/30 cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-[#E3C77E] hover:bg-[#380C16] cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {actionNotice && (
          <div className="bg-[#380C16] text-[#E3C77E] px-5 py-2.5 border-b border-[#C9A24B] flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-[#C9A24B] shrink-0" />
              <span>{actionNotice}</span>
            </div>
            <button onClick={() => setActionNotice(null)} className="hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Real Server Totals (zero when empty — no hardcoded placeholders) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-[#F5EBDD] border-b border-[#E4D3B0]">
          <div className="bg-white p-3 rounded-xl border border-[#C9A24B]/50 shadow-xs">
            <p className="text-[11px] font-bold text-[#9A7422] uppercase tracking-wider flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              <span>Platform Fee</span>
            </p>
            <p className="font-serif text-xl font-bold text-[#4A1020] mt-0.5">
              ₹{totalCommission.toLocaleString('en-IN')}
            </p>
            <span className="text-[10px] text-emerald-700 font-semibold">
              {commissionRate}% active rate
            </span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-[#E4D3B0] shadow-xs">
            <p className="text-[11px] font-bold text-[#7A6656] uppercase tracking-wider">Deal Value</p>
            <p className="font-serif text-xl font-bold text-[#4A1020] mt-0.5">
              ₹{totalGmv.toLocaleString('en-IN')}
            </p>
            <span className="text-[10px] text-[#7A6656]">
              {deals.length} {deals.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-[#E4D3B0] shadow-xs">
            <p className="text-[11px] font-bold text-[#7A6656] uppercase tracking-wider">Weaver Payouts</p>
            <p className="font-serif text-xl font-bold text-emerald-800 mt-0.5">
              ₹{totalPayouts.toLocaleString('en-IN')}
            </p>
            <span className="text-[10px] text-[#7A6656]">
              {commissionSummary?.settledDealsCount ?? 0} settled
            </span>
          </div>

          <div className="bg-white p-3 rounded-xl border border-[#E4D3B0] shadow-xs">
            <p className="text-[11px] font-bold text-[#7A6656] uppercase tracking-wider">Welfare Fund</p>
            <p className="font-serif text-xl font-bold text-[#4A1020] mt-0.5">
              ₹{totalWelfare.toLocaleString('en-IN')}
            </p>
            <span className="text-[10px] text-[#7A6656]">5% reserve allocation</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-6 py-2 bg-[#FAF5EE] border-b border-[#E4D3B0] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-1 overflow-x-auto max-w-full">
            {[
              { id: 'deals', label: `Deals (${deals.length})`, icon: Coins },
              { id: 'logins', label: `Logins (${loginLogs.length})`, icon: Users },
              { id: 'searches', label: `Searches (${searchLogs.length})`, icon: Search },
              { id: 'designs', label: `Gallery (${designs.length})`, icon: FileText },
              { id: 'usage', label: 'Daily Usage', icon: Activity },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#4A1020] text-[#E3C77E]'
                      : 'text-[#7A6656] hover:bg-[#F5EBDD] hover:text-[#4A1020]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-48">
            <input
              type="text"
              placeholder="Filter records..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full pl-7 pr-2 py-1 text-xs border border-[#E4D3B0] rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#C9A24B]"
            />
            <Search className="w-3.5 h-3.5 text-[#7A6656] absolute left-2 top-1.5" />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
          {activeTab === 'deals' && (
            <div className="space-y-5">
              <div className="bg-[#FAF0E1] p-4 sm:p-5 rounded-2xl border border-[#C9A24B]/50 space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-base font-bold text-[#4A1020] flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#C9A24B]" />
                      <span>Commission Rate Configuration</span>
                    </h3>
                    <p className="text-xs text-[#7A6656]">
                      Applies to newly submitted custom commission briefs.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xl font-bold text-[#4A1020]">{commissionRate}%</span>
                    <button
                      onClick={handleUpdateCommissionRate}
                      disabled={isUpdatingRate}
                      className="px-4 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] text-xs font-bold hover:bg-[#380C16] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isUpdatingRate ? 'Saving...' : 'Save Rate'}</span>
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#7A6656]">
                    <span>2%</span>
                    <span className="font-semibold text-[#4A1020]">
                      {commissionRate}% Platform &bull; {95 - commissionRate}% Weaver &bull; 5% Welfare
                    </span>
                    <span>25%</span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="25"
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(Number(e.target.value))}
                    className="w-full accent-[#4A1020]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5EBDD] rounded-xl border border-[#E4D3B0] w-fit">
                {[
                  { id: 'all', label: `All (${deals.length})` },
                  { id: 'pending', label: 'Pending' },
                  { id: 'approved', label: 'Approved' },
                  { id: 'settled', label: 'Settled' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setDealsFilter(f.id as typeof dealsFilter)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      dealsFilter === f.id ? 'bg-[#4A1020] text-[#E3C77E]' : 'text-[#7A6656]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-[#E4D3B0] overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                  <thead>
                    <tr className="bg-[#F5EBDD] text-[#4A1020] border-b border-[#E4D3B0] font-semibold">
                      <th className="p-3">Deal ID</th>
                      <th className="p-3">Client</th>
                      <th className="p-3">Artisan</th>
                      <th className="p-3 text-right">Value</th>
                      <th className="p-3 text-right">Fee</th>
                      <th className="p-3 text-right">Payout</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4D3B0]/50">
                    {filteredDeals.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-[#7A6656]">
                          No commission records found.
                        </td>
                      </tr>
                    ) : (
                      filteredDeals.map((deal) => {
                        const isApproved = ['Deal Approved', 'Loom Setup', 'Weaving Active', 'Payout Settled'].includes(deal.status);
                        const isSettled = deal.status === 'Payout Settled';
                        return (
                          <tr key={deal.id} className="hover:bg-[#FAF5EE]/70">
                            <td className="p-3 font-mono font-bold text-[#4A1020]">{deal.id}</td>
                            <td className="p-3">
                              <div className="font-bold text-[#4A1020]">{deal.clientName}</div>
                              <div className="text-[10px] text-[#7A6656]">{deal.clientEmail}</div>
                            </td>
                            <td className="p-3">
                              <div className="font-bold text-[#4A1020]">{deal.artisanName}</div>
                              <div className="text-[10px] text-[#7A6656]">{deal.artisanRegion}</div>
                            </td>
                            <td className="p-3 text-right font-mono font-bold">₹{deal.dealAmountInr.toLocaleString('en-IN')}</td>
                            <td className="p-3 text-right font-mono font-bold text-[#4A1020]">₹{deal.platformCommissionEarned.toLocaleString('en-IN')}</td>
                            <td className="p-3 text-right font-mono font-semibold text-emerald-800">₹{deal.artisanPayout.toLocaleString('en-IN')}</td>
                            <td className="p-3 text-center">
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F5EBDD] border border-[#E4D3B0] text-[#4A1020]">
                                {deal.status}
                              </span>
                            </td>
                            <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                              {!isApproved && (
                                <button
                                  onClick={() => handleApproveDeal(deal.id)}
                                  className="px-2.5 py-1 bg-[#4A1020] text-[#E3C77E] rounded-md font-bold text-[11px] cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              {isApproved && !isSettled && (
                                <button
                                  onClick={() => handleSettlePayout(deal.id)}
                                  className="px-2.5 py-1 bg-emerald-700 text-white rounded-md font-bold text-[11px] cursor-pointer"
                                >
                                  Settle
                                </button>
                              )}
                              <button
                                onClick={() => handleDownloadInvoice(deal)}
                                className="p-1 rounded-md text-[#4A1020] hover:bg-[#F5EBDD] cursor-pointer"
                                title="Download Voucher"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'logins' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold text-[#4A1020]">Server Login Audit</h3>
                <button
                  onClick={exportLoginsCsv}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#C9A24B] text-[#4A1020] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
              <div className="bg-white rounded-xl border border-[#E4D3B0] overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[540px]">
                  <thead>
                    <tr className="bg-[#F5EBDD] text-[#4A1020] border-b border-[#E4D3B0]">
                      <th className="p-3">User & Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Timestamp</th>
                      <th className="p-3">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4D3B0]/50">
                    {filteredLogins.length === 0 ? (
                      <tr><td colSpan={4} className="p-6 text-center text-[#7A6656]">No login records yet.</td></tr>
                    ) : (
                      filteredLogins.map((log) => (
                        <tr key={log.id}>
                          <td className="p-3">
                            <div className="font-bold text-[#4A1020]">{log.userName}</div>
                            <div className="text-[11px] text-[#7A6656]">{log.email}</div>
                          </td>
                          <td className="p-3 font-semibold">{log.role}</td>
                          <td className="p-3 text-[#7A6656]">{new Date(log.timestamp).toLocaleString()}</td>
                          <td className="p-3 font-mono text-[11px]">{log.ipAddress}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'searches' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold text-[#4A1020]">Search History</h3>
                <button
                  onClick={exportSearchesCsv}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#C9A24B] text-[#4A1020] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
              <div className="bg-white rounded-xl border border-[#E4D3B0] overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[460px]">
                  <thead>
                    <tr className="bg-[#F5EBDD] text-[#4A1020] border-b border-[#E4D3B0]">
                      <th className="p-3">Timestamp</th>
                      <th className="p-3">User</th>
                      <th className="p-3">Query</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4D3B0]/50">
                    {filteredSearches.length === 0 ? (
                      <tr><td colSpan={3} className="p-6 text-center text-[#7A6656]">No search queries logged yet.</td></tr>
                    ) : (
                      filteredSearches.map((s) => (
                        <tr key={s.id}>
                          <td className="p-3 text-[#7A6656]">{new Date(s.timestamp).toLocaleString()}</td>
                          <td className="p-3 font-semibold text-[#4A1020]">{s.userName}</td>
                          <td className="p-3">{s.query}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'designs' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {designs.map((d) => (
                <div key={d.id} className="bg-white rounded-xl p-3 border border-[#E4D3B0] flex space-x-3 items-center">
                  <img
                    src={d.currentImageUrl || d.originalImageUrl}
                    alt={d.title}
                    className="w-14 h-16 object-cover rounded-lg border border-[#E4D3B0] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#4A1020] truncate">{d.title}</p>
                    <p className="text-[10px] text-[#7A6656] truncate">{d.currentColor.name}</p>
                  </div>
                  <button
                    onClick={() => onDeleteDesign(d.id)}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                    title="Delete Design"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'usage' && (
            <div className="bg-white p-5 rounded-2xl border border-[#E4D3B0] space-y-3 text-xs max-w-xl">
              <h3 className="font-serif text-base font-bold text-[#4A1020]">Daily Image Generation Counter</h3>
              {usageStats ? (
                <div className="space-y-2">
                  <div className="flex justify-between py-2 border-b border-[#EFE3CB]">
                    <span className="text-[#7A6656]">Date (UTC)</span>
                    <span className="font-mono font-bold text-[#4A1020]">{usageStats.day}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#EFE3CB]">
                    <span className="text-[#7A6656]">Generations Used Today</span>
                    <span className="font-mono font-bold text-[#4A1020]">{usageStats.count} / {usageStats.cap}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#EFE3CB]">
                    <span className="text-[#7A6656]">Remaining Today</span>
                    <span className="font-mono font-bold text-emerald-700">{usageStats.remaining}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#7A6656]">Server Key Configured</span>
                    <span className={`font-bold ${usageStats.geminiConfigured ? 'text-emerald-700' : 'text-red-700'}`}>
                      {usageStats.geminiConfigured ? 'Yes (server-side only)' : 'Not configured'}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[#7A6656]">Usage data unavailable.</p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#F5EBDD] border-t border-[#E4D3B0] flex items-center justify-between text-xs text-[#7A6656]">
          <span>Signed in as {currentUser.name} (Admin)</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#4A1020] text-[#E3C77E] rounded-lg font-bold hover:bg-[#551325] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
