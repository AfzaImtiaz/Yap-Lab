import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Compass,
  Dices,
  ExternalLink,
  Lightbulb,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Wrench,
  X,
  Youtube,
} from 'lucide-react';
import {
  COACHING_TIPS,
  getResourcesForMilestone,
  ROADMAP_RESOURCES,
  type CoachingTip,
  type InAppToolId,
  type RoadmapResourceKind,
} from '../data/roadmapResources.ts';
import {
  SKILL_META,
  type RoadmapItem,
  type RoadmapStatus,
  type SkillKey,
  type SkillProfile,
  type UserProfile,
} from '../types/thinklab.ts';
import {
  toggleRoadmapResource,
  updateRoadmapItemStatus,
} from '../lib/firestoreService.ts';
import { SkillStatusLabel } from './StatusLabel.tsx';

interface RoadmapViewProps {
  isSignedIn: boolean;
  profile: UserProfile | null;
  skillProfiles: SkillProfile[];
  roadmapItems: RoadmapItem[];
  onSignIn: () => Promise<void>;
  onGenerateRoadmap: (focusSkillOverride?: SkillKey) => Promise<void>;
  onLaunchSession: (opts: {
    motionText?: string;
    motionSource?: string;
    sessionType?: 'training' | 'retest';
    targetSkill?: SkillKey;
  }) => void;
}

const ACTION_LABELS: Record<RoadmapItem['actionType'], string> = {
  exercise: 'Targeted drill',
  debate_drill: 'Practice debate',
  retest: 'Transfer retest',
  scrape_practice: 'Scraped topic drill',
};

const ALL_SKILLS: SkillKey[] = [
  'reasoning',
  'causal_reasoning',
  'evidence',
  'rebuttal',
];

function CoachOwlGlyph() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="8" fill="#4F46E5" />
      <circle cx="10.5" cy="12.5" r="3" fill="#FFFFFF" />
      <circle cx="17.5" cy="12.5" r="3" fill="#FFFFFF" />
      <circle cx="11" cy="12.5" r="1.2" fill="#0F172A" />
      <circle cx="18" cy="12.5" r="1.2" fill="#0F172A" />
      <path d="M12.5 16.5L14 18.5L15.5 16.5H12.5Z" fill="#FBBF24" />
    </svg>
  );
}

export function RoadmapView({
  isSignedIn,
  profile,
  skillProfiles,
  roadmapItems,
  onSignIn,
  onGenerateRoadmap,
  onLaunchSession,
}: RoadmapViewProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [focusOverride, setFocusOverride] = useState<SkillKey | 'auto'>('auto');
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null);

  // Resource Hub filters
  const [resourceKindFilter, setResourceKindFilter] = useState<RoadmapResourceKind | 'all'>('all');
  const [resourceSkillFilter, setResourceSkillFilter] = useState<SkillKey | 'all'>('all');

  // Interactive Assisting Tools Workbench state
  const [activeTool, setActiveTool] = useState<InAppToolId>('warrant_builder');

  // Tool 1: Warrant Bridge Builder
  const [wbClaim, setWbClaim] = useState(
    'Compulsory lecture attendance lowers independent study stamina.'
  );
  const [wbBecause, setWbBecause] = useState(
    'when students spend fixed morning hours passively taking verbatim notes, they treat presence as completed learning and delay active retrieval practice until exam week.'
  );
  const [wbImpact, setWbImpact] = useState(
    'surface memorization replaces deep synthesis across dense seminar modules.'
  );

  // Tool 2: Confounder Stress-Tester
  const [ctClaim, setCtClaim] = useState(
    'Higher social media usage causes lower semester GPAs.'
  );
  const [ctChecks, setCtChecks] = useState({
    reverse: false,
    thirdFactor: false,
    selection: false,
  });

  // Tool 3: Prep & Rebuttal Countdown Timer
  const [timerPresetSec, setTimerPresetSec] = useState(120);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);

  // Duolingo-style Pop-Up Coaching Tip state
  const [tipOpen, setTipOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);

  // Expand the active/first roadmap item automatically
  useEffect(() => {
    if (roadmapItems.length > 0 && !expandedStepId) {
      const active =
        roadmapItems.find((item) => item.status === 'in_progress') || roadmapItems[0];
      if (active) setExpandedStepId(active.id);
    }
  }, [roadmapItems, expandedStepId]);

  // Timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Pop a relevant coaching tip after brief engagement on the Roadmap page
  useEffect(() => {
    if (!isSignedIn) return;
    const prioritySkill =
      skillProfiles.find((s) => s.status === 'confirmed')?.skill ||
      skillProfiles.find((s) => s.status === 'suspected')?.skill;
    if (prioritySkill) {
      const matchIdx = COACHING_TIPS.findIndex((t) => t.skill === prioritySkill);
      if (matchIdx >= 0) setTipIndex(matchIdx);
    }
    const timeout = window.setTimeout(() => {
      setTipOpen(true);
    }, 1400);
    return () => window.clearTimeout(timeout);
  }, [isSignedIn, skillProfiles]);

  const currentTip: CoachingTip = COACHING_TIPS[tipIndex % COACHING_TIPS.length];

  function popRandomTip(preferredSkill?: SkillKey) {
    if (preferredSkill) {
      const matching = COACHING_TIPS.map((t, idx) => ({ t, idx })).filter(
        ({ t }) => t.skill === preferredSkill
      );
      if (matching.length > 0) {
        const pick = matching[Math.floor(Math.random() * matching.length)];
        setTipIndex(pick.idx);
        setTipOpen(true);
        return;
      }
    }
    const nextIdx =
      COACHING_TIPS.length > 1
        ? (tipIndex + 1 + Math.floor(Math.random() * (COACHING_TIPS.length - 1))) %
          COACHING_TIPS.length
        : 0;
    setTipIndex(nextIdx);
    setTipOpen(true);
  }

  function openInAppTool(toolId: InAppToolId) {
    setActiveTool(toolId);
    const el = document.getElementById('assisting-tools-workbench');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const filteredCatalog = useMemo(() => {
    return ROADMAP_RESOURCES.filter((res) => {
      if (resourceKindFilter !== 'all' && res.kind !== resourceKindFilter) return false;
      if (resourceSkillFilter !== 'all' && res.skill !== resourceSkillFilter) return false;
      return true;
    });
  }, [resourceKindFilter, resourceSkillFilter]);

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-3">
            Personalized Debate Roadmap
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
            Sign in to generate an interactive roadmap with curated articles, YouTube
            workshops, built-in debate tools, and adaptive coaching tips.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer min-h-[44px]"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  async function handleGenerate() {
    setGenerating(true);
    setError('');
    try {
      await onGenerateRoadmap(focusOverride === 'auto' ? undefined : focusOverride);
      popRandomTip(focusOverride === 'auto' ? undefined : focusOverride);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate roadmap.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleStatusChange(itemId: string, nextStatus: RoadmapStatus) {
    if (!profile) return;
    await updateRoadmapItemStatus(profile.uid, itemId, nextStatus);
    if (nextStatus === 'completed') {
      popRandomTip();
    }
  }

  async function handleToggleResource(item: RoadmapItem, resourceId: string) {
    if (!profile) return;
    const existing = item.completedResourceIds || [];
    const wasCompleted = existing.includes(resourceId);
    await toggleRoadmapResource(profile.uid, item.id, resourceId, existing);
    if (!wasCompleted) {
      popRandomTip(item.focusSkill);
    }
  }

  const completedCount = roadmapItems.filter((r) => r.status === 'completed').length;
  const progressPercent =
    roadmapItems.length > 0 ? Math.round((completedCount / roadmapItems.length) * 100) : 0;

  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  const wbHasClaim = wbClaim.trim().length >= 8;
  const wbHasMech = wbBecause.trim().length >= 15;
  const wbHasImpact = wbImpact.trim().length >= 8;
  const confounderScore =
    Number(ctChecks.reverse) + Number(ctChecks.thirdFactor) + Number(ctChecks.selection);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8 pb-24">
      {/* Header + Generator Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500 mb-1">
            <span>Tailored for {profile.displayName}</span>
            <span aria-hidden="true"> · </span>
            <span className="capitalize">{profile.experienceLevel}</span>
            {roadmapItems.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {completedCount} of {roadmapItems.length} milestones done ({progressPercent}%)
                </span>
              </>
            )}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Interactive Training Roadmap &amp; Toolkit
          </h1>
          {profile.goal && (
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Goal: {profile.goal}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => popRandomTip()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            Pop coaching tip
          </button>

          <select
            aria-label="Roadmap skill focus"
            value={focusOverride}
            onChange={(e) => setFocusOverride(e.target.value as SkillKey | 'auto')}
            className="px-3 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 min-h-[42px]"
          >
            <option value="auto">Focus: Auto from profile</option>
            <option value="reasoning">Focus: Reasoning (Warrant)</option>
            <option value="causal_reasoning">Focus: Causal Reasoning</option>
            <option value="evidence">Focus: Evidence &amp; Support</option>
            <option value="rebuttal">Focus: Rebuttal Precision</option>
          </select>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            {generating
              ? 'Building roadmap…'
              : roadmapItems.length > 0
                ? 'Regenerate roadmap'
                : 'Generate personalized roadmap'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Skill Status Strip + Overall Progress Bar */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ALL_SKILLS.map((skill) => {
            const sp = skillProfiles.find((item) => item.skill === skill);
            return (
              <div
                key={skill}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-2"
              >
                <span className="text-sm font-semibold text-slate-900">
                  {SKILL_META[skill].label}
                </span>
                <div className="flex items-center justify-between">
                  <SkillStatusLabel status={sp?.status || 'not_assessed'} />
                  <span className="text-xs text-slate-500 tabular-nums">
                    {sp ? `${sp.observationCount} obs` : '0 obs'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {roadmapItems.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                <span className="font-medium text-slate-800">Roadmap completion</span>
                <span className="font-mono tabular-nums">{progressPercent}%</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
            <span className="text-xs text-slate-500 whitespace-nowrap">
              Includes articles, YouTube workshops &amp; tools per milestone
            </span>
          </div>
        )}
      </section>

      {/* Personalized Milestones Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Your Practice Milestones
          </h2>
          {roadmapItems.length > 0 && (
            <span className="text-xs text-slate-500">
              Expand any milestone for its articles, videos &amp; tools
            </span>
          )}
        </div>

        {roadmapItems.length === 0 ? (
          <div className="bg-slate-950 text-white border border-slate-800 rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-indigo-300">
                <Compass className="w-4 h-4" />
                <span>Personalized Curriculum Ready</span>
              </div>
              <h3 className="text-xl font-bold text-white">
                Generate your 4-step roadmap with articles, videos &amp; drills
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                YapLab inspects your skill profile, experience level, and saved motions to
                sequence custom milestones—each paired with targeted reading, YouTube
                workshops, interactive tools, and tactical coaching tips.
              </p>
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Building roadmap…' : 'Generate my roadmap now'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {roadmapItems.map((item) => {
              const isDone = item.status === 'completed';
              const isExpanded = expandedStepId === item.id;
              const stepResources = getResourcesForMilestone(
                item.focusSkill,
                item.resourceIds
              );
              const completedRes = item.completedResourceIds || [];
              const resDoneCount = stepResources.filter((r) =>
                completedRes.includes(r.id)
              ).length;

              const articles = stepResources.filter((r) => r.kind === 'article');
              const videos = stepResources.filter((r) => r.kind === 'video');
              const tools = stepResources.filter((r) => r.kind === 'tool');

              return (
                <div
                  key={item.id}
                  className={`bg-white border rounded-xl transition-colors ${
                    isDone
                      ? 'border-slate-200 bg-slate-50/70'
                      : isExpanded
                        ? 'border-indigo-300'
                        : 'border-slate-200'
                  }`}
                >
                  <div className="p-6">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
                      <div className="space-y-2 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-indigo-600 tabular-nums">
                            0{item.order}.
                          </span>
                          <span>{SKILL_META[item.focusSkill].label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ACTION_LABELS[item.actionType]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {resDoneCount}/{stepResources.length} resources checked
                          </span>
                        </div>

                        <h3
                          className={`text-lg font-semibold ${
                            isDone ? 'text-slate-600 line-through' : 'text-slate-900'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                        {item.recommendedMotion && (
                          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 inline-block">
                            Practice motion: &ldquo;{item.recommendedMotion}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                          {(
                            [
                              { key: 'todo', label: 'To do', icon: Circle },
                              { key: 'in_progress', label: 'Active', icon: Clock },
                              { key: 'completed', label: 'Done', icon: CheckCircle2 },
                            ] as const
                          ).map((opt) => {
                            const Icon = opt.icon;
                            const active = item.status === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => handleStatusChange(item.id, opt.key)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                  active
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStepId(isExpanded ? null : item.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer min-h-[38px]"
                        >
                          {isExpanded ? 'Hide pack' : 'Articles, videos & tools'}
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onLaunchSession({
                              motionText: item.recommendedMotion,
                              motionSource: 'Personalized Roadmap',
                              sessionType:
                                item.actionType === 'retest' ? 'retest' : 'training',
                              targetSkill: item.focusSkill,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 whitespace-nowrap cursor-pointer min-h-[38px]"
                        >
                          Start drill
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Expanded Milestone Study Pack */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                          className="mt-6 pt-6 border-t border-slate-200 space-y-5"
                        >
                          {/* Step Coach Tip */}
                          {(item.coachTip || currentTip) && (
                            <div className="bg-slate-950 text-white rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <CoachOwlGlyph />
                                <div>
                                  <p className="text-xs font-mono text-indigo-300">
                                    Milestone Coaching Tip
                                  </p>
                                  <p className="text-sm text-slate-100 mt-0.5 leading-relaxed">
                                    {item.coachTip || currentTip.body}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => popRandomTip(item.focusSkill)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Dices className="w-3.5 h-3.5 text-indigo-300" />
                                Random tip
                              </button>
                            </div>
                          )}

                          {/* 3-Column Study Resources: Articles | YouTube Videos | Assisting Tools */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* Articles */}
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-2">
                                  <BookOpen className="w-4 h-4 text-indigo-600" />
                                  <span>Articles</span>
                                </div>
                                {articles.map((art) => {
                                  const checked = completedRes.includes(art.id);
                                  return (
                                    <div key={art.id} className="space-y-2">
                                      <p className="text-sm font-semibold text-slate-900">
                                        {art.title}
                                      </p>
                                      <p className="text-xs text-slate-500">
                                        {art.source} · {art.meta}
                                      </p>
                                      <p className="text-xs text-slate-600 leading-relaxed">
                                        {art.summary}
                                      </p>
                                      <div className="pt-2 flex items-center justify-between gap-2">
                                        {art.url && (
                                          <a
                                            href={art.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                                          >
                                            {art.actionLabel}
                                            <ExternalLink className="w-3 h-3" />
                                          </a>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleToggleResource(item, art.id)}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                            checked
                                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                          }`}
                                        >
                                          <Check className="w-3 h-3" />
                                          {checked ? 'Read' : 'Mark read'}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* YouTube Videos */}
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-2">
                                  <Youtube className="w-4 h-4 text-red-600" />
                                  <span>YouTube Videos</span>
                                </div>
                                {videos.map((vid) => {
                                  const checked = completedRes.includes(vid.id);
                                  return (
                                    <div key={vid.id} className="space-y-2">
                                      <p className="text-sm font-semibold text-slate-900">
                                        {vid.title}
                                      </p>
                                      <p className="text-xs text-slate-500">
                                        {vid.source} · {vid.meta}
                                      </p>
                                      <p className="text-xs text-slate-600 leading-relaxed">
                                        {vid.summary}
                                      </p>
                                      <div className="pt-2 flex items-center justify-between gap-2">
                                        {vid.url && (
                                          <a
                                            href={vid.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                                          >
                                            {vid.actionLabel}
                                            <ExternalLink className="w-3 h-3" />
                                          </a>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleToggleResource(item, vid.id)}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                            checked
                                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                          }`}
                                        >
                                          <Check className="w-3 h-3" />
                                          {checked ? 'Watched' : 'Mark watched'}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Assisting Tools */}
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-2">
                                  <Wrench className="w-4 h-4 text-indigo-600" />
                                  <span>Assisting Tools</span>
                                </div>
                                {tools.map((tool) => {
                                  const checked = completedRes.includes(tool.id);
                                  return (
                                    <div key={tool.id} className="space-y-2">
                                      <p className="text-sm font-semibold text-slate-900">
                                        {tool.title}
                                      </p>
                                      <p className="text-xs text-slate-500">
                                        {tool.source} · {tool.meta}
                                      </p>
                                      <p className="text-xs text-slate-600 leading-relaxed">
                                        {tool.summary}
                                      </p>
                                      <div className="pt-2 flex items-center justify-between gap-2">
                                        {tool.inAppToolId ? (
                                          <button
                                            type="button"
                                            onClick={() => openInAppTool(tool.inAppToolId!)}
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                                          >
                                            {tool.actionLabel}
                                            <ArrowRight className="w-3 h-3" />
                                          </button>
                                        ) : tool.url ? (
                                          <a
                                            href={tool.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                                          >
                                            {tool.actionLabel}
                                            <ExternalLink className="w-3 h-3" />
                                          </a>
                                        ) : null}
                                        <button
                                          type="button"
                                          onClick={() => handleToggleResource(item, tool.id)}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                            checked
                                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                          }`}
                                        >
                                          <Check className="w-3 h-3" />
                                          {checked ? 'Used' : 'Mark used'}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Assisting Tools Workbench */}
      <section
        id="assisting-tools-workbench"
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-indigo-600 font-semibold">
              Interactive Assisting Tools
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              Practice Tools Before You Enter the Round
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'warrant_builder', label: 'Warrant Builder' },
                { id: 'confounder_tester', label: 'Confounder Tester' },
                { id: 'prep_timer', label: 'Prep & Rebuttal Timer' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTool(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTool === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeTool === 'warrant_builder' && (
            <motion.div
              key="warrant_builder"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    1. Claim (What happens?)
                  </label>
                  <input
                    type="text"
                    value={wbClaim}
                    onChange={(e) => setWbClaim(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    2. Causal Warrant (&ldquo;Because…&rdquo; — actor incentive &amp; step-by-step link)
                  </label>
                  <textarea
                    rows={3}
                    value={wbBecause}
                    onChange={(e) => setWbBecause(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    3. Impact (&ldquo;Therefore…&rdquo; — who is affected &amp; why it matters)
                  </label>
                  <input
                    type="text"
                    value={wbImpact}
                    onChange={(e) => setWbImpact(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 bg-slate-950 text-white rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-indigo-300">Live Structure Check</span>
                  <span className="tabular-nums text-slate-300">
                    {Number(wbHasClaim) + Number(wbHasMech) + Number(wbHasImpact)}/3 links
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className={wbHasClaim ? 'text-emerald-300' : 'text-slate-500'}>
                    {wbHasClaim ? '✓ Claim clear' : '○ Add claim'}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className={wbHasMech ? 'text-emerald-300' : 'text-slate-500'}>
                    {wbHasMech ? '✓ Mechanism supplied' : '○ Expand warrant'}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className={wbHasImpact ? 'text-emerald-300' : 'text-slate-500'}>
                    {wbHasImpact ? '✓ Impact stated' : '○ Add impact'}
                  </span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed bg-slate-900 border border-slate-800 rounded-lg p-3.5">
                  <strong>Assembled case:</strong> {wbClaim.trim() || '…'} Because{' '}
                  {wbBecause.trim() || '…'}, therefore {wbImpact.trim() || '…'}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    onLaunchSession({
                      sessionType: 'training',
                      targetSkill: 'reasoning',
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  Test this structure in Debate Lab
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}

          {activeTool === 'confounder_tester' && (
            <motion.div
              key="confounder_tester"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Causal claim to stress-test
                  </label>
                  <input
                    type="text"
                    value={ctClaim}
                    onChange={(e) => setCtClaim(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-2.5">
                  {(
                    [
                      {
                        key: 'reverse',
                        title: '1. Reverse Causation Check',
                        desc: 'Could the effect actually be causing the alleged cause (e.g. struggling students seeking distraction online)?',
                      },
                      {
                        key: 'thirdFactor',
                        title: '2. Hidden Third Variable Check',
                        desc: 'Could an outside factor (workload, family income, mental fatigue) be driving both trends simultaneously?',
                      },
                      {
                        key: 'selection',
                        title: '3. Selection Bias Check',
                        desc: 'Do the people observed in your example self-select differently from the whole population under a policy?',
                      },
                    ] as const
                  ).map((chk) => {
                    const checked = ctChecks[chk.key];
                    return (
                      <button
                        key={chk.key}
                        type="button"
                        onClick={() =>
                          setCtChecks((prev) => ({ ...prev, [chk.key]: !prev[chk.key] }))
                        }
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                          checked
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span>
                          <span className="block text-xs font-semibold text-slate-900">
                            {chk.title}
                          </span>
                          <span className="block text-xs text-slate-600 mt-0.5">
                            {chk.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 bg-slate-950 text-white rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-indigo-300">Causal Readiness</span>
                  <span className="tabular-nums">{confounderScore}/3 checks cleared</span>
                </div>
                <p className="text-sm font-medium text-white leading-snug">
                  &ldquo;{ctClaim || 'Enter a causal claim'}&rdquo;
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {confounderScore === 3
                    ? 'All three counterfactual traps addressed. You are ready to defend this mechanism against an opponent challenge.'
                    : 'Before citing this in Debate Lab, explicitly explain why at least one alternative cause or reverse arrow does not account for the full effect.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchSession({
                      sessionType: 'retest',
                      targetSkill: 'causal_reasoning',
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  Practice Causal Reasoning round
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}

          {activeTool === 'prep_timer' && (
            <motion.div
              key="prep_timer"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
            >
              <div className="lg:col-span-5 bg-slate-950 text-white rounded-xl p-6 text-center space-y-4">
                <p className="text-xs font-mono text-indigo-300">
                  Tournament Prep &amp; Drill Clock
                </p>
                <p className="text-5xl font-bold font-mono tabular-nums tracking-tight text-white">
                  {formattedTimer}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    {timerRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> Start
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft(timerPresetSec);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    Select preset duration
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { sec: 120, label: '2m Rebuttal Sprint' },
                      { sec: 300, label: '5m Case Outline' },
                      { sec: 420, label: '7m WUDC Speech' },
                      { sec: 900, label: '15m BP Prep' },
                    ].map((preset) => (
                      <button
                        key={preset.sec}
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerPresetSec(preset.sec);
                          setSecondsLeft(preset.sec);
                        }}
                        className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          timerPresetSec === preset.sec
                            ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Use the 2-minute rebuttal sprint to answer an imagined opponent’s toughest
                  objection before submitting in Debate Lab, or run the 15-minute British
                  Parliamentary clock alongside a randomized DebateData.io motion.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Curated Resource Library: Articles, YouTube Videos & External Assisting Tools */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Complete Debate Study Library
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Curated articles, YouTube workshops, and assisting tools indexed by reasoning skill.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'article', label: 'Articles' },
                  { key: 'video', label: 'YouTube' },
                  { key: 'tool', label: 'Tools' },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setResourceKindFilter(t.key)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    resourceKindFilter === t.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter library by skill"
              value={resourceSkillFilter}
              onChange={(e) =>
                setResourceSkillFilter(e.target.value as SkillKey | 'all')
              }
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All skills</option>
              {ALL_SKILLS.map((sk) => (
                <option key={sk} value={sk}>
                  {SKILL_META[sk].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCatalog.map((res) => {
            const KindIcon =
              res.kind === 'article'
                ? BookOpen
                : res.kind === 'video'
                  ? Youtube
                  : Wrench;
            return (
              <div
                key={res.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <KindIcon
                        className={`w-3.5 h-3.5 ${
                          res.kind === 'video' ? 'text-red-600' : 'text-indigo-600'
                        }`}
                      />
                      <span className="capitalize">{res.kind}</span>
                    </span>
                    <span>{SKILL_META[res.skill].label}</span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                    {res.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {res.source} · {res.meta}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {res.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  {res.inAppToolId ? (
                    <button
                      type="button"
                      onClick={() => openInAppTool(res.inAppToolId!)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      {res.actionLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : res.url ? (
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {res.actionLabel}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Duolingo-Style Floating Pop-Up Coaching Tip */}
      <AnimatePresence>
        {tipOpen && (
          <motion.aside
            role="status"
            aria-label="YapLab coaching tip"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] sm:w-96 bg-slate-950 text-white border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CoachOwlGlyph />
                <div>
                  <p className="text-xs font-mono text-indigo-300">
                    Quick Coach Tip · {SKILL_META[currentTip.skill].label}
                  </p>
                  <h3 className="text-sm font-semibold text-white leading-snug">
                    {currentTip.headline}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss coaching tip"
                onClick={() => setTipOpen(false)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed mt-3">
              {currentTip.body}
            </p>
            <p className="text-xs text-amber-200 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 mt-2.5">
              {currentTip.quickCheck}
            </p>

            <div className="mt-3.5 pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => popRandomTip()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5 text-indigo-300" />
                Next tip
              </button>

              <div className="flex items-center gap-2">
                {currentTip.toolId && (
                  <button
                    type="button"
                    onClick={() => {
                      openInAppTool(currentTip.toolId!);
                      setTipOpen(false);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-indigo-200 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    Open tool
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTipOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
