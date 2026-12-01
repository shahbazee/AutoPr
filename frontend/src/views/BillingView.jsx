import React, { useState } from 'react';
import { FileDiff, RefreshCw, Terminal } from 'lucide-react';
import { useApp } from '../context/AppContext';

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString();
}

function isoDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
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
    openDiffsExplorer,
  } = useApp();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activePreset, setActivePreset] = useState('all');

  const handleRefreshAll = async () => {
    await Promise.all([loadBillingBalance(), loadBillingUsage(fromDate, toDate)]);
  };

  const handleFilterSubmit = async (e) => {
    e.preventDefault();
    setActivePreset('custom');
    await loadBillingUsage(fromDate, toDate);
  };

  const handlePreset = async (preset) => {
    setActivePreset(preset);
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
      await loadBillingUsage('', '');
      return;
    }
    const today = isoDateDaysAgo(0);
    const start = preset === '7d' ? isoDateDaysAgo(7) : isoDateDaysAgo(30);
    setFromDate(start);
    setToDate(today);
    await loadBillingUsage(start, today);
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
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
            Billing, Credits &amp; Usage
          </h1>
          <p className="text-sm text-[#525A65] mt-1">
            Monitor active plan quotas, available credit balance, and itemized LLM spend per job.
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={billingBalanceLoading || usageLoading}
            className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-1.5 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#525A65] ${
                billingBalanceLoading || usageLoading ? 'animate-spin' : ''
              }`}
            />
            <span>{billingBalanceLoading || usageLoading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="forge-card p-10 text-center space-y-4">
          <p className="text-xs text-[#525A65]">
            Connect your GitHub account to view your credit balance and usage records.
          </p>
          <button
            type="button"
            onClick={loginWithGitHub}
            className="btn-forge btn-forge-primary px-5 py-2.5 rounded-xl text-xs"
          >
            Connect GitHub Repository
          </button>
        </div>
      ) : (
        <>
          {/* Credit Balance & Plan Quotas Panel */}
          <div className="forge-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold text-sm text-[#16191C]">Plan &amp; Credit Balance</h2>
              {billingBalance?.plan_name && (
                <span className="text-[11px] font-mono bg-[#EBF4FF] text-[#2C89FC] px-2.5 py-0.5 rounded-full font-semibold border border-[#2C89FC]/20">
                  {billingBalance.plan_name}
                </span>
              )}
            </div>

            {billingBalanceLoading && !billingBalance ? (
              <div className="text-xs font-mono text-[#525A65]">Loading credit balance...</div>
            ) : billingBalance ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">CURRENT PLAN</div>
                  <div className="font-semibold text-[#16191C] text-sm mt-1">
                    {billingBalance.plan_name || `Plan #${billingBalance.plan}`}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">CREDIT BALANCE</div>
                  <div className="font-semibold text-emerald-700 text-sm mt-1 tabular-nums">
                    ${Number.parseFloat(billingBalance.balance || 0).toFixed(4)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">BILLING PERIOD</div>
                  <div className="font-semibold text-[#16191C] mt-1">
                    {formatTimestamp(billingBalance.period_start)}
                  </div>
                  <div className="text-[10px] text-[#525A65] mt-0.5">
                    to {formatTimestamp(billingBalance.period_end)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <div className="text-[#525A65] text-[10px]">JOB LIMITS</div>
                  <div className="font-semibold text-[#16191C] mt-1 tabular-nums">
                    {billingBalance.max_jobs_per_day} jobs/day
                  </div>
                  <div className="text-[10px] text-[#525A65] mt-0.5 tabular-nums">
                    {billingBalance.max_concurrent_jobs} concurrent max
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono text-[#525A65]">
                {billingBalanceError ||
                  'No active credit balance or plan assigned to this account yet.'}
              </div>
            )}
          </div>

          {/* Itemized Usage Table + Presets + Date Range Filter */}
          <div className="space-y-4">
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
              <div>
                <h2 className="font-semibold text-base text-[#16191C]">Itemized Usage History</h2>
                <p className="text-xs font-mono text-[#525A65] mt-0.5 tabular-nums">
                  {usageRecords.length} records • LLM Cost: ${totalLlmCost.toFixed(6)} • Total
                  Charged: ${totalCharged.toFixed(6)}
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                {/* Quick Presets */}
                <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[#E5E7EB] text-xs font-medium">
                  {[
                    { key: 'all', label: 'All Time' },
                    { key: '7d', label: '7 Days' },
                    { key: '30d', label: '30 Days' },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => handlePreset(p.key)}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                        activePreset === p.key
                          ? 'bg-[#16191C] text-white font-semibold'
                          : 'text-[#525A65] hover:text-[#16191C]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleFilterSubmit} className="flex flex-wrap items-end gap-2">
                  <div>
                    <label
                      htmlFor="billing-from"
                      className="block text-[11px] font-medium text-[#525A65] mb-1"
                    >
                      From
                    </label>
                    <input
                      id="billing-from"
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="forge-field px-2.5 py-1.5 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="billing-to"
                      className="block text-[11px] font-medium text-[#525A65] mb-1"
                    >
                      To
                    </label>
                    <input
                      id="billing-to"
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="forge-field px-2.5 py-1.5 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={usageLoading}
                    className="btn-forge btn-forge-primary min-h-[34px] px-4 py-1.5 rounded-lg text-xs disabled:opacity-50"
                  >
                    Apply
                  </button>
                </form>
              </div>
            </div>

            <div className="forge-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F7F7] text-[#525A65] uppercase font-mono text-[11px] border-b border-[#E5E7EB]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Record ID</th>
                      <th className="px-4 py-3 font-semibold">Job</th>
                      <th className="px-4 py-3 font-semibold">LLM Cost ($)</th>
                      <th className="px-4 py-3 font-semibold">Amount Charged ($)</th>
                      <th className="px-4 py-3 font-semibold">Created At</th>
                      <th className="px-4 py-3 font-semibold text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {usageRecords.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="px-4 py-10 text-center font-mono text-[#525A65]">
                          {usageLoading
                            ? 'Loading usage records...'
                            : 'No usage records found for this range.'}
                        </td>
                      </tr>
                    ) : (
                      usageRecords.map((record) => (
                        <tr key={record.id} className="hover:bg-[#F7F7F7]/75 transition-colors">
                          <td className="px-4 py-3.5 font-mono text-[#525A65] tabular-nums">
                            #{record.id}
                          </td>
                          <td className="px-4 py-3.5 font-mono font-semibold text-[#16191C]">
                            <button
                              type="button"
                              onClick={() => openJobDetail(record.job)}
                              className="text-[#2C89FC] hover:underline cursor-pointer"
                            >
                              #job-{record.job}
                            </button>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[#16191C] tabular-nums">
                            ${Number.parseFloat(record.llm_cost || 0).toFixed(6)}
                          </td>
                          <td className="px-4 py-3.5 font-mono font-semibold text-emerald-700 tabular-nums">
                            ${Number.parseFloat(record.amount_charged || 0).toFixed(6)}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[#525A65]">
                            {formatTimestamp(record.created_at)}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openDiffsExplorer(record.job)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EBF4FF] text-[#2C89FC] border border-[#2C89FC]/25 rounded-lg text-[11px] font-medium cursor-pointer"
                              >
                                <FileDiff className="w-3 h-3" />
                                <span>Diff</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openJobDetail(record.job, 'console')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#16191C] text-white rounded-lg text-[11px] font-medium cursor-pointer"
                              >
                                <Terminal className="w-3 h-3" />
                                <span>Logs</span>
                              </button>
                            </div>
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
