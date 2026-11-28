import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Headphones,
  Newspaper,
  RefreshCw,
  Video,
  Wrench,
} from 'lucide-react';
import type {
  DebateSide,
  MotionResourceCategory,
  MotionResourceItem,
  SkillKey,
} from '../types/thinklab.ts';

interface MotionResourcesPanelProps {
  motionText: string;
  side: DebateSide;
  focusSkill?: SkillKey;
  topicBrief: string;
  resources: MotionResourceItem[];
  loading: boolean;
  error: string;
  onFetchResources: () => void;
  compactHeaderTitle?: string;
}

const CATEGORY_META: Record<
  MotionResourceCategory,
  {
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
  }
> = {
  journal: {
    label: 'News & Journals',
    shortLabel: 'Journals',
    icon: Newspaper,
    accentClass: 'text-indigo-700',
  },
  article: {
    label: 'Reads & Briefs',
    shortLabel: 'Reads',
    icon: BookOpen,
    accentClass: 'text-emerald-700',
  },
  video: {
    label: 'Videos & Talks',
    shortLabel: 'Videos',
    icon: Video,
    accentClass: 'text-rose-700',
  },
  podcast: {
    label: 'Podcasts & Audio',
    shortLabel: 'Podcasts',
    icon: Headphones,
    accentClass: 'text-amber-700',
  },
  tool: {
    label: 'Research & Data Tools',
    shortLabel: 'Tools',
    icon: Wrench,
    accentClass: 'text-slate-700',
  },
};

export function MotionResourcesPanel({
  motionText,
  side,
  topicBrief,
  resources,
  loading,
  error,
  onFetchResources,
  compactHeaderTitle = 'Motion-Specific Reading, Journals, Videos & Podcasts',
}: MotionResourcesPanelProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | MotionResourceCategory>(
    'all'
  );

  const filtered = useMemo(() => {
    if (selectedCategory === 'all') return resources;
    return resources.filter((r) => r.category === selectedCategory);
  }, [resources, selectedCategory]);

  const counts = useMemo(() => {
    const map: Record<'all' | MotionResourceCategory, number> = {
      all: resources.length,
      journal: 0,
      article: 0,
      video: 0,
      podcast: 0,
      tool: 0,
    };
    resources.forEach((r) => {
      map[r.category] = (map[r.category] || 0) + 1;
    });
    return map;
  }, [resources]);

  return (
    <section
      aria-label="Motion-specific research resources"
      className="border border-slate-200 bg-slate-50/70 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-mono text-indigo-700 font-semibold">
            Motion Research Pack · {side === 'proposition' ? 'Proposition' : 'Opposition'}
          </p>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            {compactHeaderTitle}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">
            Tailored sources specifically for: {motionText}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onFetchResources}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-950 rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading
            ? 'Researching motion…'
            : resources.length > 0
              ? 'Refresh motion sources'
              : 'Find reads, journals & media'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onFetchResources}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading && resources.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      )}

      {!loading && resources.length === 0 && !error && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 text-xs text-slate-600 leading-relaxed">
          Click <span className="font-semibold text-slate-900">Find reads, journals &amp; media</span>{' '}
          to pull motion-specific news journals, policy reads, video explainers, podcasts, and
          empirical tools tailored to this debate topic.
        </div>
      )}

      {resources.length > 0 && (
        <>
          {topicBrief && (
            <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">Core clash brief: </span>
              {topicBrief}
            </div>
          )}

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All (${counts.all})`],
                ['journal', `News & Journals (${counts.journal})`],
                ['article', `Reads (${counts.article})`],
                ['video', `Videos (${counts.video})`],
                ['podcast', `Podcasts (${counts.podcast})`],
                ['tool', `Tools (${counts.tool})`],
              ] as const
            ).map(([cat, label]) => {
              if (cat !== 'all' && counts[cat] === 0) return null;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((item) => {
              const meta = CATEGORY_META[item.category];
              const Icon = meta.icon;
              return (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.accentClass}`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {meta.shortLabel}
                      </span>
                      <span className="text-xs text-slate-500 truncate">
                        {item.sourceName}
                        {item.isGroundedUrl ? ' · Verified link' : ''}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500 truncate">
                      {item.relevanceNote}
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
