import {
  DownloadSimple,
  EnvelopeSimple,
  FilePdf,
  Sparkle,
} from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { AnalysisJob, Region, ReportRecord, UserRole } from '../types/api';
import { DoubleBezelCard } from './DoubleBezelCard';
import { MotionButton } from './MotionButton';

interface ReportsViewProps {
  regions: Region[];
  jobs: AnalysisJob[];
  reports: ReportRecord[];
  onRefreshReports: () => Promise<void>;
  userRole: UserRole;
}

export function ReportsView({
  regions,
  jobs,
  reports,
  onRefreshReports,
  userRole,
}: ReportsViewProps) {
  const completedJobs = jobs.filter((j) => j.status === 'COMPLETED');
  const [selectedJobId, setSelectedJobId] = useState(
    completedJobs[0]?.job_id ?? '',
  );
  const [emailTo, setEmailTo] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canGenerate =
    userRole === 'ADMINISTRATOR' || userRole === 'FOREST_RESEARCHER';

  const regionNameMap = new Map(regions.map((r) => [r.region_id, r.name]));

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    const targetJob = selectedJobId || completedJobs[0]?.job_id;
    if (!targetJob) return;
    setGenerating(true);
    setError(null);
    try {
      await api.generateReport({
        job_id: targetJob,
        email_to: emailTo.trim() || undefined,
      });
      setEmailTo('');
      await onRefreshReports();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'PDF generation failed',
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownload(report: ReportRecord) {
    const blob = await api.downloadReportBlob(report.report_id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forestshield-${report.region_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-${report.report_id.slice(0, 6)}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Generator Card */}
      <div className="xl:col-span-4">
        <DoubleBezelCard innerClassName="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <FilePdf size={20} weight="duotone" className="text-[#10B981]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F3F6F1]">
                PDF Evidence Report Studio
              </h2>
              <p className="text-xs text-[#F3F6F1]/60">
                Includes NDVI summaries, Elbow charts, Sentinel-2 provenance &amp; disclaimer
              </p>
            </div>
          </div>

          {canGenerate ? (
            <form onSubmit={handleGenerate} className="space-y-4">
              <div>
                <label className="block text-xs text-[#F3F6F1]/75 mb-1.5">
                  Completed Analysis Run
                </label>
                <select
                  value={selectedJobId || completedJobs[0]?.job_id || ''}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full rounded-xl bg-[#0B1410] px-3 py-2.5 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
                >
                  {completedJobs.map((j) => (
                    <option key={j.job_id} value={j.job_id}>
                      {regionNameMap.get(j.region_id) ?? 'Region'} ({j.start_date} →{' '}
                      {j.end_date})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#F3F6F1]/75 mb-1.5">
                  Optional Email Delivery
                </label>
                <div className="relative">
                  <EnvelopeSimple
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#F3F6F1]/45"
                  />
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="stakeholder@conservation.org"
                    className="w-full rounded-xl bg-[#0B1410] pl-9 pr-3 py-2.5 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 placeholder:text-[#F3F6F1]/35"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-500/10 p-2.5 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <MotionButton
                type="submit"
                disabled={generating || completedJobs.length === 0}
                className="w-full"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkle size={14} weight="duotone" />
                  <span>
                    {generating ? 'Synthesizing PDF...' : 'Generate PDF Report'}
                  </span>
                </span>
              </MotionButton>
            </form>
          ) : (
            <div className="rounded-xl bg-[#0B1410] p-4 text-xs text-[#F3F6F1]/65 ring-1 ring-[#F3F6F1]/10">
              Monitoring Officers can download generated PDF reports from the archive on the right.
            </div>
          )}
        </DoubleBezelCard>
      </div>

      {/* Reports Archive */}
      <div className="xl:col-span-8">
        <DoubleBezelCard innerClassName="p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#F3F6F1]">
            Generated Reports Archive
          </h2>

          {reports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#F3F6F1]/12 p-8 text-center text-xs text-[#F3F6F1]/55">
              No PDF reports generated yet. Select a completed analysis run on the left to build your first report.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div
                  key={rep.report_id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#0B1410]/85 p-4 ring-1 ring-[#F3F6F1]/10"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#F3F6F1]">
                      {rep.region_name}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#F3F6F1]/60">
                      <span>Period: {rep.report_period}</span>
                      <span>·</span>
                      <span className="text-[#10B981]">{rep.model_version}</span>
                      {rep.email_sent_to && (
                        <>
                          <span>·</span>
                          <span>Sent to {rep.email_sent_to}</span>
                        </>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-[#F3F6F1]/45">
                      {rep.s3_uri}
                    </div>
                  </div>

                  <MotionButton
                    type="button"
                    variant="secondary"
                    onClick={() => handleDownload(rep)}
                  >
                    <span className="inline-flex items-center gap-2">
                      <DownloadSimple size={15} weight="bold" />
                      <span>Download PDF</span>
                    </span>
                  </MotionButton>
                </div>
              ))}
            </div>
          )}
        </DoubleBezelCard>
      </div>
    </div>
  );
}
