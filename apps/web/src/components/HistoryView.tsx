import { ClockCounterClockwise, Cpu, Database } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type {
  ModelRegistryItem,
  Region,
  RegionHistoryResponse,
} from '../types/api';
import { DoubleBezelCard } from './DoubleBezelCard';

interface HistoryViewProps {
  regions: Region[];
  selectedRegionId: string | null;
  onSelectRegion: (regionId: string) => void;
}

export function HistoryView({
  regions,
  selectedRegionId,
  onSelectRegion,
}: HistoryViewProps) {
  const [history, setHistory] = useState<RegionHistoryResponse | null>(null);
  const [models, setModels] = useState<ModelRegistryItem[]>([]);

  useEffect(() => {
    void api.listModels().then(setModels).catch(() => null);
  }, []);

  useEffect(() => {
    if (!selectedRegionId) return;
    void api
      .getRegionHistory(selectedRegionId)
      .then(setHistory)
      .catch(() => null);
  }, [selectedRegionId]);

  return (
    <div className="space-y-6">
      <DoubleBezelCard innerClassName="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ClockCounterClockwise
              size={20}
              weight="duotone"
              className="text-[#10B981]"
            />
            <div>
              <h2 className="text-base font-semibold text-[#F3F6F1]">
                Historical Observation Comparator
              </h2>
              <p className="text-xs text-[#F3F6F1]/60">
                Multi-date NDVI indicators retained for longitudinal conservation tracking &amp; future risk modeling
              </p>
            </div>
          </div>

          <select
            value={selectedRegionId ?? ''}
            onChange={(e) => onSelectRegion(e.target.value)}
            className="rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/15"
          >
            {regions.map((r) => (
              <option key={r.region_id} value={r.region_id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#F3F6F1]/10 font-mono text-[10px] uppercase tracking-wider text-[#F3F6F1]/55">
                <th className="py-2.5 pr-4">Observation Date</th>
                <th className="py-2.5 pr-4">Mean NDVI</th>
                <th className="py-2.5 pr-4">Dense Forest %</th>
                <th className="py-2.5 pr-4">Moderate %</th>
                <th className="py-2.5 pr-4">Sparse / Bare %</th>
                <th className="py-2.5 pr-4">Cloud Masked %</th>
                <th className="py-2.5">Raster S3 URI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F6F1]/8">
              {(history?.ndvi_results ?? []).map((obs) => (
                <tr key={obs.result_id}>
                  <td className="py-2.5 pr-4 font-mono text-[#10B981]">
                    {obs.observation_date}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-semibold">
                    {obs.summary_stats.mean_ndvi.toFixed(4)}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {obs.summary_stats.dense_forest_pct}%
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {obs.summary_stats.moderate_veg_pct}%
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {obs.summary_stats.sparse_or_bare_pct}%
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {obs.summary_stats.cloud_masked_pct}%
                  </td>
                  <td className="py-2.5 font-mono text-[10px] text-[#F3F6F1]/50">
                    {obs.raster_uri}
                  </td>
                </tr>
              ))}
              {(!history || history.ndvi_results.length === 0) && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-xs text-[#F3F6F1]/50"
                  >
                    No historical NDVI snapshots stored for this region yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </DoubleBezelCard>

      {/* Model Registry & Sentinel Provenance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <DoubleBezelCard
          className="lg:col-span-6"
          innerClassName="p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Cpu size={18} className="text-[#10B981]" />
            <h3 className="text-sm font-semibold text-[#F3F6F1]">
              ModelRegistry Version Tracking
            </h3>
          </div>
          <div className="space-y-3">
            {models.map((m) => (
              <div
                key={m.model_version}
                className="rounded-xl bg-[#0B1410] p-4 ring-1 ring-[#F3F6F1]/10 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#10B981]">
                    {m.model_version}
                  </span>
                  <span className="rounded-full bg-[#10B981]/15 px-2.5 py-0.5 font-mono text-[10px] text-[#10B981]">
                    {m.status}
                  </span>
                </div>
                <div className="text-xs text-[#F3F6F1]/85">{m.algorithm}</div>
                <pre className="overflow-x-auto rounded-lg bg-[#111F18] p-2.5 font-mono text-[10px] text-[#F3F6F1]/65">
                  {JSON.stringify(m.parameters, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </DoubleBezelCard>

        <DoubleBezelCard
          className="lg:col-span-6"
          innerClassName="p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Database size={18} className="text-[#10B981]" />
            <h3 className="text-sm font-semibold text-[#F3F6F1]">
              Satellite Imagery Provenance Log
            </h3>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {(history?.scenes ?? []).map((sc) => (
              <div
                key={sc.image_id}
                className="rounded-xl bg-[#0B1410] p-3 ring-1 ring-[#F3F6F1]/10 space-y-1"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#F3F6F1] truncate max-w-[260px]">
                    {sc.product_id}
                  </span>
                  <span className="text-[#10B981]">{sc.capture_date}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#F3F6F1]/55">
                  <span>
                    {sc.source} · {sc.processing_level}
                  </span>
                  <span className="font-mono">{sc.cloud_cover}% cloud</span>
                </div>
              </div>
            ))}
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
