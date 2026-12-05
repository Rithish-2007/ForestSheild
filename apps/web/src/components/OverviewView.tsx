import {
  ArrowRight,
  BellRinging,
  CheckCircle,
  Compass,
  Pulse,
  TreeEvergreen,
  Warning,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AlertItem,
  AnalysisJob,
  NDVIResult,
  Region,
} from '../types/api';
import { DoubleBezelCard } from './DoubleBezelCard';
import { MotionButton } from './MotionButton';

interface OverviewViewProps {
  regions: Region[];
  jobs: AnalysisJob[];
  alerts: AlertItem[];
  latestNdviSeries: NDVIResult[];
  selectedRegionId: string | null;
  onSelectRegion: (regionId: string) => void;
  onNavigate: (tab: 'workspace' | 'alerts' | 'reports') => void;
}

export function OverviewView({
  regions,
  jobs,
  alerts,
  latestNdviSeries,
  selectedRegionId,
  onSelectRegion,
  onNavigate,
}: OverviewViewProps) {
  const totalAreaHa = regions.reduce((sum, r) => sum + (r.area || 0), 0);
  const openAlerts = alerts.filter((a) => a.status === 'OPEN').length;
  const completedJobs = jobs.filter((j) => j.status === 'COMPLETED').length;
  const latestNdvi =
    latestNdviSeries.length > 0
      ? latestNdviSeries[latestNdviSeries.length - 1].summary_stats.mean_ndvi
      : 0;

  const chartData = latestNdviSeries.map((obs) => ({
    date: obs.observation_date,
    meanNdvi: Number(obs.summary_stats.mean_ndvi.toFixed(3)),
    densePct: Number(obs.summary_stats.dense_forest_pct.toFixed(1)),
  }));

  const kpis = [
    {
      label: 'Monitored Canopy',
      value: `${Math.round(totalAreaHa).toLocaleString()} ha`,
      sub: `${regions.length} active regions`,
      icon: TreeEvergreen,
    },
    {
      label: 'Latest Mean NDVI',
      value: latestNdvi ? latestNdvi.toFixed(3) : '—',
      sub: 'Cloud-masked Sentinel-2',
      icon: Compass,
    },
    {
      label: 'Completed Pipelines',
      value: String(completedJobs),
      sub: `${jobs.length} total executions`,
      icon: Pulse,
    },
    {
      label: 'Open Field Alerts',
      value: String(openAlerts),
      sub: `${alerts.length} recorded detections`,
      icon: BellRinging,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <DoubleBezelCard innerClassName="p-6 md:p-8 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/12 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[#10B981]">
            <span>Decision-Support Telemetry</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-[#F3F6F1]">
            Automated forest cover surveillance across active conservation corridors.
          </h1>
          <p className="text-sm text-[#F3F6F1]/70">
            Select a region below to inspect Sentinel-2 NDVI layers, K-means cluster
            anomalies, or dispatch field verification alerts. Automated detections remain
            candidate warnings until verified.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <MotionButton
            variant="primary"
            withTrailingCircle
            onClick={() => onNavigate('workspace')}
          >
            Open Map Workbench
          </MotionButton>
          <MotionButton variant="secondary" onClick={() => onNavigate('reports')}>
            PDF Reports
          </MotionButton>
        </div>
      </DoubleBezelCard>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <DoubleBezelCard
              key={kpi.label}
              delay={idx * 0.05}
              innerClassName="p-5 flex items-start justify-between"
            >
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#F3F6F1]/55">
                  {kpi.label}
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-[#F3F6F1]">
                  {kpi.value}
                </div>
                <div className="mt-1 text-xs text-[#10B981]">{kpi.sub}</div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/12 text-[#10B981] ring-1 ring-[#10B981]/25">
                <Icon size={20} weight="duotone" />
              </div>
            </DoubleBezelCard>
          );
        })}
      </div>

      {/* Main Split: NDVI Trend + Active Monitored Regions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <DoubleBezelCard
          className="lg:col-span-7"
          innerClassName="p-6 space-y-4"
          delay={0.1}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F3F6F1]">
                Vegetation Index Trajectory (Mean NDVI)
              </h2>
              <p className="text-xs text-[#F3F6F1]/60">
                Temporal vegetation vitality across discovered Sentinel-2 L2A dates
              </p>
            </div>
            <span className="rounded-full bg-[#F3F6F1]/[0.06] px-2.5 py-1 font-mono text-[11px] text-[#10B981]">
              (NIR - Red) / (NIR + Red)
            </span>
          </div>

          <div className="h-64 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="ndviGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke="rgba(243,246,241,0.08)"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="date"
                    stroke="rgba(243,246,241,0.45)"
                    tick={{ fontSize: 11, fill: 'rgba(243,246,241,0.65)' }}
                  />
                  <YAxis
                    domain={[0, 1]}
                    stroke="rgba(243,246,241,0.45)"
                    tick={{ fontSize: 11, fill: 'rgba(243,246,241,0.65)' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1410',
                      borderColor: 'rgba(243,246,241,0.16)',
                      borderRadius: 12,
                      color: '#F3F6F1',
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="meanNdvi"
                    name="Mean NDVI"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#ndviGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#F3F6F1]/12 text-xs text-[#F3F6F1]/50">
                Run an analysis job on a region to populate the NDVI time-series.
              </div>
            )}
          </div>
        </DoubleBezelCard>

        <DoubleBezelCard
          className="lg:col-span-5"
          innerClassName="p-6 space-y-4"
          delay={0.14}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F3F6F1]">
              Monitored Forest Regions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] hover:underline cursor-pointer"
            >
              <span>Manage</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {regions.map((region) => {
              const selected = region.region_id === selectedRegionId;
              return (
                <button
                  key={region.region_id}
                  type="button"
                  onClick={() => onSelectRegion(region.region_id)}
                  className={`w-full rounded-xl p-3.5 text-left transition-all cursor-pointer ring-1 ${
                    selected
                      ? 'bg-[#10B981]/12 ring-[#10B981]/45'
                      : 'bg-[#0B1410]/70 ring-[#F3F6F1]/10 hover:ring-[#F3F6F1]/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F3F6F1] truncate">
                      {region.name}
                    </span>
                    <span className="font-mono text-[11px] text-[#10B981] shrink-0">
                      {Math.round(region.area).toLocaleString()} ha
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-[#F3F6F1]/55">
                    <span className="truncate">{region.description || 'Active watch polygon'}</span>
                    <span className="font-mono text-[10px] shrink-0 ml-2">
                      {region.crs}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </DoubleBezelCard>
      </div>

      {/* Bottom Split: Async Job Queue + Recent Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <DoubleBezelCard
          className="lg:col-span-6"
          innerClassName="p-6 space-y-4"
          delay={0.18}
        >
          <h2 className="text-base font-semibold text-[#F3F6F1]">
            Asynchronous Workflow Executions
          </h2>
          <div className="space-y-3">
            {jobs.slice(0, 4).map((job) => (
              <div
                key={job.job_id}
                className="rounded-xl bg-[#0B1410]/70 p-3.5 ring-1 ring-[#F3F6F1]/10 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#F3F6F1]/85">
                    {job.start_date} → {job.end_date}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      job.status === 'COMPLETED'
                        ? 'bg-[#10B981]/15 text-[#10B981]'
                        : job.status === 'FAILED'
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-[#F3F6F1]/10 text-[#F3F6F1]'
                    }`}
                  >
                    {job.status === 'COMPLETED' && <CheckCircle size={12} />}
                    {job.status}
                  </span>
                </div>
                <div className="text-xs text-[#F3F6F1]/60">{job.current_stage}</div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3F6F1]/10">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${job.progress}%` }}
                    transition={{ duration: 0.45 }}
                    className={`h-full rounded-full ${
                      job.status === 'FAILED' ? 'bg-rose-400' : 'bg-[#10B981]'
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        </DoubleBezelCard>

        <DoubleBezelCard
          className="lg:col-span-6"
          innerClassName="p-6 space-y-4"
          delay={0.22}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F3F6F1]">
              Recent Potential Change Alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="text-xs font-semibold text-[#10B981] hover:underline cursor-pointer"
            >
              Review queue
            </button>
          </div>
          <div className="space-y-3">
            {alerts.length > 0 ? (
              alerts.slice(0, 4).map((alert) => (
                <div
                  key={alert.alert_id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-[#0B1410]/70 p-3.5 ring-1 ring-[#F3F6F1]/10"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Warning size={15} className="text-[#10B981] shrink-0" />
                      <span className="text-sm font-semibold text-[#F3F6F1]">
                        {alert.region_name}
                      </span>
                    </div>
                    <p className="text-xs text-[#F3F6F1]/65 line-clamp-2">
                      {alert.summary}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <span className="block rounded-full bg-[#10B981]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#10B981]">
                      {alert.severity}
                    </span>
                    <span className="block font-mono text-[10px] text-[#F3F6F1]/50">
                      {alert.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-[#F3F6F1]/12 p-6 text-center text-xs text-[#F3F6F1]/55">
                No alerts triggered under current thresholds.
              </div>
            )}
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
