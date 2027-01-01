import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ComparisonConfig, ComparisonEntry, SiteConfig } from '../../../shared/types.ts';
import {
  FLICK_OFFICIAL_REPO_URL,
  FLICK_SHARK_LOGO_URL,
  MULTI_APP_COMPARISON,
} from '../../data/repoAuditData.ts';
import { BrandLogo } from '../ui/BrandLogo.tsx';

interface ComparePageProps {
  config: SiteConfig;
  comparisonConfig: ComparisonConfig;
  entries: ComparisonEntry[];
}

export function ComparePage({ config, comparisonConfig }: ComparePageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-8 sm:pb-24">
      <section className="rounded-[32px] border border-white/15 bg-gradient-to-b from-[#0E0E10] to-[#050506] p-7 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16)] sm:p-10">
        <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-neutral-400 uppercase">
          Platform Comparison
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          FLICK CHAT vs Discord, WhatsApp, TikTok &amp; Snapchat
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-neutral-400 sm:text-base">
          An honest, neutral breakdown across ten core communication and community categories. Competitor
          entries reflect publicly documented capabilities; FLICK CHAT entries reflect audited code inside{' '}
          <a
            href={FLICK_OFFICIAL_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline-offset-4 hover:underline"
          >
            flickb713-debug/flick-chat
          </a>
          .
        </p>

        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-white/12 bg-white/[0.03] p-4 text-neutral-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-white" />
          <p className="text-xs leading-relaxed sm:text-sm">
            FLICK CHAT focuses on direct messaging, group communities, voice/video communication, and profile
            customization. It does <span className="font-semibold text-white">not</span> implement a public
            TikTok-style algorithmic short-form video feed (video is supported inside chat threads only).
          </p>
        </div>
      </section>

      {/* Rounded 5-Platform Comparison Table */}
      <div className="mt-8 overflow-hidden rounded-[32px] border border-white/15 bg-[#070709] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/12 bg-white/[0.035] text-xs font-medium text-neutral-400">
                <th className="w-[15%] px-6 py-4 uppercase tracking-[0.1em]">Category</th>
                <th className="w-[19%] px-6 py-4 text-white">
                  <span className="inline-flex items-center gap-2">
                    <BrandLogo
                      src={config.logoUrl || FLICK_SHARK_LOGO_URL}
                      alt="FLICK CHAT"
                      className="h-5 w-5"
                      roundedClass="rounded-md"
                    />
                    <span className="font-display text-xs font-semibold tracking-[0.08em]">
                      FLICK CHAT
                    </span>
                  </span>
                </th>
                <th className="w-[16.5%] px-6 py-4 uppercase tracking-[0.08em]">Discord</th>
                <th className="w-[16.5%] px-6 py-4 uppercase tracking-[0.08em]">WhatsApp</th>
                <th className="w-[16.5%] px-6 py-4 uppercase tracking-[0.08em]">TikTok</th>
                <th className="w-[16.5%] px-6 py-4 uppercase tracking-[0.08em]">Snapchat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {MULTI_APP_COMPARISON.map((row) => (
                <tr key={row.category} className="align-top transition-colors hover:bg-white/[0.02]">
                  <td className="px-6 py-4 font-medium text-white">{row.category}</td>
                  <td className="bg-white/[0.03] px-6 py-4 text-xs leading-relaxed text-white">
                    {row.flickChat}
                  </td>
                  <td className="px-6 py-4 text-xs leading-relaxed text-neutral-400">{row.discord}</td>
                  <td className="px-6 py-4 text-xs leading-relaxed text-neutral-400">{row.whatsapp}</td>
                  <td className="px-6 py-4 text-xs leading-relaxed text-neutral-400">{row.tiktok}</td>
                  <td className="px-6 py-4 text-xs leading-relaxed text-neutral-400">{row.snapchat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verified Strengths Cards */}
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: 'Structured Communities',
            body: 'Combines categories, locked channels, custom role wizards, and moderation verification levels in a focused dark interface.',
          },
          {
            title: 'Voice, Video & Screen Share',
            body: 'Includes 1:1 WebRTC voice and video calling, persistent group voice rooms, and a unified screen-sharing bridge.',
          },
          {
            title: 'Customization & Economy',
            body: 'Ships with 16 built-in PNG avatar decorations, profile effects, name plates, daily login Coins, and gifting.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-[28px] border border-white/14 bg-[#070709] p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)]"
          >
            <CheckCircle2 className="h-4 w-4 text-white" />
            <h2 className="mt-3 font-display text-base font-semibold text-white">{item.title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-neutral-400">{item.body}</p>
          </div>
        ))}
      </div>

      {comparisonConfig.disclaimer && (
        <p className="mt-6 px-2 text-xs text-neutral-500">{comparisonConfig.disclaimer}</p>
      )}
    </div>
  );
}
