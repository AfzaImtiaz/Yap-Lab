import {
  SKILL_META,
  type Assessment,
  type DebateSession,
  type ExerciseRecord,
  type SkillKey,
  type SkillProfile,
  type SkillStatus,
} from '../types/thinklab.ts';

const ALL_SKILLS: SkillKey[] = [
  'reasoning',
  'causal_reasoning',
  'evidence',
  'rebuttal',
];

/**
 * Deterministic Skill Profile recomputation (computed in code, not by an LLM).
 * Rules per ThinkLab SAD §4:
 * - Excludes disputed assessments from suspected/confirmed counts.
 * - 0 valid observations -> not_assessed
 * - 1 valid observation -> suspected
 * - 2+ valid observations across 2+ distinct motions -> confirmed
 * - Completed exercise followed by >= 1 later diagnosed/completed session with NO finding for that skill -> improving
 * - Completed exercise (or initial finding) followed by 2+ consecutive later sessions with NO finding for that skill -> resolved
 */
export function recomputeSkillProfiles(
  userId: string,
  sessions: DebateSession[],
  assessments: Assessment[],
  exercises: ExerciseRecord[]
): Omit<SkillProfile, 'updatedAt'>[] {
  const orderedSessions = [...sessions]
    .filter((s) => s.status === 'diagnosed' || s.status === 'completed')
    .sort((a, b) => a.createdAt - b.createdAt);

  return ALL_SKILLS.map((skill) => {
    const meta = SKILL_META[skill];
    const skillAssessments = assessments.filter((a) => a.skill === skill);
    const validAssessments = skillAssessments.filter((a) => !a.isDisputed);
    const disputedCount = skillAssessments.filter((a) => a.isDisputed).length;

    const distinctMotionIds = new Set(validAssessments.map((a) => a.motionId));
    const observationCount = validAssessments.length;
    const distinctMotions = distinctMotionIds.size;

    let status: SkillStatus = 'not_assessed';

    if (observationCount === 0) {
      // Check if user had at least one diagnosed session without weakness on this skill
      status = 'not_assessed';
    } else if (observationCount === 1) {
      status = 'suspected';
    } else if (distinctMotions >= 2) {
      status = 'confirmed';
    } else {
      status = 'suspected';
    }

    // Check improvement / resolution across subsequent sessions
    if (observationCount > 0 && orderedSessions.length >= 2) {
      const latestFindingTime = Math.max(...validAssessments.map((a) => a.createdAt));
      const completedExercise = exercises.find(
        (ex) => ex.skill === skill && ex.outcome !== 'pending'
      );

      // Sessions strictly after the latest valid finding on this skill
      const laterCleanSessions = orderedSessions.filter((sess) => {
        if (sess.createdAt <= latestFindingTime) return false;
        const hasValidFindingInSession = validAssessments.some(
          (a) => a.sessionId === sess.id
        );
        return !hasValidFindingInSession;
      });

      if (laterCleanSessions.length >= 2) {
        status = 'resolved';
      } else if (
        laterCleanSessions.length >= 1 &&
        completedExercise &&
        completedExercise.updatedAt >= latestFindingTime
      ) {
        status = 'improving';
      } else if (laterCleanSessions.length >= 1) {
        status = 'improving';
      }
    }

    return {
      id: skill,
      userId,
      skill,
      weaknessLabel: meta.weaknessLabel,
      status,
      observationCount,
      distinctMotions,
      disputedCount,
    };
  });
}

export interface BeforeAfterComparison {
  skill: SkillKey;
  outcome: 'improved' | 'no_change' | 'worse' | 'not_enough_evidence';
  beforeSession: DebateSession | null;
  afterSession: DebateSession | null;
  beforeFinding: Assessment | null;
  afterFinding: Assessment | null;
  observationNote: string;
}

export function computeBeforeAfterComparison(
  skill: SkillKey,
  sessions: DebateSession[],
  assessments: Assessment[]
): BeforeAfterComparison {
  const diagnosed = [...sessions]
    .filter((s) => s.status === 'diagnosed' || s.status === 'completed')
    .sort((a, b) => a.createdAt - b.createdAt);

  if (diagnosed.length < 2) {
    return {
      skill,
      outcome: 'not_enough_evidence',
      beforeSession: diagnosed[0] ?? null,
      afterSession: null,
      beforeFinding:
        diagnosed[0]
          ? assessments.find(
              (a) => a.sessionId === diagnosed[0].id && a.skill === skill && !a.isDisputed
            ) ?? null
          : null,
      afterFinding: null,
      observationNote:
        'Complete at least two debate sessions on different motions to unlock a side-by-side transfer comparison.',
    };
  }

  // Prefer comparing the first session where this skill had a finding against the latest session
  const sessionWithFindingIdx = diagnosed.findIndex((s) =>
    assessments.some((a) => a.sessionId === s.id && a.skill === skill && !a.isDisputed)
  );

  const beforeIdx =
    sessionWithFindingIdx !== -1 && sessionWithFindingIdx < diagnosed.length - 1
      ? sessionWithFindingIdx
      : diagnosed.length - 2;

  const beforeSession = diagnosed[beforeIdx];
  const afterSession = diagnosed[diagnosed.length - 1];

  const beforeFinding =
    assessments.find(
      (a) => a.sessionId === beforeSession.id && a.skill === skill && !a.isDisputed
    ) ?? null;
  const afterFinding =
    assessments.find(
      (a) => a.sessionId === afterSession.id && a.skill === skill && !a.isDisputed
    ) ?? null;

  const severityRank = { low: 1, moderate: 2, high: 3 } as const;

  let outcome: BeforeAfterComparison['outcome'] = 'not_enough_evidence';
  let observationNote = '';

  if (beforeFinding && !afterFinding) {
    outcome = 'improved';
    observationNote = `Observed across ${diagnosed.length} sessions: the flagged weakness did not recur on "${afterSession.motionText}".`;
  } else if (beforeFinding && afterFinding) {
    const beforeRank = severityRank[beforeFinding.severity];
    const afterRank = severityRank[afterFinding.severity];
    if (afterRank < beforeRank) {
      outcome = 'improved';
      observationNote = `Severity reduced from ${beforeFinding.severity} to ${afterFinding.severity} on a new motion.`;
    } else if (afterRank > beforeRank) {
      outcome = 'worse';
      observationNote = `Severity increased from ${beforeFinding.severity} to ${afterFinding.severity} on the newer motion.`;
    } else {
      outcome = 'no_change';
      observationNote = `The same ${SKILL_META[skill].weaknessTitle.toLowerCase()} pattern appeared again on a different motion.`;
    }
  } else if (!beforeFinding && afterFinding) {
    outcome = 'worse';
    observationNote = `A new ${SKILL_META[skill].weaknessTitle.toLowerCase()} finding appeared in the later session.`;
  } else {
    outcome = 'not_enough_evidence';
    observationNote =
      'Neither session surfaced a clear weakness on this skill yet, so transfer cannot be measured from these two rounds.';
  }

  return {
    skill,
    outcome,
    beforeSession,
    afterSession,
    beforeFinding,
    afterFinding,
    observationNote,
  };
}
