import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, MinusCircle, TrendingDown, TrendingUp } from 'lucide-react';
import { computeBeforeAfterComparison } from '../lib/profileEngine.ts';
import {
  SKILL_META,
  type Assessment,
  type DebateSession,
  type ExerciseRecord,
  type SkillKey,
  type SkillProfile,
  type UserProfile,
} from '../types/thinklab.ts';
import {
  ConfidenceLabel,
  DisputedLabel,
  SeverityLabel,
  SkillStatusLabel,
} from './StatusLabel.tsx';

interface SkillProfileViewProps {
  isSignedIn: boolean;
  profile: UserProfile | null;
  sessions: DebateSession[];
  assessments: Assessment[];
  exercises: ExerciseRecord[];
  skillProfiles: SkillProfile[];
  onSignIn: () => Promise<void>;
  onLaunchRetest: (skill: SkillKey) => void;
}

const ALL_SKILLS: SkillKey[] = [
  'reasoning',
  'causal_reasoning',
  'evidence',
  'rebuttal',
];

export function SkillProfileView({
  isSignedIn,
  profile,
  sessions,
  assessments,
  exercises,
  skillProfiles,
  onSignIn,
  onLaunchRetest,
}: SkillProfileViewProps) {
  const [selectedSkill, setSelectedSkill] = useState<SkillKey>('reasoning');

  const comparison = useMemo(
    () => computeBeforeAfterComparison(selectedSkill, sessions, assessments),
    [selectedSkill, sessions, assessments]
  );

  const chartData = useMemo(() => {
    const ordered = [...sessions]
      .filter((s) => s.status === 'diagnosed' || s.status === 'completed')
      .sort((a, b) => a.createdAt - b.createdAt);

    return ordered.map((sess, idx) => {
      const sessFindings = assessments.filter(
        (a) => a.sessionId === sess.id && !a.isDisputed
      ).length;
      const sessStrengths = sess.strengths?.length || 0;
      return {
        label: `S${idx + 1}`,
        motion: sess.motionText.slice(0, 36) + (sess.motionText.length > 36 ? '…' : ''),
        weaknesses: sessFindings,
        strengths: sessStrengths,
      };
    });
  }, [sessions, assessments]);

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-3">
            Skill Profile &amp; Longitudinal Tracking
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
            Sign in to view your suspected vs. confirmed reasoning skills, side-by-side
            before/after comparisons, and full assessment history.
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

  const profileMap = new Map(skillProfiles.map((sp) => [sp.skill, sp]));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="pb-5 border-b border-slate-200">
        <p className="text-xs text-slate-500 mb-1">
          Derived deterministically from append-only assessments · Disputed findings excluded
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Skill Profile &amp; Before / After Comparison
        </h1>
      </div>

      {/* Before / After Side-by-Side Comparison */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Before / After Retest Comparison
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compares an earlier session against your latest session on a different motion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {ALL_SKILLS.map((sk) => (
              <button
                key={sk}
                type="button"
                onClick={() => setSelectedSkill(sk)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedSkill === sk
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {SKILL_META[sk].label}
              </button>
            ))}
          </div>
        </div>

        {/* Outcome Header */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {comparison.outcome === 'improved' && (
              <TrendingUp className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            )}
            {comparison.outcome === 'worse' && (
              <TrendingDown className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            )}
            {(comparison.outcome === 'no_change' ||
              comparison.outcome === 'not_enough_evidence') && (
              <MinusCircle className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Outcome:{' '}
                <span className="capitalize">
                  {comparison.outcome.replace(/_/g, ' ')}
                </span>
              </p>
              <p className="text-xs text-slate-600 mt-0.5">{comparison.observationNote}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onLaunchRetest(selectedSkill)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retest this skill
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* BEFORE COLUMN */}
          <div className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">
                BEFORE ·{' '}
                {comparison.beforeSession
                  ? comparison.beforeSession.motionText
                  : 'No session recorded'}
              </p>
              {comparison.beforeSession ? (
                <div className="space-y-3 mt-3">
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {comparison.beforeSession.arguments[0]?.explanation ||
                      comparison.beforeSession.arguments[0]?.claim}
                  </p>
                  {comparison.beforeFinding ? (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <blockquote className="bg-amber-100 text-slate-900 text-xs px-3 py-2 rounded">
                        &ldquo;{comparison.beforeFinding.evidenceQuote}&rdquo;
                      </blockquote>
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Finding: </span>
                        {SKILL_META[selectedSkill].weaknessTitle} —{' '}
                        {comparison.beforeFinding.explanation}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-700 font-medium pt-2 border-t border-slate-100">
                      No weakness flagged for this skill in this session.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500 mt-2">
                  Complete your first debate in the Debate Lab.
                </p>
              )}
            </div>
          </div>

          {/* AFTER COLUMN */}
          <div className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">
                AFTER ·{' '}
                {comparison.afterSession
                  ? comparison.afterSession.motionText
                  : 'Retest pending'}
              </p>
              {comparison.afterSession ? (
                <div className="space-y-3 mt-3">
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {comparison.afterSession.arguments[0]?.explanation ||
                      comparison.afterSession.arguments[0]?.claim}
                  </p>
                  {comparison.afterFinding ? (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <blockquote className="bg-amber-100 text-slate-900 text-xs px-3 py-2 rounded">
                        &ldquo;{comparison.afterFinding.evidenceQuote}&rdquo;
                      </blockquote>
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Finding: </span>
                        {SKILL_META[selectedSkill].weaknessTitle} —{' '}
                        {comparison.afterFinding.explanation}
                      </p>
                    </div>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold pt-2 border-t border-slate-100">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      No weakness found for this skill on the unseen motion.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500 mt-2">
                  Run a retest on a second motion to populate the comparison.
                </p>
              )}
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Note: Before/After outcomes are AI-assisted estimates across single rounds, not a
          controlled proof of general critical-thinking improvement.
        </p>
      </section>

      {/* Skill Table + Progress Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Skill Mastery Matrix
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Skill</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Observations</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Motions</th>
                  <th className="py-2.5 font-medium text-right">Disputed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {ALL_SKILLS.map((skill) => {
                  const sp = profileMap.get(skill);
                  return (
                    <tr key={skill} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-medium text-slate-900">
                        {SKILL_META[skill].label}
                      </td>
                      <td className="py-3.5 pr-4">
                        <SkillStatusLabel status={sp?.status || 'not_assessed'} />
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sp?.observationCount ?? 0}
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sp?.distinctMotions ?? 0}
                      </td>
                      <td className="py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sp?.disputedCount ?? 0}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Session Trend
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Strengths vs. flagged weaknesses across sessions
          </p>
          {chartData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-8">
              Complete at least one diagnosed session to view trends.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#475569' }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="strengths"
                    name="Strengths"
                    fill="#047857"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="weaknesses"
                    name="Weaknesses"
                    fill="#4F46E5"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Assessment & Exercise History */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Stored Assessment Log ({assessments.length})
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {exercises.length} exercises completed
          </span>
        </div>

        {assessments.length === 0 ? (
          <p className="text-sm text-slate-600 py-4">
            No weakness findings logged yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {assessments.map((a) => (
              <div key={a.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">
                    {SKILL_META[a.skill].weaknessTitle} ·{' '}
                    <span className="font-normal text-slate-600">{a.motionText}</span>
                  </p>
                  <div className="flex items-center gap-3">
                    {a.isDisputed ? (
                      <DisputedLabel />
                    ) : (
                      <>
                        <SeverityLabel severity={a.severity} />
                        <ConfidenceLabel confidence={a.confidence} />
                      </>
                    )}
                  </div>
                </div>
                <blockquote className="bg-amber-100/80 text-slate-900 text-xs px-3 py-2 rounded">
                  &ldquo;{a.evidenceQuote}&rdquo;
                </blockquote>
                <p className="text-xs text-slate-700 leading-relaxed">{a.explanation}</p>
                {a.isDisputed && (
                  <p className="text-xs text-amber-800">
                    Dispute note: {a.disputeReason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
