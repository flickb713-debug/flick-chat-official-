import { ArrowUpRight, GitCommit, Sparkles, Wrench } from 'lucide-react';
import { useState } from 'react';
import type { SiteConfig, UpdateEntry } from '../../../shared/types.ts';
import {
  FLICK_OFFICIAL_REPO_URL,
  VERIFIED_REPO_UPDATES,
  type RepoCommitUpdate,
} from '../../data/repoAuditData.ts';

interface UpdatesPageProps {
  config: SiteConfig;
  updates: UpdateEntry[];
}

const FILTERS: Array<'All' | RepoCommitUpdate['category']> = [
  'All',
  'New Feature',
  'Improvement',
  'Bug Fix',
  'Android Build',
];

export function UpdatesPage({ updates }: UpdatesPageProps) {
  const [filter, setFilter] = useState<'All' | RepoCommitUpdate['category']>('All');

  const publishedOwnerUpdates = updates.filter((u) => u.published);
  const filteredCommits =
    filter === 'All'
      ? VERIFIED_REPO_UPDATES
      : VERIFIED_REPO_UPDATES.filter((item) => item.category === filter);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 sm:px-8 sm:pb-24">
      <section className="rounded-[32px] border border-white/15 bg-gradient-to-b from-[#0E0E10] to-[#050506] p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] sm:p-10">
        <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-neutral-400 uppercase">
          Product Updates
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          Verified development changelog.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-400 sm:text-base">
          Release notes published by the owner and commit-backed updates pulled directly from{' '}
          <a
            href={FLICK_OFFICIAL_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-white underline-offset-4 hover:underline"
          >
            <span>github.com/flickb713-debug/flick-chat</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          . No fabricated release dates.
        </p>
      </section>

      {/* Owner-Managed Release Notes */}
      {publishedOwnerUpdates.length > 0 && (
        <section className="mt-8 space-y-4">
          <p className="px-2 font-mono text-[11px] font-medium tracking-[0.16em] text-neutral-500 uppercase">
            Published Release Notes
          </p>
          {publishedOwnerUpdates.map((entry) => (
            <article
              key={entry.id}
              className="rounded-[28px] border border-white/16 bg-[#070709] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs tabular-nums text-white">
                  {entry.version} {entry.isLatest ? '· Latest' : ''}
                </span>
                <span className="font-mono text-xs tabular-nums text-neutral-500">
                  {entry.releaseDate}
                </span>
              </div>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">{entry.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">{entry.summary}</p>

              {(entry.newFeatures.length > 0 ||
                entry.improvements.length > 0 ||
                entry.bugFixes.length > 0) && (
                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
                  {entry.newFeatures.length > 0 && (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>New features</span>
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs text-neutral-300">
                        {entry.newFeatures.map((line, i) => (
                          <li key={i}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(entry.improvements.length > 0 || entry.bugFixes.length > 0) && (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                        <Wrench className="h-3.5 w-3.5" />
                        <span>Improvements &amp; fixes</span>
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs text-neutral-300">
                        {[...entry.improvements, ...entry.bugFixes].map((line, i) => (
                          <li key={i}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {/* Commit-Backed Repository History inside Rounded Card */}
      <section className="mt-10 rounded-[32px] border border-white/14 bg-[#070709] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] sm:p-8">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-neutral-500 uppercase">
              GitHub Commit Timeline
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-white">
              Recent verified repository activity
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((cat) => {
              const isActive = cat === filter;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-[0.97] ${
                    isActive
                      ? 'bg-white text-black shadow-[0_2px_12px_rgba(255,255,255,0.22)]'
                      : 'border border-white/14 bg-white/[0.03] text-neutral-300 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-2 divide-y divide-white/10">
          {filteredCommits.map((item) => (
            <div
              key={item.hash}
              className="flex flex-col gap-2 py-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
                  <span className="inline-flex items-center gap-1 font-mono text-white">
                    <GitCommit className="h-3.5 w-3.5 text-neutral-500" />
                    {item.hash}
                  </span>
                  <span>{item.category}</span>
                </div>
                <h3 className="mt-1.5 font-display text-base font-medium text-white">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-400">{item.detail}</p>
              </div>
              <span className="shrink-0 font-mono text-xs tabular-nums text-neutral-500">
                {item.date}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
