import { Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type {
  ComparisonConfig,
  ComparisonEntry,
  FeatureItem,
  UpdateEntry,
} from '../../../shared/types.ts';
import {
  createComparisonRow,
  createFeatureItem,
  createUpdateEntry,
  fetchAdminComparison,
  fetchAdminFeatures,
  fetchAdminUpdates,
  modifyComparisonRow,
  modifyFeatureItem,
  modifyUpdateEntry,
  removeComparisonRow,
  removeFeatureItem,
  removeUpdateEntry,
  saveComparisonConfig,
} from '../../lib/api.ts';
import { FeatureIcon } from '../ui/BrandLogo.tsx';
import { useToast } from '../ui/ToastProvider.tsx';
import { Field, OwnerSectionHeader, ToggleRow, inputCls, textareaCls } from './OwnerFieldKit.tsx';

// ======================== UPDATES MANAGER ========================

export function UpdatesManagerSection({
  onDataChanged,
  onPreview,
}: {
  onDataChanged: () => void;
  onPreview: () => void;
}) {
  const { notify } = useToast();
  const [items, setItems] = useState<UpdateEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState({
    version: '',
    title: '',
    releaseDate: new Date().toISOString().slice(0, 10),
    summary: '',
    newFeaturesText: '',
    improvementsText: '',
    bugFixesText: '',
    published: true,
    isLatest: false,
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminUpdates();
      setItems(data.updates);
    } catch (err) {
      notify('Failed to load updates', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const startNew = () => {
    setEditingId('new');
    setForm({
      version: '',
      title: '',
      releaseDate: new Date().toISOString().slice(0, 10),
      summary: '',
      newFeaturesText: '',
      improvementsText: '',
      bugFixesText: '',
      published: true,
      isLatest: items.length === 0,
    });
  };

  const startEdit = (entry: UpdateEntry) => {
    setEditingId(entry.id);
    setForm({
      version: entry.version,
      title: entry.title,
      releaseDate: entry.releaseDate,
      summary: entry.summary,
      newFeaturesText: entry.newFeatures.join('\n'),
      improvementsText: entry.improvements.join('\n'),
      bugFixesText: entry.bugFixes.join('\n'),
      published: entry.published,
      isLatest: entry.isLatest,
    });
  };

  const splitLines = (text: string) =>
    text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      version: form.version.trim(),
      title: form.title.trim(),
      releaseDate: form.releaseDate,
      summary: form.summary.trim(),
      newFeatures: splitLines(form.newFeaturesText),
      improvements: splitLines(form.improvementsText),
      bugFixes: splitLines(form.bugFixesText),
      published: form.published,
      isLatest: form.isLatest,
    };
    try {
      if (editingId === 'new') {
        await createUpdateEntry(payload);
        notify('Update entry created', 'success');
      } else if (editingId) {
        await modifyUpdateEntry(editingId, payload);
        notify('Update entry saved', 'success');
      }
      setEditingId(null);
      await load();
      onDataChanged();
    } catch (err) {
      notify('Could not save update', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeUpdateEntry(id);
      notify('Update entry deleted', 'success');
      await load();
      onDataChanged();
    } catch (err) {
      notify('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Updates Manager"
        description="Add, edit, delete, and publish release changelogs shown on the Updates page."
        onPreview={onPreview}
      />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={startNew}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4" />
          <span>New update entry</span>
        </button>
      </div>

      {editingId && (
        <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-white/15 bg-[#111111] p-6">
          <h3 className="font-display text-base font-semibold text-white">
            {editingId === 'new' ? 'Create update entry' : 'Edit update entry'}
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Version">
              <input
                required
                className={inputCls}
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder="1.1.0"
              />
            </Field>
            <Field label="Release date">
              <input
                type="date"
                required
                className={inputCls}
                value={form.releaseDate}
                onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
              />
            </Field>
            <Field label="Title">
              <input
                required
                className={inputCls}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Voice notes & dark polish"
              />
            </Field>
          </div>
          <Field label="Summary">
            <textarea
              rows={2}
              required
              className={textareaCls}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="New features (one per line)">
              <textarea
                rows={4}
                className={textareaCls}
                value={form.newFeaturesText}
                onChange={(e) => setForm({ ...form, newFeaturesText: e.target.value })}
              />
            </Field>
            <Field label="Improvements (one per line)">
              <textarea
                rows={4}
                className={textareaCls}
                value={form.improvementsText}
                onChange={(e) => setForm({ ...form, improvementsText: e.target.value })}
              />
            </Field>
            <Field label="Bug fixes (one per line)">
              <textarea
                rows={4}
                className={textareaCls}
                value={form.bugFixesText}
                onChange={(e) => setForm({ ...form, bugFixesText: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleRow
              label="Published publicly"
              description="Show on the public Updates page"
              checked={form.published}
              onChange={(published) => setForm({ ...form, published })}
            />
            <ToggleRow
              label="Mark as latest"
              description="Highlight as the newest release note"
              checked={form.isLatest}
              onChange={(isLatest) => setForm({ ...form, isLatest })}
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save update'}
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#111111]">
        {loading ? (
          <div className="p-8 text-center text-sm text-neutral-400">Loading updates...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-400">No update entries yet.</div>
        ) : (
          items.map((entry) => (
            <div key={entry.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-display text-base font-semibold text-white">
                  {entry.title}{' '}
                  <span className="font-mono text-xs font-normal text-neutral-400">
                    · {entry.version} {entry.isLatest ? '· Latest' : ''}
                  </span>
                </p>
                <p className="mt-1 text-xs text-neutral-400">
                  {entry.releaseDate} · {entry.published ? 'Published' : 'Draft'} · {entry.newFeatures.length} new,{' '}
                  {entry.bugFixes.length} fixes, {entry.improvements.length} improvements
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(entry)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(entry.id)}
                  className="rounded-lg border border-red-500/35 px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-950/40"
                  aria-label={`Delete ${entry.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ======================== FEATURES MANAGER ========================

const ICON_OPTIONS: FeatureItem['iconKey'][] = [
  'message',
  'lock',
  'users',
  'mic',
  'video',
  'smile',
  'palette',
  'sparkles',
  'bell',
  'moon',
  'shield',
  'zap',
];

const CATEGORY_OPTIONS: FeatureItem['category'][] = [
  'Messaging',
  'Voice & Video',
  'Community',
  'Customization',
  'Experience',
];

export function FeaturesManagerSection({
  onDataChanged,
  onPreview,
}: {
  onDataChanged: () => void;
  onPreview: () => void;
}) {
  const { notify } = useToast();
  const [features, setFeatures] = useState<FeatureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Omit<FeatureItem, 'id'>>({
    title: '',
    category: 'Messaging',
    description: '',
    detail: '',
    iconKey: 'message',
    imageUrl: '',
    featured: false,
    published: true,
    order: 0,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminFeatures();
      setFeatures(data.features);
    } catch (err) {
      notify('Failed to load features', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const startNew = () => {
    setEditingId('new');
    setForm({
      title: '',
      category: 'Messaging',
      description: '',
      detail: '',
      iconKey: 'message',
      imageUrl: '',
      featured: false,
      published: true,
      order: features.length,
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, imageUrl: form.imageUrl?.trim() || undefined };
      if (editingId === 'new') {
        await createFeatureItem(payload);
        notify('Feature added', 'success');
      } else if (editingId) {
        await modifyFeatureItem(editingId, payload);
        notify('Feature updated', 'success');
      }
      setEditingId(null);
      await load();
      onDataChanged();
    } catch (err) {
      notify('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeFeatureItem(id);
      notify('Feature deleted', 'success');
      await load();
      onDataChanged();
    } catch (err) {
      notify('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Features Manager"
        description="Manage feature cards published on the homepage preview and Features page."
        onPreview={onPreview}
      />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={startNew}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4" />
          <span>Add feature card</span>
        </button>
      </div>

      {editingId && (
        <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-white/15 bg-[#111111] p-6">
          <h3 className="font-display text-base font-semibold text-white">
            {editingId === 'new' ? 'New feature card' : 'Edit feature card'}
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Title">
              <input
                required
                className={inputCls}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Field>
            <Field label="Category">
              <select
                className={inputCls}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as FeatureItem['category'] })}
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Order">
              <input
                type="number"
                min={0}
                className={inputCls}
                value={form.order}
                onChange={(e) => setForm({ ...form, order: Number.parseInt(e.target.value, 10) || 0 })}
              />
            </Field>
          </div>
          <Field label="Short description">
            <input
              required
              className={inputCls}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Extended detail (optional)">
            <textarea
              rows={2}
              className={textareaCls}
              value={form.detail}
              onChange={(e) => setForm({ ...form, detail: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Icon">
              <select
                className={inputCls}
                value={form.iconKey}
                onChange={(e) => setForm({ ...form, iconKey: e.target.value as FeatureItem['iconKey'] })}
              >
                {ICON_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Optional image URL">
              <input
                className={inputCls}
                value={form.imageUrl || ''}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="/src/assets/images/..."
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleRow
              label="Featured on homepage"
              checked={form.featured}
              onChange={(featured) => setForm({ ...form, featured })}
            />
            <ToggleRow
              label="Published publicly"
              checked={form.published}
              onChange={(published) => setForm({ ...form, published })}
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save feature'}
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#111111]">
        {loading ? (
          <div className="p-8 text-center text-sm text-neutral-400">Loading features...</div>
        ) : (
          features.map((feat) => (
            <div key={feat.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black text-white">
                  <FeatureIcon iconKey={feat.iconKey} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{feat.title}</p>
                  <p className="truncate text-xs text-neutral-400">
                    {feat.category} · {feat.published ? 'Published' : 'Hidden'}
                    {feat.featured ? ' · Featured' : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const { id, ...rest } = feat;
                    setEditingId(id);
                    setForm({ ...rest, imageUrl: rest.imageUrl || '' });
                  }}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(feat.id)}
                  className="rounded-lg border border-red-500/35 px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-950/40"
                  aria-label={`Delete ${feat.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ======================== COMPARISON EDITOR ========================

export function ComparisonEditorSection({
  onDataChanged,
  onPreview,
}: {
  onDataChanged: () => void;
  onPreview: () => void;
}) {
  const { notify } = useToast();
  const [compConfig, setCompConfig] = useState<ComparisonConfig | null>(null);
  const [entries, setEntries] = useState<ComparisonEntry[]>([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [savingRow, setSavingRow] = useState(false);
  const [rowForm, setRowForm] = useState<Omit<ComparisonEntry, 'id'>>({
    feature: '',
    description: '',
    flickChat: 'Supported',
    otherAppOneName: 'Other App A',
    otherAppOneValue: '',
    otherAppTwoName: 'Other App B',
    otherAppTwoValue: '',
    order: 0,
    published: true,
  });

  const load = useCallback(async () => {
    try {
      const data = await fetchAdminComparison();
      setCompConfig(data.config);
      setEntries(data.entries);
    } catch (err) {
      notify('Failed to load comparison table', 'error', err instanceof Error ? err.message : undefined);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveConfig = async () => {
    if (!compConfig) return;
    setSavingConfig(true);
    try {
      await saveComparisonConfig(compConfig);
      notify('Comparison headers saved', 'success');
      onDataChanged();
    } catch (err) {
      notify('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveRow = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRow(true);
    try {
      if (editingId === 'new') {
        await createComparisonRow(rowForm);
        notify('Comparison row added', 'success');
      } else if (editingId) {
        await modifyComparisonRow(editingId, rowForm);
        notify('Comparison row saved', 'success');
      }
      setEditingId(null);
      await load();
      onDataChanged();
    } catch (err) {
      notify('Row save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingRow(false);
    }
  };

  const handleDeleteRow = async (id: string) => {
    try {
      await removeComparisonRow(id);
      notify('Row deleted', 'success');
      await load();
      onDataChanged();
    } catch (err) {
      notify('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  if (!compConfig) {
    return <div className="p-8 text-sm text-neutral-400">Loading comparison editor...</div>;
  }

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Comparison Editor"
        description="Edit column headers, disclaimers, and capability rows on the Compare Other Apps page."
        saving={savingConfig}
        onSave={() => void handleSaveConfig()}
        onPreview={onPreview}
        saveLabel="Save table settings"
      />

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Page heading">
            <input
              className={inputCls}
              value={compConfig.heading}
              onChange={(e) => setCompConfig({ ...compConfig, heading: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Column A label">
              <input
                className={inputCls}
                value={compConfig.appOneLabel}
                onChange={(e) => setCompConfig({ ...compConfig, appOneLabel: e.target.value })}
              />
            </Field>
            <Field label="Column B label">
              <input
                className={inputCls}
                value={compConfig.appTwoLabel}
                onChange={(e) => setCompConfig({ ...compConfig, appTwoLabel: e.target.value })}
              />
            </Field>
          </div>
        </div>
        <Field label="Subtitle">
          <textarea
            rows={2}
            className={textareaCls}
            value={compConfig.subtitle}
            onChange={(e) => setCompConfig({ ...compConfig, subtitle: e.target.value })}
          />
        </Field>
        <Field label="Disclaimer note">
          <textarea
            rows={2}
            className={textareaCls}
            value={compConfig.disclaimer}
            onChange={(e) => setCompConfig({ ...compConfig, disclaimer: e.target.value })}
          />
        </Field>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            setEditingId('new');
            setRowForm({
              feature: '',
              description: '',
              flickChat: 'Supported',
              otherAppOneName: compConfig.appOneLabel,
              otherAppOneValue: '',
              otherAppTwoName: compConfig.appTwoLabel,
              otherAppTwoValue: '',
              order: entries.length,
              published: true,
            });
          }}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200"
        >
          <Plus className="h-4 w-4" />
          <span>Add comparison row</span>
        </button>
      </div>

      {editingId && (
        <form onSubmit={handleSaveRow} className="space-y-4 rounded-2xl border border-white/15 bg-[#111111] p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Capability name">
              <input
                required
                className={inputCls}
                value={rowForm.feature}
                onChange={(e) => setRowForm({ ...rowForm, feature: e.target.value })}
              />
            </Field>
            <Field label="Short note">
              <input
                className={inputCls}
                value={rowForm.description}
                onChange={(e) => setRowForm({ ...rowForm, description: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="FLICK CHAT value">
              <input
                required
                className={inputCls}
                value={rowForm.flickChat}
                onChange={(e) => setRowForm({ ...rowForm, flickChat: e.target.value })}
              />
            </Field>
            <Field label={`${compConfig.appOneLabel} value`}>
              <input
                required
                className={inputCls}
                value={rowForm.otherAppOneValue}
                onChange={(e) => setRowForm({ ...rowForm, otherAppOneValue: e.target.value })}
              />
            </Field>
            <Field label={`${compConfig.appTwoLabel} value`}>
              <input
                required
                className={inputCls}
                value={rowForm.otherAppTwoValue}
                onChange={(e) => setRowForm({ ...rowForm, otherAppTwoValue: e.target.value })}
              />
            </Field>
          </div>
          <ToggleRow
            label="Published in table"
            checked={rowForm.published}
            onChange={(published) => setRowForm({ ...rowForm, published })}
          />
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRow}
              className="rounded-xl bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
            >
              {savingRow ? 'Saving...' : 'Save row'}
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#111111]">
        {entries.map((row) => (
          <div key={row.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">{row.feature}</p>
              <p className="mt-0.5 text-xs text-neutral-400">
                FLICK CHAT: {row.flickChat} · {compConfig.appOneLabel}: {row.otherAppOneValue} ·{' '}
                {compConfig.appTwoLabel}: {row.otherAppTwoValue}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const { id, ...rest } = row;
                  setEditingId(id);
                  setRowForm(rest);
                }}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteRow(row.id)}
                className="rounded-lg border border-red-500/35 px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-950/40"
                aria-label={`Delete ${row.feature}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
