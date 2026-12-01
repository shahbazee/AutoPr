import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Clock,
  Cpu,
  GitBranch,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useScrollReveal } from '../utils/scrollReveal';

const CHART_PALETTES = {
  indigo: {
    id: 'indigo',
    label: 'Indigo',
    swatch: '#4F46E5',
    primary: '#4F46E5',
    primaryLight: '#818CF8',
    primaryGrad: 'linear-gradient(180deg, #4338CA 0%, #6366F1 55%, #06B6D4 100%)',
    curveStroke: '#4F46E5',
    curveStopTop: 'rgba(79, 70, 229, 0.28)',
    curveStopMid: 'rgba(6, 182, 212, 0.08)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#059669',
    primary: '#059669',
    primaryLight: '#34D399',
    primaryGrad: 'linear-gradient(180deg, #047857 0%, #10B981 58%, #2DD4BF 100%)',
    curveStroke: '#059669',
    curveStopTop: 'rgba(5, 150, 105, 0.28)',
    curveStopMid: 'rgba(45, 212, 191, 0.08)',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt',
    swatch: '#1D4ED8',
    primary: '#1D4ED8',
    primaryLight: '#38BDF8',
    primaryGrad: 'linear-gradient(180deg, #1E40AF 0%, #2563EB 55%, #0EA5E9 100%)',
    curveStroke: '#1D4ED8',
    curveStopTop: 'rgba(29, 78, 216, 0.26)',
    curveStopMid: 'rgba(14, 165, 233, 0.08)',
  },
};

const SAMPLE_ANALYTICS = {
  kpis: {
    top_repo: { name: 'acme/web-platform', job_count: 24 },
    success_rate: { rate: 84.6, passed: 22, failed: 4, finished: 26 },
    avg_duration: { seconds: 94, label: '1m 34s', completed_count: 26 },
    total_spend: {
      amount: 1.428,
      llm_cost: 1.428,
      token_count: 342800,
      balance: 23.57,
      plan_name: 'Pro Developer',
    },
    counts: { jobs: 28, prs: 21, repos: 6, active_jobs: 2 },
  },
  distribution: {
    period: 'daily',
    total: 28,
    delta_pct: 36.4,
    avg_count: 2.0,
    avg_pass_rate: 84.6,
    buckets: [
      { key: '1', label: '17 Nov', total: 1, passed: 1, failed: 0, active: 0, pass_rate: 100 },
      { key: '2', label: '18 Nov', total: 2, passed: 2, failed: 0, active: 0, pass_rate: 100 },
      { key: '3', label: '19 Nov', total: 1, passed: 0, failed: 1, active: 0, pass_rate: 0 },
      { key: '4', label: '20 Nov', total: 3, passed: 3, failed: 0, active: 0, pass_rate: 100 },
      { key: '5', label: '21 Nov', total: 2, passed: 2, failed: 0, active: 0, pass_rate: 100 },
      { key: '6', label: '22 Nov', total: 1, passed: 1, failed: 0, active: 0, pass_rate: 100 },
      { key: '7', label: '23 Nov', total: 4, passed: 3, failed: 1, active: 0, pass_rate: 75 },
      { key: '8', label: '24 Nov', total: 2, passed: 2, failed: 0, active: 0, pass_rate: 100 },
      { key: '9', label: '25 Nov', total: 3, passed: 2, failed: 1, active: 0, pass_rate: 66.7 },
      { key: '10', label: '26 Nov', total: 2, passed: 2, failed: 0, active: 0, pass_rate: 100 },
      { key: '11', label: '27 Nov', total: 3, passed: 2, failed: 1, active: 0, pass_rate: 66.7 },
      { key: '12', label: '28 Nov', total: 1, passed: 1, failed: 0, active: 0, pass_rate: 100 },
      { key: '13', label: '29 Nov', total: 1, passed: 1, failed: 0, active: 0, pass_rate: 100 },
      { key: '14', label: '30 Nov', total: 2, passed: 0, failed: 0, active: 2, pass_rate: 0 },
    ],
  },
  pass_gauge: { score: 85, passed: 22, active: 2, failed: 4, total: 28 },
  repo_quality: [
    { id: 1, name: 'acme/web-platform', total: 11, pr_opened: 8, done: 1, active: 1, retrying: 0, failed: 1 },
    { id: 2, name: 'acme/api-gateway', total: 7, pr_opened: 5, done: 1, active: 0, retrying: 0, failed: 1 },
    { id: 3, name: 'acme/billing-worker', total: 5, pr_opened: 3, done: 1, active: 0, retrying: 1, failed: 0 },
    { id: 4, name: 'acme/auth-service', total: 3, pr_opened: 2, done: 0, active: 0, retrying: 0, failed: 1 },
    { id: 5, name: 'acme/cli-tools', total: 2, pr_opened: 1, done: 0, active: 0, retrying: 0, failed: 1 },
  ],
  top_topics: [
    { text: 'OAuth-Callback', count: 6, weight: 1.0 },
    { text: 'OTP-Redirect', count: 5, weight: 0.92 },
    { text: 'Pytest-Fixtures', count: 4, weight: 0.84 },
    { text: 'JWT-Refresh', count: 4, weight: 0.78 },
    { text: 'Webhook-Verify', count: 3, weight: 0.7 },
    { text: 'Docker-Timeout', count: 3, weight: 0.65 },
    { text: 'Rate-Limiter', count: 2, weight: 0.56 },
    { text: 'Serializer-Schema', count: 2, weight: 0.5 },
  ],
  trigger_breakdown: [
    { key: 'issue', label: 'GitHub Issues', passed: 14, active: 1, failed: 2, total: 17, score: 88 },
    { key: 'custom', label: 'Custom Prompts', passed: 5, active: 1, failed: 1, total: 7, score: 83 },
    { key: 'comment', label: '@autopr Comments', passed: 3, active: 0, failed: 1, total: 4, score: 75 },
  ],
  pr_states: { total: 21, open: 6, merged: 13, closed: 2 },
  attempts_dist: [
    { label: 'Attempt 1', calls: 26, tokens: 198400, cost: 0.824, avg_latency_ms: 2140, pass_rate: 76.9 },
    { label: 'Attempt 2', calls: 8, tokens: 96200, cost: 0.412, avg_latency_ms: 2490, pass_rate: 62.5 },
    { label: 'Attempt 3', calls: 3, tokens: 48200, cost: 0.192, avg_latency_ms: 2710, pass_rate: 66.7 },
  ],
  models_dist: [
    { model: 'grok-code-fast-1', calls: 28, tokens: 264100, cost: 1.092, avg_latency_ms: 2210 },
    { model: 'grok-3-beta', calls: 9, tokens: 78700, cost: 0.336, avg_latency_ms: 2640 },
  ],
  spectrum: {
    total: 28,
    items: [
      { key: 'pr_opened', label: 'PR Opened', count: 19, color: '#4F46E5' },
      { key: 'done', label: 'Completed', count: 3, color: '#10B981' },
      { key: 'active', label: 'Running', count: 2, color: '#F59E0B' },
      { key: 'failed', label: 'Failed', count: 3, color: '#F43F5E' },
      { key: 'cancelled', label: 'Cancelled', count: 1, color: '#64748B' },
    ],
  },
};

const SAMPLE_MONTHLY_DISTRIBUTION = {
  period: 'monthly',
  total: 107,
  delta_pct: 16.7,
  avg_count: 17.8,
  avg_pass_rate: 84.6,
  buckets: [
    { key: 'm1', label: 'Jun', total: 8, passed: 6, failed: 2, active: 0, pass_rate: 75.0 },
    { key: 'm2', label: 'Jul', total: 12, passed: 10, failed: 2, active: 0, pass_rate: 83.3 },
    { key: 'm3', label: 'Aug', total: 16, passed: 14, failed: 2, active: 0, pass_rate: 87.5 },
    { key: 'm4', label: 'Sep', total: 19, passed: 16, failed: 3, active: 0, pass_rate: 84.2 },
    { key: 'm5', label: 'Oct', total: 24, passed: 21, failed: 3, active: 0, pass_rate: 87.5 },
    { key: 'm6', label: 'Nov', total: 28, passed: 22, failed: 4, active: 2, pass_rate: 84.6 },
  ],
};

export default function DashboardView() {
  const {
    isAuthenticated,
    loginWithGitHub,
    analyticsData,
    analyticsError,
    analyticsFilters,
    loadAnalytics,
    navigateTo,
    setIsCustomTaskModalOpen,
  } = useApp();

  const rootRef = useRef(null);
  const [subTab, setSubTab] = useState('insight');
  const [metricMode, setMetricMode] = useState('count');
  const [chartType, setChartType] = useState('columns');
  const [paletteId, setPaletteId] = useState('indigo');
  const [statusFilter, setStatusFilter] = useState('all');
  const [useSamplePreview, setUseSamplePreview] = useState(false);
  const [samplePeriod, setSamplePeriod] = useState('daily');
  const [hoveredBucket, setHoveredBucket] = useState(null);

  const palette = CHART_PALETTES[paletteId] || CHART_PALETTES.indigo;
  const showSample = !isAuthenticated || useSamplePreview;
  const data = showSample ? SAMPLE_ANALYTICS : analyticsData || SAMPLE_ANALYTICS;
  const isWaitingRealData = isAuthenticated && !useSamplePreview && !analyticsData;
  const activePeriod = showSample ? samplePeriod : analyticsFilters.period || 'daily';
  const activeDistribution =
    showSample && samplePeriod === 'monthly'
      ? SAMPLE_MONTHLY_DISTRIBUTION
      : data.distribution;

  useScrollReveal(rootRef, `${subTab}-${showSample}-${Boolean(analyticsData)}`);

  const distBuckets = useMemo(
    () => activeDistribution?.buckets || [],
    [activeDistribution]
  );

  const chartSeries = useMemo(() => {
    const rawItems = distBuckets.map((b, idx) => {
      const val =
        metricMode === 'rate'
          ? Number(b.pass_rate || 0)
          : statusFilter === 'passed'
            ? Number(b.passed || 0)
            : statusFilter === 'failed'
              ? Number(b.failed || 0)
              : Number(b.total || 0);
      return { ...b, idx, val };
    });

    const rawMax = Math.max(0, ...rawItems.map((i) => i.val));
    const maxScale =
      metricMode === 'rate'
        ? 100
        : rawMax <= 4
          ? 4
          : Math.ceil(rawMax / 2) * 2;

    let peakItem = null;
    for (const item of rawItems) {
      if (item.val > 0 && (!peakItem || item.val > peakItem.val)) {
        peakItem = item;
      }
    }
    const activeSlots = rawItems.filter((i) => i.val > 0).length;

    return {
      items: rawItems,
      maxScale,
      midScale: metricMode === 'rate' ? 50 : Math.round(maxScale / 2),
      peakKey: peakItem?.key ?? null,
      peakLabel: peakItem?.label ?? null,
      peakVal: peakItem?.val ?? 0,
      activeSlots,
    };
  }, [distBuckets, metricMode, statusFilter]);

  const maxBarValue = chartSeries.maxScale;

  const avgLineValue =
    metricMode === 'rate'
      ? activeDistribution?.avg_pass_rate || 0
      : activeDistribution?.avg_count || 0;
  const avgLinePct = Math.min(92, Math.max(4, (avgLineValue / maxBarValue) * 100));

  const splinePaths = useMemo(() => {
    const n = chartSeries.items.length;
    if (n === 0) return { line: '', area: '', pts: [] };
    const W = 800;
    const H = 220;
    const pts = chartSeries.items.map((item, i) => {
      const x = n === 1 ? W / 2 : ((i + 0.5) / n) * W;
      const yRatio = Math.min(1, Math.max(0, item.val / maxBarValue));
      const y = H - yRatio * (H - 12) - 4;
      return {
        ...item,
        x,
        y,
        xPct: ((i + 0.5) / n) * 100,
        yPct: ((H - y) / H) * 100,
      };
    });

    if (pts.length === 1) {
      return {
        line: `M ${pts[0].x} ${pts[0].y}`,
        area: '',
        pts,
      };
    }

    let line = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i += 1) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cpX = ((prev.x + curr.x) / 2).toFixed(1);
      line += ` C ${cpX} ${prev.y.toFixed(1)}, ${cpX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${H} L ${pts[0].x.toFixed(1)} ${H} Z`;
    return { line, area, pts };
  }, [chartSeries.items, maxBarValue]);

  const handleFilterChange = (patch) => {
    loadAnalytics(patch);
  };

  const kpis = data.kpis;
  const gauge = data.pass_gauge;
  const repoRows = data.repo_quality || [];
  const prStates = data.pr_states || { total: 0, open: 0, merged: 0, closed: 0 };
  const attemptsDist = data.attempts_dist || [];
  const modelsDist = data.models_dist || [];
  const doneSegmentColor = paletteId === 'emerald' ? '#0EA5E9' : '#10B981';

  const maxAttemptCalls = Math.max(1, ...attemptsDist.map((a) => a.calls));

  return (
    <section ref={rootRef} className="page-view space-y-6">
      {/* Top Sub-Tab & Global Filter Bar (VoC Analytics Shell Pattern) */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#16191C]">
              Engineering Analytics Dashboard
            </h1>
            {showSample && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-[#EBF4FF] text-[#2C89FC] px-2.5 py-0.5 rounded-full font-semibold border border-[#2C89FC]/25">
                <Sparkles className="w-3 h-3" />
                <span>{isAuthenticated ? 'Sample Preview Mode' : 'Interactive Demo'}</span>
              </span>
            )}
          </div>
          <p className="text-sm text-[#525A65] mt-1">
            Real-time PR success rates, repository health, token spend, and sandbox attempt telemetry.
          </p>
        </div>

        {/* Sub-Navigation Pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[#E5E7EB] text-xs font-medium">
            {[
              { id: 'insight', label: 'PR Insights' },
              { id: 'repos', label: 'Repo Quality' },
              { id: 'llm', label: 'LLM & Latency' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[#EBF4FF] text-[#2C89FC] font-semibold'
                    : 'text-[#525A65] hover:text-[#16191C]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setUseSamplePreview((prev) => !prev)}
              className="btn-forge btn-forge-secondary min-h-[36px] px-3 py-1.5 rounded-xl text-xs"
            >
              {useSamplePreview ? 'Show Live Data' : 'Sample Preview'}
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              isAuthenticated ? setIsCustomTaskModalOpen(true) : loginWithGitHub()
            }
            className="btn-forge btn-forge-primary min-h-[36px] px-4 py-1.5 rounded-xl text-xs gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.25} />
            <span>New Job</span>
          </button>
        </div>
      </div>

      {/* Unauthenticated Callout Banner */}
      {!isAuthenticated && (
        <div className="forge-sky-card p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-[#16191C]">
              Viewing Interactive Sample Telemetry
            </div>
            <p className="text-xs text-[#4B5563]">
              Connect your GitHub account to replace sample metrics with live analytics from your synced repositories and PR jobs.
            </p>
          </div>
          <button
            type="button"
            onClick={loginWithGitHub}
            className="btn-forge btn-forge-primary px-4 py-2 rounded-xl text-xs shrink-0"
          >
            Connect GitHub Account
          </button>
        </div>
      )}

      {analyticsError && isAuthenticated && !useSamplePreview && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
          {analyticsError}
        </div>
      )}

      {isWaitingRealData ? (
        <div className="forge-card p-10 text-center text-xs font-mono text-[#525A65]">
          Loading PostgreSQL analytics telemetry...
        </div>
      ) : (
        <>
          {/* ROW 1: 4 TOP KPI CARDS (VoC Top Channel / Source / Type / SQL Equivalent) */}
          <div data-reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="forge-card-interactive p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#525A65] font-medium">
                <span>Top Repository</span>
                <span className="w-7 h-7 rounded-lg bg-[#EBF4FF] text-[#2C89FC] flex items-center justify-center">
                  <GitBranch className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-lg font-bold text-[#16191C] truncate">
                {kpis.top_repo?.name || 'No repos synced'}
              </div>
              <div className="text-xs text-[#525A65] font-mono tabular-nums">
                {kpis.top_repo?.job_count || 0} autonomous runs
              </div>
            </div>

            <div className="forge-card-interactive p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#525A65] font-medium">
                <span>PR Success Rate</span>
                <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-2xl font-bold text-[#16191C] tabular-nums">
                {kpis.success_rate?.rate ?? 0}%
              </div>
              <div className="text-xs text-[#525A65] font-mono tabular-nums">
                {kpis.success_rate?.passed || 0} passed / {kpis.success_rate?.failed || 0} failed
              </div>
            </div>

            <div className="forge-card-interactive p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#525A65] font-medium">
                <span>Avg Execution Time</span>
                <span className="w-7 h-7 rounded-lg bg-[#EBF4FF] text-[#2C89FC] flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-2xl font-bold text-[#16191C] tabular-nums">
                {kpis.avg_duration?.label || '0s'}
              </div>
              <div className="text-xs text-[#525A65] font-mono tabular-nums">
                Across {kpis.avg_duration?.completed_count || 0} finished jobs
              </div>
            </div>

            <div className="forge-card-interactive p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#525A65] font-medium">
                <span>Total LLM Spend</span>
                <span className="w-7 h-7 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-[#16191C] flex items-center justify-center">
                  <Wallet className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-2xl font-bold text-[#16191C] font-mono tabular-nums">
                ${Number(kpis.total_spend?.amount || 0).toFixed(4)}
              </div>
              <div className="text-xs text-[#525A65] font-mono tabular-nums">
                {(kpis.total_spend?.token_count || 0).toLocaleString()} tokens •{' '}
                {kpis.total_spend?.plan_name || 'Free'}
              </div>
            </div>
          </div>

          {/* ROW 2: FULL-WIDTH TIME-SERIES DISTRIBUTION VIEW */}
          {subTab !== 'llm' && (
            <div data-reveal className="forge-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#16191C]">
                      Job &amp; PR Distribution View
                    </span>
                    {chartSeries.peakLabel && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-[#F7F7F7] text-[#16191C] px-2.5 py-0.5 rounded-full border border-[#E5E7EB]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16191C]" />
                        <span>
                          Peak: {chartSeries.peakLabel} ({chartSeries.peakVal}
                          {metricMode === 'rate' ? '%' : ''})
                        </span>
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-[#525A65] bg-[#F7F7F7] px-2.5 py-0.5 rounded-full border border-[#E5E7EB]">
                      {chartSeries.activeSlots} / {chartSeries.items.length} active{' '}
                      {activePeriod === 'monthly' ? 'months' : 'days'}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl font-bold text-[#16191C] tracking-[-0.03em] tabular-nums">
                      {(activeDistribution?.total || 0).toLocaleString()}
                    </span>
                    <span
                      className={`text-xs font-semibold font-mono ${
                        (activeDistribution?.delta_pct || 0) >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {(activeDistribution?.delta_pct || 0) >= 0 ? '+' : ''}
                      {activeDistribution?.delta_pct || 0}% vs prior window
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {/* Chart Color Palette Selector */}
                  <div
                    role="group"
                    aria-label="Chart color palette"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]"
                  >
                    {Object.values(CHART_PALETTES).map((p) => {
                      const active = paletteId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPaletteId(p.id)}
                          aria-label={`${p.label} palette`}
                          title={`${p.label} palette`}
                          className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                            active
                              ? 'scale-110 ring-2 ring-offset-1 ring-[#16191C]'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: p.swatch }}
                        />
                      );
                    })}
                  </div>

                  {/* Columns / Curve View Toggle */}
                  <div className="inline-flex items-center p-1 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                    {[
                      { key: 'columns', label: 'Cols', icon: BarChart3 },
                      { key: 'curve', label: 'Curve', icon: TrendingUp },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setChartType(opt.key)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                            chartType === opt.key
                              ? 'bg-[#16191C] text-white shadow-xs'
                              : 'text-[#525A65] hover:text-[#16191C]'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* M / D Toggle */}
                  <div className="inline-flex items-center p-1 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                    {[
                      { key: 'monthly', label: 'M' },
                      { key: 'daily', label: 'D' },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          showSample
                            ? setSamplePeriod(opt.key)
                            : handleFilterChange({ period: opt.key })
                        }
                        className={`px-2.5 py-1 rounded-lg font-mono font-semibold cursor-pointer transition-colors ${
                          activePeriod === opt.key
                            ? 'bg-white text-[#16191C] shadow-xs border border-[#E5E7EB]'
                            : 'text-[#525A65]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* # / % Toggle */}
                  <div className="inline-flex items-center p-1 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                    {[
                      { key: 'count', label: '#' },
                      { key: 'rate', label: '%' },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setMetricMode(opt.key)}
                        className={`px-2.5 py-1 rounded-lg font-mono font-semibold cursor-pointer transition-colors ${
                          metricMode === opt.key
                            ? 'bg-white text-[#16191C] shadow-xs border border-[#E5E7EB]'
                            : 'text-[#525A65]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <select
                    aria-label="Filter chart outcome"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="forge-field px-2.5 py-1.5 rounded-xl text-xs font-medium"
                  >
                    <option value="all">All Runs</option>
                    <option value="passed">Passed / PR Opened</option>
                    <option value="failed">Failed / Cancelled</option>
                  </select>
                </div>
              </div>

              {/* Outcome Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525A65] pb-1 border-b border-[#F1F3F5]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#16191C]">
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: palette.primary }}
                    />
                    <span>{metricMode === 'rate' ? 'Sandbox Pass Rate (%)' : 'Passed / PR Opened'}</span>
                  </span>
                  {statusFilter === 'all' && metricMode === 'count' && (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
                        <span>Running</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#F43F5E]" />
                        <span>Failed / Cancelled</span>
                      </span>
                    </>
                  )}
                </div>
                <span className="font-mono text-[10px] text-[#6B7280]">
                  Hover any {activePeriod === 'monthly' ? 'month' : 'day'} for telemetry breakdown
                </span>
              </div>

              {/* Chart Canvas with Y-Axis, Slotted Columns or SVG Spline Curve */}
              <div className="pt-2 pb-1">
                <div className="flex items-stretch gap-2">
                  {/* Left Y-Axis Ticks */}
                  <div className="w-8 shrink-0 h-60 flex flex-col justify-between items-end pr-1.5 text-[10px] font-mono text-[#6B7280] tabular-nums select-none">
                    <span>
                      {chartSeries.maxScale}
                      {metricMode === 'rate' ? '%' : ''}
                    </span>
                    <span>
                      {chartSeries.midScale}
                      {metricMode === 'rate' ? '%' : ''}
                    </span>
                    <span>0</span>
                  </div>

                  {/* Interactive Plot Frame */}
                  <div className="flex-1 min-w-0 relative h-60 border-b border-[#E5E7EB]">
                    {/* Horizontal Guide Lines */}
                    <div className="absolute inset-x-0 top-0 border-t border-dashed border-[#EEF0F4] pointer-events-none" />
                    <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#EEF0F4] pointer-events-none" />

                    {/* Avg Benchmark Line */}
                    <div
                      className="absolute left-0 right-0 border-t border-dashed border-[#16191C]/35 pointer-events-none z-10 flex items-center"
                      style={{ bottom: `${avgLinePct}%` }}
                    >
                      <span className="-translate-y-1/2 ml-1.5 px-2 py-0.5 rounded-full bg-[#16191C] text-white text-[10px] font-mono font-semibold shadow-xs">
                        Avg {avgLineValue}
                        {metricMode === 'rate' ? '%' : ''}
                      </span>
                    </div>

                    {chartType === 'columns' ? (
                      <div className="relative z-10 h-full flex items-end gap-1.5 sm:gap-2.5 px-0.5">
                        {chartSeries.items.map((b, idx) => {
                          const isPeak = b.key === chartSeries.peakKey;
                          const isHovered = hoveredBucket?.key === b.key;
                          const totalSeg = Math.max(1, b.passed + b.active + b.failed);
                          const heightPct = b.val > 0 ? Math.max(8, (b.val / maxBarValue) * 100) : 0;
                          const isStacked = statusFilter === 'all' && metricMode === 'count';
                          const edgePosClass =
                            idx <= 1
                              ? 'left-0'
                              : idx >= chartSeries.items.length - 2
                                ? 'right-0'
                                : 'left-1/2 -translate-x-1/2';

                          return (
                            <div
                              key={b.key || idx}
                              onMouseEnter={() => setHoveredBucket({ ...b, displayVal: b.val })}
                              onMouseLeave={() => setHoveredBucket(null)}
                              className="flex-1 min-w-0 h-full relative flex flex-col justify-end items-center cursor-pointer group"
                            >
                              {/* Track Slot Backdrop */}
                              <div
                                className={`w-full max-w-[38px] h-full rounded-xl flex flex-col justify-end items-center px-0.5 pt-2 pb-0.5 transition-all duration-150 ${
                                  isHovered
                                    ? 'bg-[#EEF2FF]/90 ring-1 ring-[#4F46E5]/30'
                                    : 'bg-[#F6F8FB]/90 group-hover:bg-[#EEF2FF]/60'
                                }`}
                              >
                                {b.val > 0 ? (
                                  <>
                                    <span
                                      className={`text-[9px] sm:text-[10px] font-mono font-bold tabular-nums mb-1 inline-flex items-center gap-0.5 max-w-full truncate ${
                                        isPeak ? 'text-[#16191C]' : 'text-[#525A65]'
                                      }`}
                                    >
                                      {isPeak && (
                                        <span
                                          className="w-1.5 h-1.5 rounded-full shrink-0"
                                          style={{ backgroundColor: palette.primary }}
                                        />
                                      )}
                                      <span>
                                        {b.val}
                                        {metricMode === 'rate' ? '%' : ''}
                                      </span>
                                    </span>

                                    {isStacked ? (
                                      <div
                                        className="forge-bar-rise w-full rounded-lg overflow-hidden flex flex-col-reverse gap-[2px]"
                                        style={{
                                          height: `calc(${heightPct}% - 18px)`,
                                          minHeight: '10px',
                                          animationDelay: `${idx * 20}ms`,
                                        }}
                                      >
                                        {b.passed > 0 && (
                                          <div
                                            className="w-full rounded-sm"
                                            style={{
                                              height: `${(b.passed / totalSeg) * 100}%`,
                                              minHeight: '2px',
                                              background: palette.primaryGrad,
                                            }}
                                          />
                                        )}
                                        {b.active > 0 && (
                                          <div
                                            className="w-full rounded-sm bg-[#F59E0B]"
                                            style={{
                                              height: `${(b.active / totalSeg) * 100}%`,
                                              minHeight: '2px',
                                            }}
                                          />
                                        )}
                                        {b.failed > 0 && (
                                          <div
                                            className="w-full rounded-sm bg-[#F43F5E]"
                                            style={{
                                              height: `${(b.failed / totalSeg) * 100}%`,
                                              minHeight: '2px',
                                            }}
                                          />
                                        )}
                                      </div>
                                    ) : (
                                      <div
                                        className="forge-bar-rise w-full rounded-lg"
                                        style={{
                                          height: `calc(${heightPct}% - 18px)`,
                                          minHeight: '8px',
                                          animationDelay: `${idx * 20}ms`,
                                          background:
                                            statusFilter === 'failed'
                                              ? 'linear-gradient(180deg, #E11D48 0%, #FB7185 100%)'
                                              : palette.primaryGrad,
                                        }}
                                      />
                                    )}
                                  </>
                                ) : (
                                  <span
                                    aria-hidden="true"
                                    className="w-3 h-[3px] rounded-full bg-[#CBD5E1] mb-1.5"
                                  />
                                )}
                              </div>

                              {/* Edge-Safe Floating Telemetry Popover */}
                              {isHovered && (
                                <div
                                  className={`absolute -top-2 -translate-y-full z-30 min-w-[156px] px-3 py-2 rounded-xl bg-[#16191C] text-white text-[11px] font-mono shadow-xl pointer-events-none space-y-1 ${edgePosClass}`}
                                >
                                  <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-1">
                                    <span className="font-semibold text-white">{b.label}</span>
                                    <span className="text-[#93C5FD] font-bold">
                                      {b.val}
                                      {metricMode === 'rate' ? '%' : ' runs'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-emerald-300">
                                    <span>Passed / PR</span>
                                    <span>{b.passed}</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-amber-300">
                                    <span>Running</span>
                                    <span>{b.active}</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-rose-300">
                                    <span>Failed</span>
                                    <span>{b.failed}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      /* Spline Area Curve Mode */
                      <div className="relative z-10 h-full w-full">
                        <svg
                          viewBox="0 0 800 220"
                          preserveAspectRatio="none"
                          className="w-full h-full overflow-visible"
                          aria-label="Job and PR trend spline chart"
                        >
                          <defs>
                            <linearGradient id={`splineArea-${palette.id}-${statusFilter}`} x1="0" y1="0" x2="0" y2="1">
                              <stop
                                offset="0%"
                                stopColor={statusFilter === 'failed' ? 'rgba(225, 29, 72, 0.28)' : palette.curveStopTop}
                              />
                              <stop
                                offset="75%"
                                stopColor={statusFilter === 'failed' ? 'rgba(251, 113, 133, 0.06)' : palette.curveStopMid}
                              />
                              <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
                            </linearGradient>
                          </defs>
                          {splinePaths.area && (
                            <path
                              d={splinePaths.area}
                              fill={`url(#splineArea-${palette.id}-${statusFilter})`}
                            />
                          )}
                          {splinePaths.line && (
                            <path
                              d={splinePaths.line}
                              fill="none"
                              stroke={statusFilter === 'failed' ? '#E11D48' : palette.curveStroke}
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}
                        </svg>

                        {/* Circular Node Overlays (undistorted HTML circles aligned to points) */}
                        {splinePaths.pts.map((pt, idx) => {
                          const isHovered = hoveredBucket?.key === pt.key;
                          const isPeak = pt.key === chartSeries.peakKey;
                          const edgePosClass =
                            idx <= 1
                              ? 'left-0'
                              : idx >= splinePaths.pts.length - 2
                                ? 'right-0'
                                : 'left-1/2 -translate-x-1/2';

                          return (
                            <div
                              key={pt.key || idx}
                              onMouseEnter={() => setHoveredBucket({ ...pt, displayVal: pt.val })}
                              onMouseLeave={() => setHoveredBucket(null)}
                              className="absolute inset-y-0 cursor-pointer"
                              style={{
                                left: `${(idx / Math.max(1, splinePaths.pts.length)) * 100}%`,
                                width: `${100 / Math.max(1, splinePaths.pts.length)}%`,
                              }}
                            >
                              {isHovered && (
                                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] bg-[#16191C]/25 pointer-events-none" />
                              )}

                              {(pt.val > 0 || isHovered) && (
                                <div
                                  className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 flex items-center justify-center pointer-events-none"
                                  style={{ bottom: `${pt.yPct}%` }}
                                >
                                  {(isPeak || isHovered) && (
                                    <span className="absolute bottom-full mb-1.5 px-1.5 py-0.5 rounded bg-[#16191C] text-white text-[10px] font-mono font-semibold whitespace-nowrap shadow-xs">
                                      {pt.val}
                                      {metricMode === 'rate' ? '%' : ''}
                                    </span>
                                  )}
                                  <span
                                    className={`rounded-full border-2 border-white shadow-sm transition-transform ${
                                      isHovered ? 'w-3.5 h-3.5 scale-110' : 'w-2.5 h-2.5'
                                    }`}
                                    style={{
                                      backgroundColor:
                                        statusFilter === 'failed' ? '#E11D48' : palette.primary,
                                    }}
                                  />
                                </div>
                              )}

                              {isHovered && (
                                <div
                                  className={`absolute -top-2 -translate-y-full z-30 min-w-[156px] px-3 py-2 rounded-xl bg-[#16191C] text-white text-[11px] font-mono shadow-xl pointer-events-none space-y-1 ${edgePosClass}`}
                                >
                                  <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-1">
                                    <span className="font-semibold text-white">{pt.label}</span>
                                    <span className="text-[#93C5FD] font-bold">
                                      {pt.val}
                                      {metricMode === 'rate' ? '%' : ' runs'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-emerald-300">
                                    <span>Passed / PR</span>
                                    <span>{pt.passed}</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-amber-300">
                                    <span>Running</span>
                                    <span>{pt.active}</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-rose-300">
                                    <span>Failed</span>
                                    <span>{pt.failed}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* X-Axis Labels aligned with Plot Columns */}
                <div className="flex items-center gap-1.5 sm:gap-2.5 pl-10 pr-0.5 pt-2.5 overflow-hidden">
                  {chartSeries.items.map((b, idx) => (
                    <div
                      key={b.key || idx}
                      className={`flex-1 text-center text-[10px] font-mono truncate transition-colors ${
                        hoveredBucket?.key === b.key
                          ? 'text-[#16191C] font-bold'
                          : 'text-[#6B7280]'
                      }`}
                    >
                      {chartSeries.items.length > 16 && idx % 2 === 1 ? '' : b.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* LOWER BENTO: ONLY 2 HIGH-SIGNAL, ACTIONABLE PANELS */}
          <div data-reveal className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 1. Repository Health & Delivery (with Interactive Repo Filter) */}
            {subTab !== 'llm' && (
              <div
                style={{ '--stagger': 0 }}
                className={`reveal-item forge-card p-6 flex flex-col justify-between gap-5 ${
                  subTab === 'repos' ? 'lg:col-span-12' : 'lg:col-span-6'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-sm font-semibold text-[#16191C]">
                      Repository Health &amp; Delivery
                    </h2>
                    <span
                      className={`text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full border tabular-nums ${
                        (gauge?.score || 0) >= 70
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : (gauge?.score || 0) >= 40
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {gauge?.score || 0}% Pass • {gauge?.passed || 0} ok / {gauge?.failed || 0} fail
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {analyticsFilters.repo && isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => handleFilterChange({ repo: '' })}
                        className="text-[11px] font-mono font-medium text-[#525A65] hover:text-[#16191C] cursor-pointer"
                      >
                        Clear filter
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigateTo('repos')}
                      className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline"
                      style={{ color: palette.primary }}
                    >
                      <span>All Repos</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {repoRows.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono text-[#525A65] text-center">
                    Run autonomous jobs on synced repositories to view repository health metrics.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {repoRows.map((row, idx) => {
                      const rowTot = Math.max(1, row.total);
                      const rowPassed = (row.pr_opened || 0) + (row.done || 0);
                      const rowFinished = rowPassed + (row.failed || 0);
                      const rowPassPct =
                        rowFinished > 0 ? Math.round((rowPassed / rowFinished) * 100) : 0;
                      const isFilteredRepo =
                        isAuthenticated && analyticsFilters.repo === String(row.id);

                      return (
                        <button
                          key={row.id || idx}
                          type="button"
                          onClick={() => {
                            if (isAuthenticated && !useSamplePreview) {
                              handleFilterChange({
                                repo: isFilteredRepo ? '' : String(row.id),
                              });
                            } else {
                              navigateTo('repos');
                            }
                          }}
                          title={
                            isAuthenticated && !useSamplePreview
                              ? 'Click to filter dashboard to this repository'
                              : 'Open Repositories'
                          }
                          className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-2 ${
                            isFilteredRepo
                              ? 'bg-[#EEF2FF]/75 border-[#4F46E5]/40'
                              : 'bg-[#F9FAFB] border-[#E5E7EB] hover:bg-white hover:border-[#D1D5DB]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-[#16191C] truncate">
                              {idx + 1}. {row.name}
                            </span>
                            <span className="flex items-center gap-2 font-mono shrink-0 tabular-nums">
                              <span className="text-[11px] text-[#525A65]">
                                {rowPassed} ok · {row.failed || 0} fail
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[11px] font-bold text-[#16191C]">
                                {rowPassPct}%
                              </span>
                            </span>
                          </div>

                          <div className="h-2.5 w-full rounded-full bg-[#E5E7EB]/80 overflow-hidden flex gap-0.5">
                            {row.pr_opened > 0 && (
                              <div
                                className="h-full"
                                style={{
                                  width: `${(row.pr_opened / rowTot) * 100}%`,
                                  backgroundColor: palette.primary,
                                }}
                                title={`PR Opened: ${row.pr_opened}`}
                              />
                            )}
                            {row.done > 0 && (
                              <div
                                className="h-full"
                                style={{
                                  width: `${(row.done / rowTot) * 100}%`,
                                  backgroundColor: doneSegmentColor,
                                }}
                                title={`Done: ${row.done}`}
                              />
                            )}
                            {(row.active > 0 || row.retrying > 0) && (
                              <div
                                className="bg-amber-400 h-full"
                                style={{
                                  width: `${(((row.active || 0) + (row.retrying || 0)) / rowTot) * 100}%`,
                                }}
                                title={`Active / Retrying: ${(row.active || 0) + (row.retrying || 0)}`}
                              />
                            )}
                            {row.failed > 0 && (
                              <div
                                className="bg-rose-500 h-full"
                                style={{ width: `${(row.failed / rowTot) * 100}%` }}
                                title={`Failed: ${row.failed}`}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB] text-[11px] text-[#525A65]">
                  <div className="flex flex-wrap items-center gap-3.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: palette.primary }}
                      />
                      PR Opened
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: doneSegmentColor }}
                      />
                      Done
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      Active
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                      Failed
                    </span>
                  </div>

                  <span className="font-mono tabular-nums text-[#16191C]">
                    PRs: {prStates.open || 0} open · {prStates.merged || 0} merged
                  </span>
                </div>
              </div>
            )}

            {/* 2. Execution & Model Telemetry */}
            {subTab !== 'repos' && (
              <div
                style={{ '--stagger': 1 }}
                className={`reveal-item forge-card p-6 flex flex-col justify-between gap-5 ${
                  subTab === 'llm' ? 'lg:col-span-12' : 'lg:col-span-6'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center"
                      style={{
                        backgroundColor: `${palette.primary}15`,
                        color: palette.primary,
                      }}
                    >
                      <Cpu className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-[#16191C]">
                        Retry Attempts &amp; Model Telemetry
                      </h2>
                      <p className="text-[11px] text-[#6B7280]">
                        Inference calls, pass rate, and latency across sandbox retry loops
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('jobs')}
                    className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline shrink-0"
                    style={{ color: palette.primary }}
                  >
                    <span>Jobs Queue</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {attemptsDist.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#F7F7F7] border border-[#E5E7EB] text-xs font-mono text-[#525A65] text-center">
                    No LLM inference calls recorded yet.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Attempt Efficiency Columns */}
                    <div className="grid grid-cols-3 gap-3 items-end pt-2 border-b border-[#E5E7EB] pb-4">
                      {attemptsDist.map((att, idx) => {
                        const pct =
                          att.calls > 0
                            ? Math.max(18, (att.calls / maxAttemptCalls) * 100)
                            : 0;
                        return (
                          <div key={att.label} className="flex flex-col items-center gap-1.5">
                            <span className="text-xs font-mono font-bold text-[#16191C] tabular-nums">
                              {att.calls}
                            </span>
                            <div className="w-full max-w-[64px] h-28 flex items-end justify-center rounded-xl bg-[#F5F7FA] p-1.5 border border-[#EEF0F4]">
                              {pct > 0 ? (
                                <div
                                  className="forge-bar-rise w-full rounded-lg shadow-2xs"
                                  style={{
                                    height: `${pct}%`,
                                    animationDelay: `${idx * 60}ms`,
                                    background: palette.primaryGrad,
                                  }}
                                />
                              ) : (
                                <span className="w-4 h-[3px] rounded-full bg-[#CBD5E1] mb-1" />
                              )}
                            </div>
                            <span className="text-xs font-mono font-semibold text-[#16191C]">
                              {att.label}
                            </span>
                            <span className="text-[10px] font-mono text-[#525A65] tabular-nums">
                              {att.pass_rate ?? 0}% ok · {att.avg_latency_ms || 0}ms
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Model Rows */}
                    <div className="space-y-2">
                      {modelsDist.map((m) => (
                        <div
                          key={m.model}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono bg-[#F9FAFB] px-3.5 py-2.5 rounded-xl border border-[#E5E7EB]"
                        >
                          <span className="text-[#16191C] font-semibold truncate">{m.model}</span>
                          <div className="flex items-center gap-3 text-[11px] text-[#525A65] tabular-nums">
                            <span>{m.calls} calls</span>
                            <span>•</span>
                            <span>{m.avg_latency_ms}ms</span>
                            <span>•</span>
                            <span className="font-semibold text-[#16191C]">
                              ${Number(m.cost || 0).toFixed(4)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
