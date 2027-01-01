import { motion } from 'framer-motion';
import { ArrowUpRight, CheckCircle2, Code2 } from 'lucide-react';
import { useState } from 'react';
import type { FeatureItem, SiteConfig } from '../../../shared/types.ts';
import {
  FLICK_OFFICIAL_REPO_URL,
  VERIFIED_APP_FEATURES,
  type RealShowcaseScreenId,
  type VerifiedFeatureEntry,
} from '../../data/repoAuditData.ts';
import { RealFlickScreen, SHOWCASE_TABS } from '../showcase/FlickAppShowcase.tsx';
import { FeatureIcon } from '../ui/BrandLogo.tsx';

interface FeaturesPageProps {
  config: SiteConfig;
  features: FeatureItem[];
}

const CATEGORIES: Array<'All' | VerifiedFeatureEntry['category']> = [
  'All',
  'Messaging',
  'Communities',
  'Voice & Video',
  'Customization',
  'Economy',
];

export function FeaturesPage(_props: FeaturesPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | VerifiedFeatureEntry['category']>('All');
  const [selectedFeatureId, setSelectedFeatureId] = useState<string>(VERIFIED_APP_FEATURES[0].id);

  const visibleFeatures =
    selectedCategory === 'All'
      ? VERIFIED_APP_FEATURES
      : VERIFIED_APP_FEATURES.filter((item) => item.category === selectedCategory);

  const activeFeature =
    visibleFeatures.find((item) => item.id === selectedFeatureId) ?? visibleFeatures[0] ?? VERIFIED_APP_FEATURES[0];

  const previewScreen: RealShowcaseScreenId = activeFeature.showcaseScreen;
  const previewMeta = SHOWCASE_TABS.find((t) => t.id === previewScreen) ?? SHOWCASE_TABS[0];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-8 sm:pb-24">
      <section className="rounded-[32px] border border-white/15 bg-gradient-to-b from-[#0E0E10] to-[#050506] p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] sm:p-10">
        <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-neutral-400 uppercase">
          Verified Features
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          Everything implemented in FLICK CHAT.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-400 sm:text-base">
          Audited directly from the{' '}
          <a
            href={FLICK_OFFICIAL_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-white underline-offset-4 hover:underline"
          >
            <span>official repository</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          . Select any feature card to preview its matching live interface.
        </p>

        {/* Rounded Pill Category Filters */}
        <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-white/10 pt-6">
          {CATEGORIES.map((cat) => {
            const isActive = cat === selectedCategory;
            const count =
              cat === 'All'
                ? VERIFIED_APP_FEATURES.length
                : VERIFIED_APP_FEATURES.filter((f) => f.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  const first =
                    cat === 'All'
                      ? VERIFIED_APP_FEATURES[0]
                      : VERIFIED_APP_FEATURES.find((f) => f.category === cat);
                  if (first) setSelectedFeatureId(first.id);
                }}
                className={`min-h-[38px] rounded-full px-4 py-2 text-xs font-medium transition-all active:scale-[0.97] ${
                  isActive
                    ? 'bg-white text-black shadow-[0_2px_12px_rgba(255,255,255,0.24)]'
                    : 'border border-white/14 bg-white/[0.03] text-neutral-300 hover:border-white/30 hover:text-white'
                }`}
              >
                {cat}{' '}
                <span className={isActive ? 'tabular-nums text-black/60' : 'tabular-nums text-neutral-500'}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split Feature Cards + Sticky Rounded Phone Showcase */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          {visibleFeatures.map((feat) => {
            const isSelected = feat.id === activeFeature.id;
            return (
              <motion.button
                key={feat.id}
                type="button"
                layout
                onClick={() => setSelectedFeatureId(feat.id)}
                className={`flex h-full flex-col justify-between rounded-[28px] border p-6 text-left shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all active:scale-[0.99] ${
                  isSelected
                    ? 'border-white/45 bg-white/[0.08]'
                    : 'border-white/12 bg-[#070709] hover:border-white/28 hover:bg-[#0D0D10]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${
                        isSelected
                          ? 'border-white bg-white text-black'
                          : 'border-white/16 bg-white/[0.05] text-white'
                      }`}
                    >
                      <FeatureIcon iconKey={feat.iconKey} className="h-[18px] w-[18px]" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-neutral-300">
                      <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                      <span>{feat.status}</span>
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-base font-semibold text-white">{feat.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">{feat.description}</p>
                </div>

                <div className="mt-5 flex items-center gap-1.5 border-t border-white/10 pt-3 font-mono text-[10px] text-neutral-500">
                  <Code2 className="h-3 w-3 shrink-0" />
                  <span className="truncate">{feat.sourceRef}</span>
                </div>
              </motion.button>
            );
          })}
        </div>

        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-6">
            <div className="rounded-[32px] border border-white/16 bg-[#070709] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14)] sm:p-6">
              <div className="mb-4 border-b border-white/10 pb-3.5">
                <p className="font-mono text-[11px] tracking-[0.14em] text-neutral-400 uppercase">
                  {activeFeature.category} · {activeFeature.status}
                </p>
                <h3 className="mt-1 font-display text-lg font-semibold text-white">
                  {activeFeature.title}
                </h3>
                <p className="mt-1 font-mono text-[11px] text-neutral-500">{previewMeta.source}</p>
              </div>

              <div className="mx-auto w-full max-w-[340px] rounded-[36px] border border-white/22 bg-[#050506] p-2.5 shadow-[0_26px_70px_-24px_rgba(255,255,255,0.16),inset_0_1px_0_0_rgba(255,255,255,0.18)]">
                <div className="h-[430px] overflow-hidden rounded-[28px] border border-white/10 bg-[#000000]">
                  <RealFlickScreen screen={previewScreen} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
