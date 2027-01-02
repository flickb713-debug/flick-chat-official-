import {
  AlertTriangle,
  Download,
  ExternalLink,
  Laptop,
  LogOut,
  Monitor,
  ShieldAlert,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatBytes,
  type AdminOverviewPayload,
  type AnalyticsSummaryPayload,
  type AuditLogEntry,
  type OwnerSectionId,
  type SecuritySettings,
  type SiteConfig,
} from '../../../shared/types.ts';
import {
  changeOwnerPassword,
  downloadBackupJson,
  fetchAdminAnalytics,
  fetchAdminOverview,
  fetchAdminSecurity,
  resetAdminAnalytics,
  restoreBackupJson,
  revokeOtherSessions,
  saveAdminSecurity,
} from '../../lib/api.ts';
import { useToast } from '../ui/ToastProvider.tsx';
import { Field, OwnerSectionHeader, ToggleRow, inputCls, textareaCls } from './OwnerFieldKit.tsx';

// ======================== 1. DASHBOARD OVERVIEW ========================

export function DashboardOverviewSection({
  onJump,
}: {
  onJump: (section: OwnerSectionId) => void;
}) {
  const { notify } = useToast();
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const data = await fetchAdminOverview();
        setOverview(data);
      } catch (err) {
        notify('Failed to load dashboard', 'error', err instanceof Error ? err.message : undefined);
      } finally {
        setLoading(false);
      }
    })();
  }, [notify]);

  if (loading || !overview) {
    return <div className="p-8 text-sm text-neutral-400">Loading real platform overview...</div>;
  }

  const kpis = [
    { label: 'Total page views', value: overview.totalPageViews.toLocaleString() },
    {
      label: 'Completed downloads',
      value: overview.totalDownloads.toLocaleString(),
      hint: `${(overview.totalUniqueDownloaders ?? 0).toLocaleString()} unique downloader(s)`,
    },
    {
      label: 'Active version',
      value: overview.activeApk ? `v${overview.activeApk.version}` : 'None',
      hint: overview.activeApk ? formatBytes(overview.activeApk.fileSizeBytes) : 'Upload in APK Management',
    },
    {
      label: 'APK storage used',
      value: formatBytes(overview.storageUsedBytes),
      hint: `${overview.totalReleases} release(s)`,
    },
  ];

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Dashboard"
        description="Live overview of real downloads, recorded site traffic, published content, and recent admin activity."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#111111] p-5">
            <p className="text-xs text-neutral-400">{kpi.label}</p>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-white">{kpi.value}</p>
            {kpi.hint && <p className="mt-1 text-xs text-neutral-500">{kpi.hint}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-6 xl:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-white">14-day real activity</h3>
              <p className="text-xs text-neutral-500">Recorded server page views and APK download starts</p>
            </div>
            <button
              type="button"
              onClick={() => onJump('analytics')}
              className="text-xs text-neutral-300 underline decoration-white/30 underline-offset-4 hover:text-white"
            >
              Full analytics
            </button>
          </div>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overview.dailySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#888888', fontSize: 11 }}
                  tickFormatter={(v: string) => v.slice(5)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#888888', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0A0A0A',
                    border: '1px solid rgba(255,255,255,0.18)',
                    borderRadius: 12,
                    color: '#FFFFFF',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  name="Page views"
                  stroke="#FFFFFF"
                  fill="rgba(255,255,255,0.14)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="downloads"
                  name="Downloads"
                  stroke="#888888"
                  fill="rgba(160,160,160,0.12)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#111111] p-6 xl:col-span-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">Quick actions</h3>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => onJump('apk')}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200"
              >
                <span>Upload / publish APK</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onJump('updates')}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-200 hover:border-white/35"
              >
                <span>Manage updates ({overview.publishedUpdates}/{overview.totalUpdates})</span>
              </button>
              <button
                type="button"
                onClick={() => onJump('features')}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-200 hover:border-white/35"
              >
                <span>Manage features ({overview.publishedFeatures}/{overview.totalFeatures})</span>
              </button>
              <button
                type="button"
                onClick={() => onJump('discord')}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-200 hover:border-white/35"
              >
                <span>Configure Discord invite</span>
              </button>
              <button
                type="button"
                onClick={() => onJump('preview')}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-200 hover:border-white/35"
              >
                <span>Open website preview</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#111111]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h3 className="font-display text-base font-semibold text-white">Recent activity</h3>
          <button
            type="button"
            onClick={() => onJump('security')}
            className="text-xs text-neutral-400 hover:text-white"
          >
            View audit log
          </button>
        </div>
        {overview.recentAudit.length === 0 ? (
          <div className="p-6 text-sm text-neutral-500">No owner actions recorded yet.</div>
        ) : (
          <div className="divide-y divide-white/10">
            {overview.recentAudit.map((entry) => (
              <div key={entry.id} className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-white">
                    <span className="font-mono text-xs text-neutral-400">{entry.action}</span> · {entry.detail}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-neutral-500">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ======================== 2. ANALYTICS ========================

export function AnalyticsSection() {
  const { notify } = useToast();
  const [data, setData] = useState<AnalyticsSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fetchAdminAnalytics());
    } catch (err) {
      notify('Failed to load analytics', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReset = async () => {
    try {
      await resetAdminAnalytics();
      notify('Analytics cleared', 'info');
      setConfirmReset(false);
      await load();
    } catch (err) {
      notify('Reset failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  if (loading || !data) {
    return <div className="p-8 text-sm text-neutral-400">Loading real analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Analytics"
        description="Real server-recorded page views, download modal opens, and APK downloads. No synthetic data is ever generated."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-5">
          <p className="text-xs text-neutral-400">Page views</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-white">
            {data.totalPageViews.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-5">
          <p className="text-xs text-neutral-400">Download modal opens</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-white">
            {data.totalModalOpens.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-5">
          <p className="text-xs text-neutral-400">APK downloads started</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-white">
            {data.totalDownloads.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-6">
          <h3 className="font-display text-base font-semibold text-white">Views by page</h3>
          <div className="mt-4 h-56 w-full">
            {data.pageBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                No page view events recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.pageBreakdown} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="page" tick={{ fill: '#888888', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#888888', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0A0A0A',
                      border: '1px solid rgba(255,255,255,0.18)',
                      borderRadius: 12,
                      color: '#FFFFFF',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" name="Views" fill="#FFFFFF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-6">
          <h3 className="font-display text-base font-semibold text-white">Visitor platforms</h3>
          <div className="mt-4 divide-y divide-white/10">
            {data.platformBreakdown.length === 0 ? (
              <p className="py-12 text-center text-sm text-neutral-500">No platform data recorded yet.</p>
            ) : (
              data.platformBreakdown.map((item) => (
                <div key={item.platform} className="flex items-center justify-between py-3 text-sm">
                  <span className="inline-flex items-center gap-2 text-neutral-200">
                    {item.platform === 'Android' ? (
                      <Smartphone className="h-4 w-4 text-white" />
                    ) : (
                      <Laptop className="h-4 w-4 text-neutral-400" />
                    )}
                    {item.platform}
                  </span>
                  <span className="font-mono tabular-nums text-white">{item.count.toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#111111]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
          <h3 className="font-display text-base font-semibold text-white">Recent events</h3>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleReset()}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-neutral-300"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/35"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear analytics</span>
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-neutral-500">
                <th className="px-6 py-3 font-medium">Event</th>
                <th className="px-6 py-3 font-medium">Page</th>
                <th className="px-6 py-3 font-medium">Platform</th>
                <th className="px-6 py-3 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {data.recentEvents.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-neutral-500">
                    Events appear here automatically as visitors browse and download.
                  </td>
                </tr>
              ) : (
                data.recentEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-6 py-3 font-mono text-white">{ev.type}</td>
                    <td className="px-6 py-3 text-neutral-300">{ev.page}</td>
                    <td className="px-6 py-3 text-neutral-400">{ev.platform}</td>
                    <td className="px-6 py-3 font-mono tabular-nums text-neutral-500">
                      {new Date(ev.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ======================== 3. SECURITY SETTINGS ========================

export function SecuritySettingsSection() {
  const { notify } = useToast();
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [activeSessions, setActiveSessions] = useState(1);
  const [envManaged, setEnvManaged] = useState(false);
  const [saving, setSaving] = useState(false);

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchAdminSecurity();
      setSettings(data.settings);
      setAuditLogs(data.auditLogs);
      setActiveSessions(data.activeSessionCount);
      setEnvManaged(data.envManaged);
    } catch (err) {
      notify('Failed to load security settings', 'error', err instanceof Error ? err.message : undefined);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await saveAdminSecurity(settings);
      notify('Security settings saved', 'success');
      await load();
    } catch (err) {
      notify('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeAll = async () => {
    try {
      const res = await revokeOtherSessions();
      setActiveSessions(res.activeSessionCount);
      notify(`Revoked ${res.revoked} other session(s)`, 'info');
      await load();
    } catch (err) {
      notify('Revoke failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      await changeOwnerPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      notify('Owner password updated', 'success');
      await load();
    } catch (err) {
      notify('Password update failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setPwSaving(false);
    }
  };

  if (!settings) {
    return <div className="p-8 text-sm text-neutral-400">Loading security controls...</div>;
  }

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Security Settings"
        description="Server-side rate limiting, login lockout protection, session control, maintenance mode, and audit logs."
        saving={saving}
        onSave={() => void handleSave()}
        saveLabel="Save security policy"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
          <h3 className="font-display text-base font-semibold text-white">Rate limits & lockout</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Max failed logins">
              <input
                type="number"
                min={3}
                max={20}
                className={inputCls}
                value={settings.maxLoginAttempts}
                onChange={(e) =>
                  setSettings({ ...settings, maxLoginAttempts: Number.parseInt(e.target.value, 10) || 5 })
                }
              />
            </Field>
            <Field label="Lockout duration (min)">
              <input
                type="number"
                min={1}
                max={120}
                className={inputCls}
                value={settings.lockoutMinutes}
                onChange={(e) =>
                  setSettings({ ...settings, lockoutMinutes: Number.parseInt(e.target.value, 10) || 15 })
                }
              />
            </Field>
            <Field label="Session TTL (hours)">
              <input
                type="number"
                min={1}
                max={168}
                className={inputCls}
                value={settings.sessionTtlHours}
                onChange={(e) =>
                  setSettings({ ...settings, sessionTtlHours: Number.parseInt(e.target.value, 10) || 24 })
                }
              />
            </Field>
            <Field label="Downloads per min / IP">
              <input
                type="number"
                min={5}
                max={300}
                className={inputCls}
                value={settings.downloadRateLimitPerMin}
                onChange={(e) =>
                  setSettings({ ...settings, downloadRateLimitPerMin: Number.parseInt(e.target.value, 10) || 30 })
                }
              />
            </Field>
          </div>
          <ToggleRow
            label="Allow external APK URLs"
            description="When disabled, only server-verified uploaded APKs can be added."
            checked={settings.allowExternalApkUrls}
            onChange={(allowExternalApkUrls) => setSettings({ ...settings, allowExternalApkUrls })}
          />
          <ToggleRow
            label="Maintenance mode"
            description="Temporarily pause public downloads and display a maintenance notice."
            checked={settings.maintenanceMode}
            onChange={(maintenanceMode) => setSettings({ ...settings, maintenanceMode })}
          />
          {settings.maintenanceMode && (
            <Field label="Maintenance notice">
              <textarea
                rows={2}
                className={textareaCls}
                value={settings.maintenanceMessage}
                onChange={(e) => setSettings({ ...settings, maintenanceMessage: e.target.value })}
              />
            </Field>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#111111] p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">Active sessions</h3>
                <p className="mt-0.5 text-xs text-neutral-400">
                  {activeSessions} active authenticated session(s) in server memory
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRevokeAll()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-500/40 px-3.5 py-2 text-xs font-medium text-red-400 hover:bg-red-950/40"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Revoke others</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
            <h3 className="font-display text-base font-semibold text-white">Owner password</h3>
            {envManaged ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-white/15 bg-black p-3.5 text-xs text-neutral-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                <span>
                  Managed via server <code className="font-mono">OWNER_PASSWORD</code> environment secret. Update it in
                  your deployment settings.
                </span>
              </div>
            ) : (
              <>
                <Field label="Current password">
                  <input
                    type="password"
                    required
                    className={inputCls}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </Field>
                <Field label="New password (minimum 8 characters)">
                  <input
                    type="password"
                    required
                    minLength={8}
                    className={inputCls}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </Field>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
                >
                  {pwSaving ? 'Updating...' : 'Update password'}
                </button>
              </>
            )}
          </form>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#111111]">
        <div className="border-b border-white/10 px-6 py-4">
          <h3 className="font-display text-base font-semibold text-white">Security & admin audit log</h3>
        </div>
        <div className="max-h-96 overflow-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-neutral-500">
                <th className="px-6 py-3 font-medium">Action</th>
                <th className="px-6 py-3 font-medium">Detail</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-neutral-500">
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-6 py-3 font-mono text-white">{log.action}</td>
                    <td className="px-6 py-3 text-neutral-300">{log.detail}</td>
                    <td className="px-6 py-3">
                      <span
                        className={
                          log.status === 'blocked'
                            ? 'font-medium text-red-400'
                            : log.status === 'warning'
                              ? 'text-red-300'
                              : 'text-neutral-300'
                        }
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 font-mono tabular-nums text-neutral-500">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ======================== 4. BACKUP & RESTORE ========================

export function BackupRestoreSection({ onConfigSaved }: { onConfigSaved: (next: SiteConfig) => void }) {
  const { notify } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');

  const handleExport = async () => {
    try {
      await downloadBackupJson();
      notify('Backup exported', 'success');
    } catch (err) {
      notify('Export failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await restoreBackupJson(parsed);
      onConfigSaved(res.config);
      notify('Backup restored successfully', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid backup JSON file.';
      setError(msg);
      notify('Restore failed', 'error', msg);
    } finally {
      setRestoring(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Backup & Restore"
        description="Export a complete JSON snapshot of website settings, updates, features, comparison rows, and security rules."
      />

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#111111] p-6">
          <h3 className="font-display text-base font-semibold text-white">Export configuration backup</h3>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">
            Downloads a timestamped JSON archive of all editable site content and policies. Owner password hashes and
            session tokens are intentionally excluded for safety.
          </p>
          <button
            type="button"
            onClick={() => void handleExport()}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-neutral-200"
          >
            <Download className="h-4 w-4" />
            <span>Download backup JSON</span>
          </button>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111111] p-6">
          <h3 className="font-display text-base font-semibold text-white">Restore from backup</h3>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">
            Upload a previously exported backup JSON file. All fields are validated against the platform schema before
            overwriting saved settings. Your owner login credentials remain untouched.
          </p>
          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}
          <button
            type="button"
            disabled={restoring}
            onClick={() => fileRef.current?.click()}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/20 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10 disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>{restoring ? 'Restoring...' : 'Select backup file'}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e.target.files?.[0])}
          />
        </div>
      </div>
    </div>
  );
}

// ======================== 5. WEBSITE PREVIEW ========================

export function WebsitePreviewSection({ onOpenFullSite }: { onOpenFullSite: () => void }) {
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const frameWidth = viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-white">Website Preview</h2>
          <p className="mt-1 text-sm text-neutral-400">
            Inspect the live saved public website across desktop, tablet, and mobile viewports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0A0A0A] p-1">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                viewport === 'desktop' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                viewport === 'tablet' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Tablet className="h-3.5 w-3.5" />
              <span>Tablet</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                viewport === 'mobile' ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Mobile</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenFullSite}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200"
          >
            <span>Open full site</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0A] p-4">
        <iframe
          key={viewport}
          src="./?preview=1"
          title="FLICK CHAT OFFICIAL Live Preview"
          className="h-[680px] rounded-xl border border-white/15 bg-black transition-all duration-300"
          style={{ width: frameWidth, maxWidth: '100%' }}
        />
      </div>
    </div>
  );
}
