import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString();
}

export default function BillingView() {
  const {
    isAuthenticated,
    loginWithGitHub,
    billingBalance,
    billingBalanceLoading,
    billingBalanceError,
    loadBillingBalance,
    usageRecords,
    usageLoading,
    loadBillingUsage,
    openJobDetail,
  } = useApp();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const handleRefreshAll = async () => {
    await Promise.all([
      loadBillingBalance(),
      loadBillingUsage(fromDate, toDate),
    ]);
  };

  const handleFilterSubmit = async (e) => {
    e.preventDefault();
    await loadBillingUsage(fromDate, toDate);
  };

  const handleClearFilter = async () => {
    setFromDate('');
    setToDate('');
    await loadBillingUsage('', '');
  };

  const totalLlmCost = usageRecords.reduce(
    (sum, r) => sum + (Number.parseFloat(r.llm_cost || 0) || 0),
    0
  );
  const totalCharged = usageRecords.reduce(
    (sum, r) => sum + (Number.parseFloat(r.amount_charged || 0) || 0),
    0
  );

  return (
    <section className="page-view space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#1F2432]">
        <div>
          <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">Billing, Credits & Usage</h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Inspect your active plan quotas, credit balance, and itemized LLM usage history.
          </p>
        </div>

        {isAuthenticated && (
          <button
            onClick={handleRefreshAll}
            disabled={billingBalanceLoading || usageLoading}
            className="btn-saas px-3.5 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-slate-200 border border-[#1F2432] rounded-lg text-xs font-semibold disabled:opacity-50"
          >
            {billingBalanceLoading || usageLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="glass-card p-8 rounded-xl border border-[#1F2432] text-center space-y-4">
          <p className="text-xs text-[#94A3B8]">
            Connect your GitHub account to view your credit balance and usage records.
          </p>
          <button
            onClick={loginWithGitHub}
            className="btn-saas px-5 py-2 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
          >
            Connect GitHub Repository
          </button>
        </div>
      ) : (
        <>
          {/* Credit Balance & Plan Quotas Panel */}
          <div className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">
                Plan & Credit Balance
              </h2>
              {billingBalance?.plan_name && (
                <span className="text-[10px] font-mono bg-[#2E0A15] text-[#F43F5E] px-2.5 py-0.5 rounded-full font-bold border border-[#F43F5E]/20">
                  {billingBalance.plan_name}
                </span>
              )}
            </div>

            {billingBalanceLoading && !billingBalance ? (
              <div className="text-xs font-mono text-[#94A3B8]">Loading credit balance...</div>
            ) : billingBalance ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
                  <div className="text-[#94A3B8] text-[10px]">CURRENT PLAN</div>
                  <div className="font-bold text-white text-sm mt-1">
                    {billingBalance.plan_name || `Plan #${billingBalance.plan}`}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
                  <div className="text-[#94A3B8] text-[10px]">CREDIT BALANCE</div>
                  <div className="font-bold text-emerald-400 text-sm mt-1">
                    ${Number.parseFloat(billingBalance.balance || 0).toFixed(4)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
                  <div className="text-[#94A3B8] text-[10px]">BILLING PERIOD</div>
                  <div className="font-bold text-slate-200 mt-1">
                    {formatTimestamp(billingBalance.period_start)}
                  </div>
                  <div className="text-[10px] text-[#94A3B8] mt-0.5">
                    to {formatTimestamp(billingBalance.period_end)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
                  <div className="text-[#94A3B8] text-[10px]">JOB LIMITS</div>
                  <div className="font-bold text-slate-200 mt-1">
                    {billingBalance.max_jobs_per_day} jobs/day
                  </div>
                  <div className="text-[10px] text-[#94A3B8] mt-0.5">
                    {billingBalance.max_concurrent_jobs} concurrent max
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#11141D] border border-[#1F2432] text-xs font-mono text-[#94A3B8]">
                {billingBalanceError || 'No active credit balance or plan assigned to this account yet.'}
              </div>
            )}
          </div>

          {/* Itemized Usage Table + Date Range Filter */}
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <h2 className="font-bold text-base text-white font-['Plus_Jakarta_Sans']">
                  Itemized Usage History
                </h2>
                <p className="text-xs font-mono text-[#94A3B8] mt-0.5">
                  {usageRecords.length} records • LLM Cost: ${totalLlmCost.toFixed(6)} • Total Charged: ${totalCharged.toFixed(6)}
                </p>
              </div>

              <form onSubmit={handleFilterSubmit} className="flex flex-wrap items-end gap-2.5">
                <div>
                  <label className="block text-[10px] font-mono font-bold text-[#94A3B8] uppercase mb-1">
                    From
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="p-1.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#F43F5E]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono font-bold text-[#94A3B8] uppercase mb-1">
                    To
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="p-1.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#F43F5E]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={usageLoading}
                  className="btn-saas px-3.5 py-1.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold disabled:opacity-50"
                >
                  Apply Filter
                </button>
                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={handleClearFilter}
                    className="btn-saas px-3 py-1.5 bg-[#11141D] hover:bg-[#1A1F2E] text-[#94A3B8] hover:text-white border border-[#1F2432] rounded-lg text-xs font-semibold"
                  >
                    Clear
                  </button>
                )}
              </form>
            </div>

            <div className="glass-card rounded-xl border border-[#1F2432] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="bg-[#11141D] text-[#94A3B8] uppercase font-mono text-[10px] border-b border-[#1F2432]">
                    <tr>
                      <th className="px-4 py-3">Record ID</th>
                      <th className="px-4 py-3">Job</th>
                      <th className="px-4 py-3">LLM Cost ($)</th>
                      <th className="px-4 py-3">Amount Charged ($)</th>
                      <th className="px-4 py-3">Created At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F2432]">
                    {usageRecords.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="px-4 py-8 text-center font-mono text-[#94A3B8]">
                          {usageLoading ? 'Loading usage records...' : 'No usage records found for this range.'}
                        </td>
                      </tr>
                    ) : (
                      usageRecords.map((record) => (
                        <tr key={record.id} className="hover:bg-[#11141D]/50 transition-colors">
                          <td className="px-4 py-3 font-mono text-[#94A3B8]">#{record.id}</td>
                          <td className="px-4 py-3 font-mono font-bold text-white">
                            <button
                              onClick={() => openJobDetail(record.job)}
                              className="text-[#F43F5E] hover:underline"
                            >
                              #job-{record.job}
                            </button>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-200">
                            ${Number.parseFloat(record.llm_cost || 0).toFixed(6)}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-emerald-400">
                            ${Number.parseFloat(record.amount_charged || 0).toFixed(6)}
                          </td>
                          <td className="px-4 py-3 font-mono text-[#94A3B8]">
                            {formatTimestamp(record.created_at)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
