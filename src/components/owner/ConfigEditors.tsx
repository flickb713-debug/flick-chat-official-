import { ArrowDown, ArrowUp, Play, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { NavItemConfig, PublicPageId, SiteConfig } from '../../../shared/types.ts';
import { resetOfficialLogo, saveAdminConfig, uploadOfficialLogo } from '../../lib/api.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';
import { useToast } from '../ui/ToastProvider.tsx';
import { Field, OwnerSectionHeader, ToggleRow, inputCls, textareaCls } from './OwnerFieldKit.tsx';

interface ConfigEditorBaseProps {
  config: SiteConfig;
  onConfigSaved: (next: SiteConfig) => void;
  onPreview: () => void;
}

function useSectionSaver(onConfigSaved: (next: SiteConfig) => void) {
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const savePatch = async (patch: Partial<SiteConfig>, message = 'Settings saved') => {
    setSaving(true);
    setSaved(false);
    try {
      const res = await saveAdminConfig(patch);
      onConfigSaved(res.config);
      setSaved(true);
      notify(message, 'success');
      window.setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      notify('Save failed', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return { saving, saved, savePatch };
}

// ---------- 1. Website Appearance ----------
export function AppearanceEditorSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const [siteName, setSiteName] = useState(config.siteName);
  const [appearance, setAppearance] = useState(config.appearance);
  const [legal, setLegal] = useState(config.legal);
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  const dirty =
    siteName !== config.siteName ||
    JSON.stringify(appearance) !== JSON.stringify(config.appearance) ||
    JSON.stringify(legal) !== JSON.stringify(config.legal);

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Website Appearance"
        description="Customize monochrome surfaces, borders, corner radius, site name, and footer/legal copy."
        saving={saving}
        saved={saved}
        dirty={dirty}
        onSave={() => void savePatch({ siteName, appearance, legal }, 'Appearance saved')}
        onCancel={() => {
          setSiteName(config.siteName);
          setAppearance(config.appearance);
          setLegal(config.legal);
        }}
        onPreview={onPreview}
      />

      <div className="grid gap-6 rounded-2xl border border-white/10 bg-[#111111] p-6 lg:grid-cols-2">
        <Field label="Website name">
          <input className={inputCls} value={siteName} onChange={(e) => setSiteName(e.target.value)} />
        </Field>
        <Field label="Corner radius style">
          <select
            className={inputCls}
            value={appearance.borderRadius}
            onChange={(e) =>
              setAppearance({
                ...appearance,
                borderRadius: e.target.value as SiteConfig['appearance']['borderRadius'],
              })
            }
          >
            <option value="sharp">Sharp (architectural)</option>
            <option value="rounded">Rounded (default)</option>
            <option value="soft">Soft (pill buttons)</option>
          </select>
        </Field>
        <Field label="Primary background (hex)">
          <div className="flex gap-2">
            <input
              type="color"
              value={appearance.primaryBackground}
              onChange={(e) => setAppearance({ ...appearance, primaryBackground: e.target.value })}
              className="h-[42px] w-12 rounded-lg border border-white/15 bg-black p-1"
            />
            <input
              className={`${inputCls} font-mono`}
              value={appearance.primaryBackground}
              onChange={(e) => setAppearance({ ...appearance, primaryBackground: e.target.value })}
            />
          </div>
        </Field>
        <Field label="Secondary surface (hex)">
          <div className="flex gap-2">
            <input
              type="color"
              value={appearance.secondaryBackground}
              onChange={(e) => setAppearance({ ...appearance, secondaryBackground: e.target.value })}
              className="h-[42px] w-12 rounded-lg border border-white/15 bg-black p-1"
            />
            <input
              className={`${inputCls} font-mono`}
              value={appearance.secondaryBackground}
              onChange={(e) => setAppearance({ ...appearance, secondaryBackground: e.target.value })}
            />
          </div>
        </Field>
        <Field label="Card surface (hex)">
          <div className="flex gap-2">
            <input
              type="color"
              value={appearance.cardBackground}
              onChange={(e) => setAppearance({ ...appearance, cardBackground: e.target.value })}
              className="h-[42px] w-12 rounded-lg border border-white/15 bg-black p-1"
            />
            <input
              className={`${inputCls} font-mono`}
              value={appearance.cardBackground}
              onChange={(e) => setAppearance({ ...appearance, cardBackground: e.target.value })}
            />
          </div>
        </Field>
        <Field label={`Border contrast opacity (${Math.round(appearance.borderOpacity * 100)}%)`}>
          <input
            type="range"
            min="0.05"
            max="0.35"
            step="0.01"
            value={appearance.borderOpacity}
            onChange={(e) => setAppearance({ ...appearance, borderOpacity: Number.parseFloat(e.target.value) })}
            className="mt-3 w-full accent-white"
          />
        </Field>
      </div>

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <h3 className="font-display text-base font-semibold text-white">Footer & legal content</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Footer tagline">
            <input
              className={inputCls}
              value={legal.footerTagline}
              onChange={(e) => setLegal({ ...legal, footerTagline: e.target.value })}
            />
          </Field>
          <Field label="Copyright text">
            <input
              className={inputCls}
              value={legal.copyrightText}
              onChange={(e) => setLegal({ ...legal, copyrightText: e.target.value })}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Privacy Policy content">
            <textarea
              rows={5}
              className={textareaCls}
              value={legal.privacyContent}
              onChange={(e) => setLegal({ ...legal, privacyContent: e.target.value })}
            />
          </Field>
          <Field label="Terms of Service content">
            <textarea
              rows={5}
              className={textareaCls}
              value={legal.termsContent}
              onChange={(e) => setLegal({ ...legal, termsContent: e.target.value })}
            />
          </Field>
        </div>
      </div>
    </div>
  );
}

// ---------- 2. Logo Management ----------
export function LogoManagementSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const { notify } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [logoUrl, setLogoUrl] = useState(config.logoUrl);
  const [logoAlt, setLogoAlt] = useState(config.logoAlt);
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadOfficialLogo(file);
      setLogoUrl(res.logoUrl);
      onConfigSaved({ ...config, logoUrl: res.logoUrl, isCustomLogo: true });
      notify('Official logo updated', 'success');
    } catch (err) {
      notify('Logo rejected', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleReset = async () => {
    try {
      const res = await resetOfficialLogo();
      setLogoUrl(res.logoUrl);
      onConfigSaved({ ...config, logoUrl: res.logoUrl, isCustomLogo: false });
      notify('Default logo restored', 'info');
    } catch (err) {
      notify('Reset failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Logo Management"
        description="Upload a verified PNG, JPEG, or WebP logo file, set an alt description, or restore the default emblem."
        saving={saving}
        saved={saved}
        dirty={logoUrl !== config.logoUrl || logoAlt !== config.logoAlt}
        onSave={() => void savePatch({ logoUrl, logoAlt }, 'Logo settings saved')}
        onCancel={() => {
          setLogoUrl(config.logoUrl);
          setLogoAlt(config.logoAlt);
        }}
        onPreview={onPreview}
      />

      <div className="grid gap-6 md:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#111111] p-8 md:col-span-5">
          <BrandLogo src={logoUrl} alt={logoAlt} className="h-28 w-28" roundedClass="rounded-3xl" />
          <p className="mt-4 text-xs text-neutral-400">
            {config.isCustomLogo ? 'Custom uploaded logo active' : 'Official default logo active'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload logo'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleReset()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-neutral-200 hover:border-white/35"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset default</span>
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => void handleFileUpload(e.target.files?.[0])}
          />
        </div>

        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6 md:col-span-7">
          <Field label="Logo image URL" hint="Automatically populated when you upload an image, or enter a safe https:// URL.">
            <input className={inputCls} value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
          </Field>
          <Field label="Accessible alt text">
            <input className={inputCls} value={logoAlt} onChange={(e) => setLogoAlt(e.target.value)} />
          </Field>
          <p className="text-xs leading-relaxed text-neutral-500">
            Uploaded files are checked on the server using binary magic-byte inspection (PNG, JPEG, or WebP only, max 5 MB).
            SVG uploads are disabled to prevent embedded script risks.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- 3. Download Settings ----------
export function DownloadSettingsSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const [settings, setSettings] = useState(config.downloadSettings);
  const [stepsText, setStepsText] = useState(config.downloadSettings.installSteps.join('\n'));
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  const handleSave = () => {
    const installSteps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    void savePatch({ downloadSettings: { ...settings, installSteps } }, 'Download settings saved');
  };

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Download Settings"
        description="Control download availability, modal messaging, SHA-256 display, and Android installation steps."
        saving={saving}
        saved={saved}
        dirty={
          JSON.stringify(settings) !== JSON.stringify(config.downloadSettings) ||
          stepsText !== config.downloadSettings.installSteps.join('\n')
        }
        onSave={handleSave}
        onCancel={() => {
          setSettings(config.downloadSettings);
          setStepsText(config.downloadSettings.installSteps.join('\n'));
        }}
        onPreview={onPreview}
      />

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <ToggleRow
            label="Downloads enabled"
            checked={settings.downloadsEnabled}
            onChange={(downloadsEnabled) => setSettings({ ...settings, downloadsEnabled })}
          />
          <ToggleRow
            label="Show SHA-256 digest"
            checked={settings.showChecksum}
            onChange={(showChecksum) => setSettings({ ...settings, showChecksum })}
          />
          <ToggleRow
            label="Show release history"
            checked={settings.showReleaseHistory}
            onChange={(showReleaseHistory) => setSettings({ ...settings, showReleaseHistory })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Application name">
            <input
              className={inputCls}
              value={settings.appDisplayName}
              onChange={(e) => setSettings({ ...settings, appDisplayName: e.target.value })}
            />
          </Field>
          <Field label="Minimum Android version">
            <input
              className={inputCls}
              value={settings.minAndroidVersion}
              onChange={(e) => setSettings({ ...settings, minAndroidVersion: e.target.value })}
            />
          </Field>
          <Field label="Architecture note">
            <input
              className={inputCls}
              value={settings.architectureNote}
              onChange={(e) => setSettings({ ...settings, architectureNote: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Short download card description">
          <textarea
            rows={2}
            className={textareaCls}
            value={settings.appShortDescription}
            onChange={(e) => setSettings({ ...settings, appShortDescription: e.target.value })}
          />
        </Field>
        <Field label="Unavailable / paused message">
          <textarea
            rows={2}
            className={textareaCls}
            value={settings.unavailableMessage}
            onChange={(e) => setSettings({ ...settings, unavailableMessage: e.target.value })}
          />
        </Field>
        <Field label="Download modal verification notice">
          <textarea
            rows={2}
            className={textareaCls}
            value={settings.modalNotice}
            onChange={(e) => setSettings({ ...settings, modalNotice: e.target.value })}
          />
        </Field>
        <Field label="Android installation steps (one per line)">
          <textarea rows={4} className={textareaCls} value={stepsText} onChange={(e) => setStepsText(e.target.value)} />
        </Field>
      </div>
    </div>
  );
}

// ---------- 4. Homepage Editor ----------
export function HomepageEditorSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const [homepage, setHomepage] = useState(config.homepage);
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Homepage Editor"
        description="Edit hero titles, descriptions, button labels, showcase image, and section visibility."
        saving={saving}
        saved={saved}
        dirty={JSON.stringify(homepage) !== JSON.stringify(config.homepage)}
        onSave={() => void savePatch({ homepage }, 'Homepage updated')}
        onCancel={() => setHomepage(config.homepage)}
        onPreview={onPreview}
      />

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <Field label="Hero headline">
          <input
            className={inputCls}
            value={homepage.title}
            onChange={(e) => setHomepage({ ...homepage, title: e.target.value })}
          />
        </Field>
        <Field label="Tagline">
          <input
            className={inputCls}
            value={homepage.tagline}
            onChange={(e) => setHomepage({ ...homepage, tagline: e.target.value })}
          />
        </Field>
        <Field label="Subtitle">
          <textarea
            rows={2}
            className={textareaCls}
            value={homepage.subtitle}
            onChange={(e) => setHomepage({ ...homepage, subtitle: e.target.value })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Primary button label">
            <input
              className={inputCls}
              value={homepage.primaryCtaLabel}
              onChange={(e) => setHomepage({ ...homepage, primaryCtaLabel: e.target.value })}
            />
          </Field>
          <Field label="Secondary button label">
            <input
              className={inputCls}
              value={homepage.secondaryCtaLabel}
              onChange={(e) => setHomepage({ ...homepage, secondaryCtaLabel: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Showcase image URL">
          <input
            className={inputCls}
            value={homepage.showcaseImageUrl}
            onChange={(e) => setHomepage({ ...homepage, showcaseImageUrl: e.target.value })}
          />
        </Field>
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          <ToggleRow
            label="Show release info cards"
            checked={homepage.showInfoCards}
            onChange={(showInfoCards) => setHomepage({ ...homepage, showInfoCards })}
          />
          <ToggleRow
            label="Show About section"
            checked={homepage.showAboutSection}
            onChange={(showAboutSection) => setHomepage({ ...homepage, showAboutSection })}
          />
          <ToggleRow
            label="Show feature preview"
            checked={homepage.showFeaturePreview}
            onChange={(showFeaturePreview) => setHomepage({ ...homepage, showFeaturePreview })}
          />
          <ToggleRow
            label="Show latest update note"
            checked={homepage.showLatestUpdateBanner}
            onChange={(showLatestUpdateBanner) => setHomepage({ ...homepage, showLatestUpdateBanner })}
          />
        </div>
      </div>
    </div>
  );
}

// ---------- 5. Navigation Editor ----------
export function NavigationEditorSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const [items, setItems] = useState<NavItemConfig[]>(
    [...config.navigation].sort((a, b) => a.order - b.order)
  );
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...items];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setItems(next.map((item, i) => ({ ...item, order: i })));
  };

  const addCustomLink = () => {
    setItems([
      ...items,
      {
        id: `custom-${Date.now()}`,
        label: 'New Link',
        externalUrl: 'https://example.com',
        enabled: true,
        order: items.length,
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Navigation Editor"
        description="Rename, reorder, enable/disable, or add links inside the three-line navigation menu."
        saving={saving}
        saved={saved}
        dirty={JSON.stringify(items) !== JSON.stringify(config.navigation)}
        onSave={() => void savePatch({ navigation: items }, 'Navigation updated')}
        onCancel={() => setItems([...config.navigation].sort((a, b) => a.order - b.order))}
        onPreview={onPreview}
      />

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="grid items-center gap-3 rounded-2xl border border-white/10 bg-[#111111] p-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-4">
              <input
                className={inputCls}
                value={item.label}
                onChange={(e) =>
                  setItems(items.map((x) => (x.id === item.id ? { ...x, label: e.target.value } : x)))
                }
              />
            </div>
            <div className="sm:col-span-4">
              {item.pageId ? (
                <select
                  className={inputCls}
                  value={item.pageId}
                  onChange={(e) =>
                    setItems(
                      items.map((x) =>
                        x.id === item.id ? { ...x, pageId: e.target.value as PublicPageId } : x
                      )
                    )
                  }
                >
                  <option value="home">Page: Home</option>
                  <option value="download">Page: Download</option>
                  <option value="updates">Page: Updates</option>
                  <option value="features">Page: Features</option>
                  <option value="compare">Page: Compare</option>
                </select>
              ) : (
                <input
                  className={inputCls}
                  value={item.externalUrl || ''}
                  placeholder="https://..."
                  onChange={(e) =>
                    setItems(items.map((x) => (x.id === item.id ? { ...x, externalUrl: e.target.value } : x)))
                  }
                />
              )}
            </div>
            <div className="flex items-center justify-end gap-1.5 sm:col-span-4">
              <button
                type="button"
                onClick={() =>
                  setItems(items.map((x) => (x.id === item.id ? { ...x, enabled: !x.enabled } : x)))
                }
                className={`rounded-lg border px-2.5 py-2 text-xs font-medium ${
                  item.enabled
                    ? 'border-white/25 bg-white text-black'
                    : 'border-white/15 bg-black text-neutral-400'
                }`}
              >
                {item.enabled ? 'Shown' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={() => move(idx, -1)}
                disabled={idx === 0}
                className="rounded-lg border border-white/15 p-2 text-neutral-300 disabled:opacity-30"
                aria-label="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => move(idx, 1)}
                disabled={idx === items.length - 1}
                className="rounded-lg border border-white/15 p-2 text-neutral-300 disabled:opacity-30"
                aria-label="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              {!item.pageId && (
                <button
                  type="button"
                  onClick={() => setItems(items.filter((x) => x.id !== item.id))}
                  className="rounded-lg border border-red-500/35 p-2 text-red-400"
                  aria-label="Delete link"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addCustomLink}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-white hover:border-white/35"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>Add external link</span>
      </button>
    </div>
  );
}

// ---------- 6. About Editor ----------
export function AboutEditorSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const [about, setAbout] = useState(config.about);
  const [paragraphsText, setParagraphsText] = useState(config.about.paragraphs.join('\n\n'));
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  const handleSave = () => {
    const paragraphs = paragraphsText
      .split('\n\n')
      .map((p) => p.trim())
      .filter(Boolean);
    void savePatch({ about: { ...about, paragraphs } }, 'About section saved');
  };

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="About Editor"
        description="Update the About FLICK CHAT section displayed on the homepage."
        saving={saving}
        saved={saved}
        dirty={
          JSON.stringify(about) !== JSON.stringify(config.about) ||
          paragraphsText !== config.about.paragraphs.join('\n\n')
        }
        onSave={handleSave}
        onCancel={() => {
          setAbout(config.about);
          setParagraphsText(config.about.paragraphs.join('\n\n'));
        }}
        onPreview={onPreview}
      />

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Heading">
            <input
              className={inputCls}
              value={about.heading}
              onChange={(e) => setAbout({ ...about, heading: e.target.value })}
            />
          </Field>
          <Field label="Platform label">
            <input
              className={inputCls}
              value={about.platformLabel}
              onChange={(e) => setAbout({ ...about, platformLabel: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Lead statement">
          <textarea
            rows={2}
            className={textareaCls}
            value={about.lead}
            onChange={(e) => setAbout({ ...about, lead: e.target.value })}
          />
        </Field>
        <Field label="Body paragraphs (separate with a blank line)">
          <textarea
            rows={5}
            className={textareaCls}
            value={paragraphsText}
            onChange={(e) => setParagraphsText(e.target.value)}
          />
        </Field>
        <Field label="Support / verification note">
          <input
            className={inputCls}
            value={about.supportNote}
            onChange={(e) => setAbout({ ...about, supportNote: e.target.value })}
          />
        </Field>
      </div>
    </div>
  );
}

// ---------- 7. Discord Settings ----------
export function DiscordSettingsSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const [discord, setDiscord] = useState(config.discord);
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Discord Settings"
        description="Configure the official Discord invite URL used in the navigation menu and footer."
        saving={saving}
        saved={saved}
        dirty={JSON.stringify(discord) !== JSON.stringify(config.discord)}
        onSave={() => void savePatch({ discord }, 'Discord settings saved')}
        onCancel={() => setDiscord(config.discord)}
        onPreview={onPreview}
      />

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <ToggleRow
          label="Show Join Discord link"
          description="Display in the three-line navigation menu and footer"
          checked={discord.enabled}
          onChange={(enabled) => setDiscord({ ...discord, enabled })}
        />
        <Field label="Button label">
          <input
            className={inputCls}
            value={discord.label}
            onChange={(e) => setDiscord({ ...discord, label: e.target.value })}
          />
        </Field>
        <Field label="Official Discord invite URL" hint="Example: https://discord.gg/your-invite-code">
          <input
            type="url"
            className={inputCls}
            value={discord.inviteUrl}
            onChange={(e) => setDiscord({ ...discord, inviteUrl: e.target.value })}
            placeholder="https://discord.gg/..."
          />
        </Field>
        <Field label="Community note">
          <textarea
            rows={2}
            className={textareaCls}
            value={discord.description}
            onChange={(e) => setDiscord({ ...discord, description: e.target.value })}
          />
        </Field>
      </div>
    </div>
  );
}

// ---------- 8. Animation Settings ----------
export function AnimationSettingsSection({
  config,
  onConfigSaved,
  onPreview,
  onReplayIntro,
}: ConfigEditorBaseProps & { onReplayIntro: () => void }) {
  const [animation, setAnimation] = useState(config.animation);
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="Animation Settings"
        description="Configure the cinematic opening logo intro, duration (2–4 seconds), skip control, and motion settings."
        saving={saving}
        saved={saved}
        dirty={JSON.stringify(animation) !== JSON.stringify(config.animation)}
        onSave={() => void savePatch({ animation }, 'Animation settings saved')}
        onCancel={() => setAnimation(config.animation)}
        onPreview={onPreview}
      />

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <ToggleRow
            label="Enable cinematic intro"
            checked={animation.introEnabled}
            onChange={(introEnabled) => setAnimation({ ...animation, introEnabled })}
          />
          <ToggleRow
            label="Once per browser session"
            checked={animation.introOncePerSession}
            onChange={(introOncePerSession) => setAnimation({ ...animation, introOncePerSession })}
          />
          <ToggleRow
            label="Allow Skip Intro button"
            checked={animation.allowSkipIntro}
            onChange={(allowSkipIntro) => setAnimation({ ...animation, allowSkipIntro })}
          />
          <ToggleRow
            label="Micro-interactions"
            description="Respects OS reduced-motion preferences"
            checked={animation.microInteractionsEnabled}
            onChange={(microInteractionsEnabled) => setAnimation({ ...animation, microInteractionsEnabled })}
          />
          <ToggleRow
            label="Page transitions"
            checked={animation.pageTransitionsEnabled}
            onChange={(pageTransitionsEnabled) => setAnimation({ ...animation, pageTransitionsEnabled })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 pt-2">
          <Field label="Intro title">
            <input
              className={inputCls}
              value={animation.introTitle}
              onChange={(e) => setAnimation({ ...animation, introTitle: e.target.value })}
            />
          </Field>
          <Field label={`Intro duration: ${(animation.introDurationMs / 1000).toFixed(1)}s`}>
            <input
              type="range"
              min={2000}
              max={4000}
              step={100}
              value={animation.introDurationMs}
              onChange={(e) =>
                setAnimation({ ...animation, introDurationMs: Number.parseInt(e.target.value, 10) })
              }
              className="mt-3 w-full accent-white"
            />
          </Field>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onReplayIntro}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Preview intro animation now</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- 9. SEO Settings ----------
export function SeoSettingsSection({ config, onConfigSaved, onPreview }: ConfigEditorBaseProps) {
  const [seo, setSeo] = useState(config.seo);
  const { saving, saved, savePatch } = useSectionSaver(onConfigSaved);

  return (
    <div className="space-y-6">
      <OwnerSectionHeader
        title="SEO Settings"
        description="Manage browser title, meta description, OpenGraph sharing fields, and search keywords."
        saving={saving}
        saved={saved}
        dirty={JSON.stringify(seo) !== JSON.stringify(config.seo)}
        onSave={() => void savePatch({ seo }, 'SEO metadata saved')}
        onCancel={() => setSeo(config.seo)}
        onPreview={onPreview}
      />

      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#111111] p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Site name">
            <input
              className={inputCls}
              value={seo.siteName}
              onChange={(e) => setSeo({ ...seo, siteName: e.target.value })}
            />
          </Field>
          <Field label="Meta title">
            <input
              className={inputCls}
              value={seo.metaTitle}
              onChange={(e) => setSeo({ ...seo, metaTitle: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Meta description">
          <textarea
            rows={2}
            className={textareaCls}
            value={seo.metaDescription}
            onChange={(e) => setSeo({ ...seo, metaDescription: e.target.value })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="OpenGraph title">
            <input
              className={inputCls}
              value={seo.ogTitle}
              onChange={(e) => setSeo({ ...seo, ogTitle: e.target.value })}
            />
          </Field>
          <Field label="OpenGraph image URL">
            <input
              className={inputCls}
              value={seo.ogImageUrl}
              onChange={(e) => setSeo({ ...seo, ogImageUrl: e.target.value })}
            />
          </Field>
        </div>
        <Field label="OpenGraph description">
          <textarea
            rows={2}
            className={textareaCls}
            value={seo.ogDescription}
            onChange={(e) => setSeo({ ...seo, ogDescription: e.target.value })}
          />
        </Field>
        <Field label="Keywords (comma-separated)">
          <input
            className={inputCls}
            value={seo.keywords}
            onChange={(e) => setSeo({ ...seo, keywords: e.target.value })}
          />
        </Field>
      </div>
    </div>
  );
}
