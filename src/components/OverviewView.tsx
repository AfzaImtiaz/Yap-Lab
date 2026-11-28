import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Dices,
  Globe,
  LogOut,
  Settings,
  Sparkles,
} from 'lucide-react';
import {
  SKILL_META,
  type Assessment,
  type DebateDataMotion,
  type DebateSession,
  type MotionSource,
  type RoadmapItem,
  type SkillKey,
  type SkillProfile,
  type UserProfile,
} from '../types/thinklab.ts';
import { SkillStatusLabel } from './StatusLabel.tsx';
import type { NavTab } from './TopBar.tsx';
import { safePostJson } from '../lib/safeFetch.ts';

interface OverviewViewProps {
  isSignedIn: boolean;
  authLoading: boolean;
  profile: UserProfile | null;
  sessions: DebateSession[];
  assessments: Assessment[];
  skillProfiles: SkillProfile[];
  roadmapItems: RoadmapItem[];
  motionSources: MotionSource[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenProfileModal: () => void;
  onLoadAliDemo: () => Promise<void>;
  onNavigate: (tab: NavTab) => void;
  onLaunchSession: (opts: {
    motionText?: string;
    motionSource?: string;
    sessionType?: 'training' | 'retest';
    targetSkill?: SkillKey;
  }) => void;
}

const ALL_SKILLS: SkillKey[] = [
  'reasoning',
  'causal_reasoning',
  'evidence',
  'rebuttal',
];

const LOOP_PREVIEW_STEPS = [
  {
    id: 'challenge',
    num: '01.',
    title: 'Probing Challenge',
    summary:
      'YapLab reads your actual wording and asks one Socratic question per argument—never declaring a verdict upfront.',
    quote: '“compulsory attendance makes students dependent and lazy”',
    output:
      'Question: How does sitting in a scheduled lecture prevent a student from studying independently outside class hours?',
  },
  {
    id: 'diagnose',
    num: '02.',
    title: 'Verbatim-Quoted Diagnosis',
    summary:
      'Up to two priority weaknesses appear, each verified to quote your exact text word for word, alongside strengths and a Contest button.',
    quote: '“makes students dependent and lazy”',
    output:
      'Missing Warrant · Moderate · High confidence — States an effect without explaining the causal mechanism. (AI estimate · Contestable)',
  },
  {
    id: 'exercise',
    num: '03.',
    title: 'Targeted Practice',
    summary:
      'Complete one focused drill on a completely different topic—like identifying a missing warrant or separating correlation from causation.',
    quote: 'Topic: Remote work mandates for junior engineers',
    output:
      'Prompt: Supply a two-step causal link rather than asserting that rigid schedules reduce innovation.',
  },
  {
    id: 'retest',
    num: '04.',
    title: 'Retest & Profile Transfer',
    summary:
      'Debate an unseen motion later. Plain deterministic code checks whether the same pattern returned and updates suspected → confirmed → improving.',
    quote: 'Before: Compulsory attendance → After: Social media & grades',
    output:
      'Status: Improving (1 clean follow-up session after exercise) · Outcome: Improved',
  },
] as const;

export function OverviewView({
  isSignedIn,
  authLoading,
  profile,
  sessions,
  assessments,
  skillProfiles,
  roadmapItems,
  motionSources,
  onSignIn,
  onSignOut,
  onOpenProfileModal,
  onLoadAliDemo,
  onNavigate,
  onLaunchSession,
}: OverviewViewProps) {
  const [seeding, setSeeding] = useState(false);
  const [activeLoopStep, setActiveLoopStep] = useState<string>('challenge');

  // Interactive DebateData Live Shuffle Card
  const [liveMotions, setLiveMotions] = useState<DebateDataMotion[]>([]);
  const [liveIndex, setLiveIndex] = useState(0);
  const [shuffling, setShuffling] = useState(false);
  const [showInfoslide, setShowInfoslide] = useState(false);

  async function drawRandomDebateData(forceFetch = false) {
    if (!forceFetch && liveMotions.length > 1 && liveIndex < liveMotions.length - 1) {
      setLiveIndex((prev) => prev + 1);
      setShowInfoslide(false);
      return;
    }

    setShuffling(true);
    setShowInfoslide(false);
    try {
      const data = await safePostJson<{ motions?: DebateDataMotion[] }>(
        '/api/motions/debatedata',
        {
          dateFrom: 1981,
          dateTo: 2026,
          searchText: '',
          pageNumber: Math.floor(Math.random() * 12),
          randomActivated: true,
        }
      );
      if (Array.isArray(data.motions) && data.motions.length > 0) {
        setLiveMotions(data.motions);
        setLiveIndex(0);
      }
    } catch {
      // Non-fatal preview fallback
    } finally {
      setShuffling(false);
    }
  }

  useEffect(() => {
    drawRandomDebateData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const featuredMotion = liveMotions[liveIndex] || null;
  const activePreview =
    LOOP_PREVIEW_STEPS.find((s) => s.id === activeLoopStep) || LOOP_PREVIEW_STEPS[0];

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        {/* Talizen-inspired Architectural Obsidian Hero + Live DebateData Deck */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="bg-slate-950 text-white rounded-2xl p-8 sm:p-12 border border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-mono text-indigo-300 tracking-wide mb-4">
                Longitudinal Debate Reasoning Coach · 1981–2026 Archive Connected
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white max-w-2xl mb-5">
                Track the reasoning mistakes you repeat, train them, and test transfer.
              </h1>
              <p className="text-base text-slate-300 max-w-xl leading-relaxed">
                Most AI debate tools respond to one speech and forget. YapLab challenges
                your case, quotes your exact words, remembers patterns across motions, and
                builds a personalized roadmap you can contest at any step.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 transition-colors cursor-pointer min-h-[44px]"
                >
                  Sign in with Google to start
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('validation')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-900 transition-colors cursor-pointer min-h-[44px]"
                >
                  Inspect 20-item validation set
                </button>
              </div>
              <p className="text-xs text-slate-400">
                Assessments are AI rubric estimates checked against a small hand-labelled
                sample, never uncalibrated decimal scores.
              </p>
            </div>
          </div>

          {/* Interactive Live DebateData Shuffle Card */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-slate-400">
                Live DebateData.io Draw
              </span>
              <button
                type="button"
                disabled={shuffling}
                onClick={() => drawRandomDebateData(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5 text-indigo-300" />
                {shuffling ? 'Shuffling…' : 'Shuffle motion'}
              </button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={featuredMotion?.id || 'fallback'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-3 my-auto"
              >
                {featuredMotion ? (
                  <>
                    <p className="text-xs text-slate-400">
                      {featuredMotion.tournament}
                      {featuredMotion.year && ` · ${featuredMotion.year}`}
                      {featuredMotion.style && ` · ${featuredMotion.style}`}
                    </p>
                    <p className="text-lg font-semibold text-white leading-snug">
                      {featuredMotion.motion}
                    </p>
                    {featuredMotion.types.length > 0 && (
                      <p className="text-xs text-slate-400">
                        {featuredMotion.types.join(' · ')}
                      </p>
                    )}
                    {featuredMotion.infoslide && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setShowInfoslide((v) => !v)}
                          className="text-xs text-indigo-300 hover:underline cursor-pointer"
                        >
                          {showInfoslide ? 'Hide infoslide' : 'Read tournament infoslide'}
                        </button>
                        {showInfoslide && (
                          <p className="text-xs text-slate-300 mt-2 leading-relaxed bg-slate-950/70 border border-slate-800 rounded-lg p-3">
                            {featuredMotion.infoslide}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-base font-medium text-slate-200">
                    This House would make university lecture attendance compulsory
                  </p>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">Source: debatedata.io</span>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
              >
                Sign in to debate this motion
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.section>

        {/* Interactive 4-Step Loop Studio Explorer */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                How one YapLab loop works
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Click any step below to inspect what happens behind the scenes.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              1 model · 4 focused jobs · deterministic profile code
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {LOOP_PREVIEW_STEPS.map((step) => {
              const active = step.id === activeLoopStep;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveLoopStep(step.id)}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-mono text-indigo-600 font-semibold mb-1">
                    {step.num}
                  </p>
                  <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activePreview.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-slate-100 items-center"
            >
              <div className="lg:col-span-6 space-y-2">
                <h3 className="text-lg font-semibold text-slate-900">
                  {activePreview.num} {activePreview.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {activePreview.summary}
                </p>
              </div>
              <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <p className="bg-amber-100 text-slate-900 text-xs px-3 py-2 rounded font-medium">
                  {activePreview.quote}
                </p>
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  {activePreview.output}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    );
  }

  const profileMap = new Map(skillProfiles.map((sp) => [sp.skill, sp]));
  const activeRoadmapItem =
    roadmapItems.find((r) => r.status === 'in_progress') ||
    roadmapItems.find((r) => r.status === 'todo');

  const prioritySkill =
    skillProfiles.find((sp) => sp.status === 'confirmed') ||
    skillProfiles.find((sp) => sp.status === 'suspected') ||
    skillProfiles.find((sp) => sp.status === 'improving');

  const scrapedMotionCount = motionSources.reduce(
    (sum, src) => sum + src.motions.length,
    0
  );

  async function handleSeedClick() {
    setSeeding(true);
    try {
      await onLoadAliDemo();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Workspace Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
            <span className="capitalize">{profile.experienceLevel} debater</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{sessions.length} sessions</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{scrapedMotionCount} saved motions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome back, {profile.displayName}
          </h1>
          {profile.goal && (
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Current focus: {profile.goal}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {sessions.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors cursor-pointer min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {seeding ? 'Loading sample…' : "Load Ali's sample journey"}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[40px]"
          >
            <Settings className="w-3.5 h-3.5" />
            Profile settings
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Signed-in Hero Split: Recommended Next Step + Live DebateData Shuffle Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-semibold text-indigo-600 mb-1.5">
              Recommended next step
            </p>
            {activeRoadmapItem ? (
              <>
                <h2 className="text-xl font-semibold text-slate-900 mb-2">
                  {activeRoadmapItem.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {activeRoadmapItem.description}
                </p>
                {activeRoadmapItem.recommendedMotion && (
                  <p className="text-xs text-slate-500 mt-3">
                    Suggested motion: &ldquo;{activeRoadmapItem.recommendedMotion}&rdquo;
                  </p>
                )}
              </>
            ) : prioritySkill ? (
              <>
                <h2 className="text-xl font-semibold text-slate-900 mb-2">
                  Retest {SKILL_META[prioritySkill.skill].label} on an unseen motion
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Your profile flags{' '}
                  {SKILL_META[prioritySkill.skill].weaknessTitle.toLowerCase()} as{' '}
                  {prioritySkill.status}. Run a fresh retest session to check whether the
                  skill transferred across topics.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-xl font-semibold text-slate-900 mb-2">
                  Start your first diagnostic debate session
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pick a motion or draw one from DebateData (1981–2026), answer probing
                  questions on your wording, and review your strengths and quoted
                  weaknesses.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                onLaunchSession({
                  motionText: activeRoadmapItem?.recommendedMotion || undefined,
                  sessionType:
                    activeRoadmapItem?.actionType === 'retest' || prioritySkill
                      ? 'retest'
                      : 'training',
                  targetSkill: activeRoadmapItem?.focusSkill || prioritySkill?.skill,
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer min-h-[44px]"
            >
              {activeRoadmapItem?.actionType === 'retest' || prioritySkill
                ? 'Launch retest session'
                : 'Open Debate Lab'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px]"
            >
              View roadmap
            </button>
          </div>
        </section>

        {/* Live DebateData Quick Draw Card */}
        <section className="lg:col-span-5 bg-slate-950 text-white border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-indigo-300">
              <Globe className="w-3.5 h-3.5" />
              DebateData · 1981–2026
            </span>
            <button
              type="button"
              disabled={shuffling}
              onClick={() => drawRandomDebateData(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5 text-indigo-300" />
              {shuffling ? 'Drawing…' : 'Randomize'}
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={featuredMotion?.id || 'signed-in-fallback'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-2 my-auto"
            >
              {featuredMotion ? (
                <>
                  <p className="text-xs text-slate-400">
                    {featuredMotion.tournament}
                    {featuredMotion.year && ` · ${featuredMotion.year}`}
                  </p>
                  <p className="text-base font-semibold text-white leading-snug">
                    {featuredMotion.motion}
                  </p>
                </>
              ) : (
                <p className="text-sm text-slate-300">
                  Draw randomized tournament motions directly from DebateData.io.
                </p>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">Impromptu drill</span>
            <button
              type="button"
              disabled={!featuredMotion}
              onClick={() =>
                featuredMotion &&
                onLaunchSession({
                  motionText: featuredMotion.motion,
                  motionSource: `${featuredMotion.tournament}${featuredMotion.year ? ` (${featuredMotion.year})` : ''}`,
                  sessionType: 'training',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
            >
              Debate this motion
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Interactive 4-Column Skill Status Strip */}
      <section aria-label="Active reasoning skills">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Reasoning Skill Snapshot
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
          >
            Full profile &amp; before/after →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ALL_SKILLS.map((skill) => {
            const meta = SKILL_META[skill];
            const sp = profileMap.get(skill);
            return (
              <motion.button
                key={skill}
                type="button"
                whileHover={{ y: -2 }}
                transition={{ duration: 0.15 }}
                onClick={() =>
                  onLaunchSession({
                    sessionType: 'retest',
                    targetSkill: skill,
                  })
                }
                className="text-left bg-white border border-slate-200 hover:border-indigo-300 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
              >
                <div>
                  <span className="block text-sm font-semibold text-slate-900 mb-2">
                    {meta.label}
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {meta.shortDescription}
                  </p>
                </div>

                <div className="w-full pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <SkillStatusLabel status={sp?.status || 'not_assessed'} />
                  <span className="text-xs text-slate-500 tabular-nums">
                    {sp ? `${sp.observationCount} obs` : '0 obs'}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Recent Sessions & Personalized Roadmap Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Sessions</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {sessions.length} total
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="flex-1 flex flex-col items-start justify-center py-6 text-sm text-slate-600">
              <BookOpen className="w-5 h-5 text-slate-400 mb-2" />
              <p className="mb-4">
                No debate sessions recorded yet. Start your first round or load Ali&rsquo;s
                sample journey above.
              </p>
              <button
                type="button"
                onClick={() => onLaunchSession({ sessionType: 'training' })}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
              >
                Start first debate
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sessions.slice(0, 4).map((sess) => {
                const count = assessments.filter(
                  (a) => a.sessionId === sess.id && !a.isDisputed
                ).length;
                return (
                  <li key={sess.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {sess.motionText}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="capitalize">{sess.side}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="capitalize">{sess.sessionType}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">
                            {new Date(sess.createdAt).toLocaleDateString()}
                          </span>
                        </p>
                      </div>
                      <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 tabular-nums">
                        {sess.noClearWeakness
                          ? 'No weakness found'
                          : `${count} finding${count === 1 ? '' : 's'}`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Personalized Roadmap
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              Manage plan →
            </button>
          </div>

          {roadmapItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-start justify-center py-6 text-sm text-slate-600">
              <Compass className="w-5 h-5 text-slate-400 mb-2" />
              <p className="mb-4">
                After your first diagnosis (or from the Roadmap tab), YapLab builds a
                custom practice plan matched to your profile and recurring patterns.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Open Roadmap
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {roadmapItems.slice(0, 4).map((item) => (
                <li key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">
                          0{item.order}.
                        </span>
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {SKILL_META[item.focusSkill].label}
                        <span aria-hidden="true"> · </span>
                        <span className="capitalize">{item.status.replace('_', ' ')}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchSession({
                          motionText: item.recommendedMotion,
                          sessionType: item.actionType === 'retest' ? 'retest' : 'training',
                          targetSkill: item.focusSkill,
                        })
                      }
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Practice
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
