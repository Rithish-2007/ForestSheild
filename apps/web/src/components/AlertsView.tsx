import {
  BellRinging,
  CheckCircle,
  EnvelopeSimple,
  ShieldWarning,
  Sliders,
} from '@phosphor-icons/react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { AlertItem, AlertRuleConfig, UserRole } from '../types/api';
import { DoubleBezelCard } from './DoubleBezelCard';
import { MotionButton } from './MotionButton';

interface AlertsViewProps {
  alerts: AlertItem[];
  onRefreshAlerts: () => Promise<void>;
  userRole: UserRole;
}

const STATUS_OPTIONS: Array<AlertItem['status']> = [
  'OPEN',
  'ACKNOWLEDGED',
  'FIELD_VERIFIED',
  'FALSE_POSITIVE',
  'RESOLVED',
];

export function AlertsView({
  alerts,
  onRefreshAlerts,
  userRole,
}: AlertsViewProps) {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [rules, setRules] = useState<AlertRuleConfig | null>(null);
  const [savingRules, setSavingRules] = useState(false);
  const [ruleSavedMsg, setRuleSavedMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canTriage =
    userRole === 'ADMINISTRATOR' || userRole === 'MONITORING_OFFICER';
  const isAdmin = userRole === 'ADMINISTRATOR';

  useEffect(() => {
    void api.getAlertRules().then(setRules).catch(() => null);
  }, []);

  async function handleStatusChange(
    alertId: string,
    status: AlertItem['status'],
  ) {
    setBusyId(alertId);
    try {
      await api.updateAlertStatus(alertId, status);
      await onRefreshAlerts();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveRules(e: FormEvent) {
    e.preventDefault();
    if (!rules) return;
    setSavingRules(true);
    setRuleSavedMsg(null);
    try {
      const updated = await api.updateAlertRules(rules);
      setRules(updated);
      setRuleSavedMsg('Alert threshold & suppression rules updated');
    } finally {
      setSavingRules(false);
    }
  }

  const filtered =
    filterStatus === 'ALL'
      ? alerts
      : alerts.filter((a) => a.status === filterStatus);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Alert Feed */}
      <div className="xl:col-span-8 space-y-4">
        <DoubleBezelCard innerClassName="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BellRinging size={20} weight="duotone" className="text-[#10B981]" />
              <div>
                <h2 className="text-base font-semibold text-[#F3F6F1]">
                  Deforestation Alert Triage Queue
                </h2>
                <p className="text-xs text-[#F3F6F1]/60">
                  Candidate detections require field verification before marking confirmed loss
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['ALL', ...STATUS_OPTIONS].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`rounded-full px-3 py-1 font-mono text-[10px] transition-colors cursor-pointer ${
                    filterStatus === st
                      ? 'bg-[#10B981] text-[#0B1410] font-semibold'
                      : 'bg-[#0B1410] text-[#F3F6F1]/70 ring-1 ring-[#F3F6F1]/12 hover:text-[#F3F6F1]'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#F3F6F1]/12 p-8 text-center text-xs text-[#F3F6F1]/55">
                No alerts match the selected filter.
              </div>
            ) : (
              filtered.map((alert) => (
                <div
                  key={alert.alert_id}
                  className="rounded-xl bg-[#0B1410]/85 p-4 ring-1 ring-[#F3F6F1]/10 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#10B981]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#10B981]">
                          {alert.severity}
                        </span>
                        <span className="text-sm font-semibold text-[#F3F6F1]">
                          {alert.title}
                        </span>
                        {alert.suppressed_duplicates > 0 && (
                          <span className="rounded-full bg-[#F3F6F1]/10 px-2 py-0.5 font-mono text-[10px] text-[#F3F6F1]/75">
                            +{alert.suppressed_duplicates} suppressed
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-[#F3F6F1]/70">
                        {alert.summary}
                      </p>
                    </div>

                    <div className="text-right font-mono text-[11px] shrink-0">
                      <div className="text-[#10B981]">
                        Score {alert.change_score}/100
                      </div>
                      <div className="text-[#F3F6F1]/60">
                        {alert.loss_area_ha} ha
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F6F1]/10 pt-3">
                    <div className="font-mono text-[10px] text-[#F3F6F1]/50 truncate max-w-md">
                      Evidence: {alert.evidence_ref}
                      {alert.updated_by ? ` · Updated by ${alert.updated_by}` : ''}
                    </div>

                    {canTriage ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {STATUS_OPTIONS.map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busyId === alert.alert_id}
                            onClick={() => handleStatusChange(alert.alert_id, st)}
                            className={`rounded-full px-2.5 py-1 font-mono text-[10px] cursor-pointer transition-colors ${
                              alert.status === st
                                ? 'bg-[#10B981] text-[#0B1410] font-semibold'
                                : 'bg-[#111F18] text-[#F3F6F1]/70 ring-1 ring-[#F3F6F1]/12 hover:ring-[#10B981]/50'
                            }`}
                          >
                            {st.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#F3F6F1]/65">
                        <CheckCircle size={12} className="text-[#10B981]" />
                        {alert.status}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </DoubleBezelCard>
      </div>

      {/* Alert Rules & Suppression Config */}
      <div className="xl:col-span-4">
        <DoubleBezelCard innerClassName="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders size={18} className="text-[#10B981]" />
            <h3 className="text-sm font-semibold text-[#F3F6F1]">
              Threshold &amp; Suppression Rules
            </h3>
          </div>

          {rules ? (
            <form onSubmit={handleSaveRules} className="space-y-3.5">
              <div>
                <label className="block text-xs text-[#F3F6F1]/75 mb-1">
                  Minimum Change Score (0–100)
                </label>
                <input
                  type="number"
                  disabled={!isAdmin}
                  value={rules.min_change_score}
                  onChange={(e) =>
                    setRules({ ...rules, min_change_score: Number(e.target.value) })
                  }
                  className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs text-[#F3F6F1]/75 mb-1">
                  Minimum Candidate Loss Area (ha)
                </label>
                <input
                  type="number"
                  step="0.5"
                  disabled={!isAdmin}
                  value={rules.min_loss_area_ha}
                  onChange={(e) =>
                    setRules({ ...rules, min_loss_area_ha: Number(e.target.value) })
                  }
                  className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs text-[#F3F6F1]/75 mb-1">
                  Suppression Cooldown Window (hours)
                </label>
                <input
                  type="number"
                  disabled={!isAdmin}
                  value={rules.suppression_window_hours}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      suppression_window_hours: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 disabled:opacity-60"
                />
              </div>

              <label className="flex items-center gap-2 rounded-xl bg-[#0B1410] p-3 text-xs text-[#F3F6F1]/80 ring-1 ring-[#F3F6F1]/10">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={rules.email_notifications_enabled}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      email_notifications_enabled: e.target.checked,
                    })
                  }
                  className="accent-[#10B981]"
                />
                <EnvelopeSimple size={15} className="text-[#10B981]" />
                <span>Dispatch SNS Email Alerts</span>
              </label>

              {ruleSavedMsg && (
                <div className="rounded-xl bg-[#10B981]/12 p-2.5 text-xs text-[#10B981]">
                  {ruleSavedMsg}
                </div>
              )}

              {isAdmin ? (
                <MotionButton
                  type="submit"
                  disabled={savingRules}
                  className="w-full"
                >
                  {savingRules ? 'Saving...' : 'Update Alert Policy'}
                </MotionButton>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-[#0B1410] p-3 text-xs text-[#F3F6F1]/60">
                  <ShieldWarning size={15} className="text-[#10B981] shrink-0" />
                  <span>Only Administrators can edit global alert thresholds.</span>
                </div>
              )}
            </form>
          ) : null}
        </DoubleBezelCard>
      </div>
    </div>
  );
}
