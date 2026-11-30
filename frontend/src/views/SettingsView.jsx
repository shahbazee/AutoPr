import React from 'react';
import { API_BASE_URL } from '../config';
import { useApp } from '../context/AppContext';

export default function SettingsView() {
  const {
    user,
    displayUsername,
    isAuthenticated,
    loginWithGitHub,
    disconnectGitHubAccount,
    healthStatus,
    checkHealth,
    usageRecords,
  } = useApp();

  const handleDisconnect = () => {
    if (window.confirm(`Disconnect GitHub OAuth authorization for @${displayUsername || 'user'}?`)) {
      disconnectGitHubAccount();
    }
  };

  const totalSpend = usageRecords.reduce(
    (sum, r) => sum + (Number.parseFloat(r.amount_charged || r.llm_cost || 0) || 0),
    0
  );

  const isGitHubConnected = isAuthenticated && user?.github_connected !== false;
  const avatarInitial = displayUsername ? displayUsername.charAt(0).toUpperCase() : 'G';
  const backendOnline = healthStatus?.status === 'ok';

  return (
    <section className="page-view space-y-6 max-w-4xl mx-auto">
      <div className="pb-4 border-b border-[#1F2432]">
        <h1 className="text-2xl font-bold text-white font-['Plus_Jakarta_Sans']">Settings & Integrations</h1>
        <p className="text-xs text-[#94A3B8] mt-1">
          Configure GitHub OAuth credentials, API endpoint configuration, and Django REST Framework health.
        </p>
      </div>

      <div className="space-y-5">
        {/* Connected Account Card */}
        <div className="glass-card p-6 rounded-2xl border border-[#1F2432] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-rose-500 to-indigo-600 text-white flex items-center justify-center font-bold text-xl shadow-sm">
              {avatarInitial}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white font-['Plus_Jakarta_Sans']">
                  {isAuthenticated ? user?.username || displayUsername : 'Not Signed In'}
                </h3>
                <span
                  className={`text-[10px] font-mono border px-2 py-0.5 rounded font-bold ${
                    isGitHubConnected
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  }`}
                >
                  {isGitHubConnected ? 'CONNECTED' : 'DISCONNECTED'}
                </span>
              </div>
              <p className="text-xs font-mono text-[#94A3B8] mt-0.5">
                {isAuthenticated
                  ? `GitHub User: @${user?.github_login || displayUsername || 'unknown'}${user?.email ? ` • ${user.email}` : ''}`
                  : 'Connect your GitHub account via OAuth to authorize repository access'}
              </p>
            </div>
          </div>

          {isGitHubConnected ? (
            <button
              onClick={handleDisconnect}
              className="btn-saas px-3.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg text-xs font-semibold"
            >
              Disconnect GitHub
            </button>
          ) : (
            <button
              onClick={loginWithGitHub}
              className="btn-saas px-4 py-1.5 bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-lg text-xs font-bold"
            >
              Connect GitHub
            </button>
          )}
        </div>

        {/* API Base Config */}
        <div className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">Backend API Configuration</h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">Configured DRF API endpoint used for authenticated JWT requests.</p>
            </div>
            <span className="text-xs font-mono text-emerald-400">JWT Bearer Auth</span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={API_BASE_URL}
              className="flex-grow p-2.5 bg-[#11141D] border border-[#1F2432] rounded-lg text-xs font-mono text-slate-300 focus:outline-none focus:border-[#F43F5E]"
            />
            <button
              onClick={checkHealth}
              className="btn-saas px-3 py-2 bg-[#11141D] hover:bg-[#1A1F2E] text-[#94A3B8] hover:text-white border border-[#1F2432] rounded-lg text-xs"
            >
              Ping Health
            </button>
          </div>
        </div>

        {/* DRF Backend & Usage Health */}
        <div className="glass-card p-6 rounded-2xl border border-[#1F2432] space-y-4">
          <h3 className="font-bold text-sm text-white font-['Plus_Jakarta_Sans']">DRF Infrastructure Health</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
              <div className="text-[#94A3B8] text-[10px]">DJANGO REST FRAMEWORK</div>
              <div className={`font-bold mt-1 ${backendOnline ? 'text-emerald-400' : 'text-amber-400'}`}>
                {backendOnline ? 'Online (200 OK)' : healthStatus?.status === 'checking' ? 'Checking...' : 'Unavailable'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
              <div className="text-[#94A3B8] text-[10px]">BILLED USAGE RECORDS</div>
              <div className="text-emerald-400 font-bold mt-1">{usageRecords.length} Records</div>
            </div>
            <div className="p-3 rounded-lg bg-[#11141D] border border-[#1F2432]">
              <div className="text-[#94A3B8] text-[10px]">TOTAL ACCOUNT SPEND</div>
              <div className="text-emerald-400 font-bold mt-1">${totalSpend.toFixed(4)}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
