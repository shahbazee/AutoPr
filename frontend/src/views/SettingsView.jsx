import React, { useState } from 'react';
import { Check, Copy, RefreshCw, Shield, User } from 'lucide-react';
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

  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleDisconnect = () => {
    if (
      window.confirm(
        `Disconnect GitHub OAuth authorization for @${displayUsername || 'user'}?`
      )
    ) {
      disconnectGitHubAccount();
    }
  };

  const handleCopyApiUrl = () => {
    navigator.clipboard.writeText(API_BASE_URL);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const totalSpend = usageRecords.reduce(
    (sum, r) => sum + (Number.parseFloat(r.amount_charged || r.llm_cost || 0) || 0),
    0
  );

  const isGitHubConnected = isAuthenticated && user?.github_connected !== false;
  const backendOnline = healthStatus?.status === 'ok';

  return (
    <section className="page-view space-y-6 max-w-4xl mx-auto">
      <div className="pb-5 border-b border-[#E5E7EB]">
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
          Settings &amp; Integrations
        </h1>
        <p className="text-sm text-[#525A65] mt-1">
          Manage your GitHub OAuth authorization, Django REST endpoint, and infrastructure health.
        </p>
      </div>

      <div className="space-y-5">
        {/* Connected Account Card */}
        <div className="forge-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#2C89FC] text-white flex items-center justify-center shrink-0">
                <User className="w-6 h-6" strokeWidth={2} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-semibold text-base text-[#16191C]">
                    {isAuthenticated ? user?.username || displayUsername : 'Not Signed In'}
                  </h2>
                  <span
                    className={`text-[10px] font-mono border px-2.5 py-0.5 rounded-full font-semibold ${
                      isGitHubConnected
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {isGitHubConnected ? 'CONNECTED' : 'DISCONNECTED'}
                  </span>
                </div>
                <p className="text-xs font-mono text-[#525A65] mt-1">
                  {isAuthenticated
                    ? `GitHub User: @${user?.github_login || displayUsername || 'unknown'}${
                        user?.email ? ` • ${user.email}` : ''
                      }`
                    : 'Connect your GitHub account via OAuth to authorize repository access'}
                </p>
              </div>
            </div>

            {isGitHubConnected ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="btn-forge px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs"
              >
                Disconnect GitHub
              </button>
            ) : (
              <button
                type="button"
                onClick={loginWithGitHub}
                className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs"
              >
                Connect GitHub
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#525A65]">
            <span className="inline-flex items-center gap-1 text-[#16191C] font-sans font-medium mr-1">
              <Shield className="w-3.5 h-3.5 text-[#2C89FC]" />
              OAuth Scopes:
            </span>
            {['read:user', 'user:email', 'repo', 'admin:repo_hook'].map((scope) => (
              <span
                key={scope}
                className="px-2.5 py-0.5 rounded-full bg-[#F7F7F7] border border-[#E5E7EB] text-[#16191C]"
              >
                {scope}
              </span>
            ))}
          </div>
        </div>

        {/* API Base Config */}
        <div className="forge-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-sm text-[#16191C]">Backend API Configuration</h2>
              <p className="text-xs text-[#525A65] mt-0.5">
                Configured DRF API endpoint used for authenticated JWT requests.
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full shrink-0">
              JWT Bearer Auth
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              readOnly
              aria-label="Backend API Base URL"
              value={API_BASE_URL}
              className="forge-field flex-grow px-3 py-2.5 rounded-xl text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleCopyApiUrl}
              className="btn-forge btn-forge-secondary px-3.5 py-2 rounded-xl text-xs gap-1.5 shrink-0"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#525A65]" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={checkHealth}
              className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Ping Health</span>
            </button>
          </div>
        </div>

        {/* DRF Backend & Usage Health */}
        <div className="forge-card p-6 space-y-4">
          <h2 className="font-semibold text-sm text-[#16191C]">DRF Infrastructure Health</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
              <div className="text-[#525A65] text-[10px]">DJANGO REST FRAMEWORK</div>
              <div
                className={`font-semibold mt-1 ${
                  backendOnline ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {backendOnline
                  ? 'Online (200 OK)'
                  : healthStatus?.status === 'checking'
                    ? 'Checking...'
                    : 'Unavailable'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
              <div className="text-[#525A65] text-[10px]">BILLED USAGE RECORDS</div>
              <div className="text-[#16191C] font-semibold mt-1 tabular-nums">
                {usageRecords.length} Records
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
              <div className="text-[#525A65] text-[10px]">TOTAL ACCOUNT SPEND</div>
              <div className="text-[#2C89FC] font-semibold mt-1 tabular-nums">
                ${totalSpend.toFixed(4)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
