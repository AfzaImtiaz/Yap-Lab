import { z } from 'zod';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'competitive';
export type DebateSide = 'proposition' | 'opposition';
export type SessionType = 'training' | 'retest';
export type SessionStatus = 'draft' | 'challenged' | 'diagnosed' | 'completed';

export type SkillKey = 'reasoning' | 'causal_reasoning' | 'evidence' | 'rebuttal';
export type WeaknessLabel =
  | 'missing_warrant'
  | 'correlation_as_causation'
  | 'unsupported_claim'
  | 'rebuttal_misdirected';

export type SeverityLevel = 'low' | 'moderate' | 'high';
export type ConfidenceLevel = 'low' | 'medium' | 'high';
export type GapType = 'knowledge' | 'reasoning' | 'communication' | 'strategic';
export type ExerciseType =
  | 'warrant_identification'
  | 'claim_to_impact'
  | 'correlation_vs_causation';

export type SkillStatus =
  | 'not_assessed'
  | 'suspected'
  | 'confirmed'
  | 'improving'
  | 'resolved';

export type RoadmapActionType =
  | 'exercise'
  | 'debate_drill'
  | 'retest'
  | 'scrape_practice';

export type RoadmapStatus = 'todo' | 'in_progress' | 'completed';

export interface DebateArgument {
  id: string;
  claim: string;
  explanation: string;
  evidence: string;
}

export interface ChallengeItem {
  argumentId: string;
  quotedPhrase: string;
  initialFeedback?: string;
  question: string;
  answer: string;
  skipped: boolean;
}

export interface StrengthFinding {
  skill: SkillKey;
  title: string;
  evidenceQuote: string;
  explanation: string;
}

export interface WeaknessFinding {
  skill: SkillKey;
  weaknessLabel: WeaknessLabel;
  evidenceQuote: string;
  explanation: string;
  severity: SeverityLevel;
  confidence: ConfidenceLevel;
  gapType: GapType;
  recommendedExercise: ExerciseType;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  experienceLevel: ExperienceLevel;
  goal: string;
  createdAt: number;
  updatedAt: number;
}

export interface DebateSession {
  id: string;
  userId: string;
  motionId: string;
  motionText: string;
  motionSource: string;
  side: DebateSide;
  sessionType: SessionType;
  targetSkill: string;
  status: SessionStatus;
  arguments: DebateArgument[];
  challenges: ChallengeItem[];
  strengths: StrengthFinding[];
  noClearWeakness: boolean;
  overallSummary: string;
  promptVersion: string;
  createdAt: number;
  updatedAt: number;
}

export interface Assessment {
  id: string;
  userId: string;
  sessionId: string;
  motionId: string;
  motionText: string;
  skill: SkillKey;
  weaknessLabel: WeaknessLabel;
  evidenceQuote: string;
  explanation: string;
  severity: SeverityLevel;
  confidence: ConfidenceLevel;
  gapType: GapType;
  recommendedExercise: ExerciseType;
  promptVersion: string;
  model: string;
  isDisputed: boolean;
  disputeReason: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExerciseRecord {
  id: string;
  userId: string;
  sessionId: string;
  assessmentId: string;
  skill: SkillKey;
  exerciseType: ExerciseType;
  topic: string;
  promptText: string;
  sampleClaim: string;
  userAnswer: string;
  feedbackText: string;
  outcome: 'pending' | 'passed' | 'needs_work';
  createdAt: number;
  updatedAt: number;
}

export interface SkillProfile {
  id: string;
  userId: string;
  skill: SkillKey;
  weaknessLabel: WeaknessLabel;
  status: SkillStatus;
  observationCount: number;
  distinctMotions: number;
  disputedCount: number;
  updatedAt: number;
}

export interface RoadmapItem {
  id: string;
  userId: string;
  order: number;
  title: string;
  description: string;
  focusSkill: SkillKey;
  actionType: RoadmapActionType;
  recommendedMotion: string;
  status: RoadmapStatus;
  coachTip?: string;
  resourceIds?: string[];
  completedResourceIds?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface MotionSource {
  id: string;
  userId: string;
  url: string;
  siteTitle: string;
  motions: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CuratedMotion {
  id: string;
  text: string;
  role: 'training' | 'retest';
  category: string;
  source: string;
}

export interface GoldSetItem {
  id: string;
  motion: string;
  responseExcerpt: string;
  humanLabel: WeaknessLabel | 'no_clear_weakness';
  baselineAiLabel: WeaknessLabel | 'no_clear_weakness';
  labellerNote: string;
}

// --- Shared Zod Validation Schemas ---
export const SkillKeySchema = z.enum([
  'reasoning',
  'causal_reasoning',
  'evidence',
  'rebuttal',
]);

export const WeaknessLabelSchema = z.enum([
  'missing_warrant',
  'correlation_as_causation',
  'unsupported_claim',
  'rebuttal_misdirected',
]);

export const SeveritySchema = z.enum(['low', 'moderate', 'high']);
export const ConfidenceSchema = z.enum(['low', 'medium', 'high']);
export const GapTypeSchema = z.enum([
  'knowledge',
  'reasoning',
  'communication',
  'strategic',
]);
export const ExerciseTypeSchema = z.enum([
  'warrant_identification',
  'claim_to_impact',
  'correlation_vs_causation',
]);

export const DebateArgumentInputSchema = z.object({
  id: z.string().min(1).max(64),
  claim: z.string().trim().min(5).max(300),
  explanation: z.string().trim().min(10).max(4000),
  evidence: z.string().trim().max(800).default(''),
});

export const ChallengeRequestSchema = z.object({
  motionText: z.string().trim().min(5).max(500),
  side: z.enum(['proposition', 'opposition']),
  isSpokenSpeech: z.boolean().optional(),
  speechDurationSec: z.number().int().min(0).max(600).optional(),
  arguments: z.array(DebateArgumentInputSchema).min(1).max(3),
});

export const ChallengeResponseSchema = z.object({
  challenges: z
    .array(
      z.object({
        argumentId: z.string().min(1).max(64),
        quotedPhrase: z.string().min(3).max(300),
        initialFeedback: z.string().min(5).max(500),
        question: z.string().min(10).max(500),
      })
    )
    .min(1)
    .max(3),
});

export const TranscribeRequestSchema = z.object({
  audioBase64: z.string().min(100).max(16_000_000),
  mimeType: z.string().regex(/^audio\/[a-zA-Z0-9.+-]+$/),
  motionText: z.string().max(500).optional(),
});

export const DiagnoseRequestSchema = z.object({
  motionText: z.string().trim().min(5).max(500),
  side: z.enum(['proposition', 'opposition']),
  arguments: z.array(DebateArgumentInputSchema).min(1).max(3),
  challenges: z
    .array(
      z.object({
        argumentId: z.string().min(1).max(64),
        quotedPhrase: z.string().max(300),
        question: z.string().min(5).max(500),
        answer: z.string().max(1200),
        skipped: z.boolean(),
      })
    )
    .max(3),
});

export const DiagnoseModelOutputSchema = z.object({
  strengths: z
    .array(
      z.object({
        skill: SkillKeySchema,
        title: z.string().min(3).max(120),
        evidenceQuote: z.string().min(3).max(500),
        explanation: z.string().min(5).max(500),
      })
    )
    .max(3),
  findings: z
    .array(
      z.object({
        skill: SkillKeySchema,
        weaknessLabel: WeaknessLabelSchema,
        evidenceQuote: z.string().min(3).max(600),
        explanation: z.string().min(5).max(700),
        actionableFix: z.string().min(5).max(500).optional(),
        severity: SeveritySchema,
        confidence: ConfidenceSchema,
        gapType: GapTypeSchema,
        recommendedExercise: ExerciseTypeSchema,
      })
    )
    .max(2),
  noClearWeakness: z.boolean(),
  overallSummary: z.string().min(10).max(900),
});

export const ExerciseGenerateRequestSchema = z.object({
  skill: SkillKeySchema,
  weaknessLabel: WeaknessLabelSchema,
  exerciseType: ExerciseTypeSchema,
  avoidMotion: z.string().max(500),
  experienceLevel: z.enum(['beginner', 'intermediate', 'competitive']).default('beginner'),
});

export const ExerciseGenerateOutputSchema = z.object({
  topic: z.string().min(5).max(250),
  sampleClaim: z.string().min(10).max(800),
  promptText: z.string().min(15).max(1500),
});

export const ExerciseCheckRequestSchema = z.object({
  exerciseType: ExerciseTypeSchema,
  topic: z.string().min(5).max(300),
  sampleClaim: z.string().max(1000),
  promptText: z.string().min(10).max(2000),
  userAnswer: z.string().trim().min(10).max(1500),
});

export const ExerciseCheckOutputSchema = z.object({
  outcome: z.enum(['passed', 'needs_work']),
  feedbackText: z.string().min(10).max(1200),
});

export const RoadmapGenerateRequestSchema = z.object({
  displayName: z.string().max(120),
  experienceLevel: z.enum(['beginner', 'intermediate', 'competitive']),
  goal: z.string().max(300),
  focusSkillOverride: SkillKeySchema.optional(),
  skillSummary: z.array(
    z.object({
      skill: SkillKeySchema,
      status: z.enum(['not_assessed', 'suspected', 'confirmed', 'improving', 'resolved']),
      observationCount: z.number().int().min(0),
    })
  ),
  recentFindings: z
    .array(
      z.object({
        weaknessLabel: WeaknessLabelSchema,
        motionText: z.string().max(300),
        explanation: z.string().max(400),
      })
    )
    .max(8),
  availableMotions: z.array(z.string().max(300)).max(20),
});

export const RoadmapGenerateOutputSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string().min(3).max(180),
        description: z.string().min(10).max(700),
        focusSkill: SkillKeySchema,
        actionType: z.enum(['exercise', 'debate_drill', 'retest', 'scrape_practice']),
        recommendedMotion: z.string().min(5).max(350),
        coachTip: z.string().min(5).max(280).optional(),
        resourceIds: z.array(z.string().max(80)).max(6).optional(),
      })
    )
    .min(3)
    .max(6),
});

export interface DebateDataMotion {
  id: string;
  motion: string;
  infoslide: string;
  tournament: string;
  round: string;
  style: string;
  level: string;
  year: string;
  types: string[];
}

export type MotionResourceCategory =
  | 'journal'
  | 'article'
  | 'video'
  | 'podcast'
  | 'tool';

export interface MotionResourceItem {
  id: string;
  category: MotionResourceCategory;
  title: string;
  sourceName: string;
  summary: string;
  url: string;
  relevanceNote: string;
  isGroundedUrl: boolean;
}

export const MotionResourcesRequestSchema = z.object({
  motionText: z.string().trim().min(5).max(500),
  side: z.enum(['proposition', 'opposition']).optional(),
  focusSkill: SkillKeySchema.optional(),
});

export const MotionResourcesModelOutputSchema = z.object({
  topicBrief: z.string().min(10).max(500),
  resources: z
    .array(
      z.object({
        category: z.enum(['journal', 'article', 'video', 'podcast', 'tool']),
        title: z.string().min(3).max(180),
        sourceName: z.string().min(2).max(100),
        summary: z.string().min(10).max(400),
        url: z.string().min(8).max(500),
        relevanceNote: z.string().min(3).max(160),
      })
    )
    .min(3)
    .max(10),
});

export const DebateDataRequestSchema = z.object({
  dateFrom: z.number().int().min(1981).max(2026).default(1981),
  dateTo: z.number().int().min(1981).max(2026).default(2026),
  searchText: z.string().trim().max(120).default(''),
  pageNumber: z.number().int().min(0).max(500).default(0),
  randomActivated: z.boolean().default(true),
});

export const ScrapeMotionsRequestSchema = z.object({
  url: z.string().trim().url().max(500),
});

export const ScrapeMotionsOutputSchema = z.object({
  siteTitle: z.string().min(1).max(180),
  motions: z.array(z.string().min(10).max(350)).min(1).max(18),
});

export const SKILL_META: Record<
  SkillKey,
  {
    label: string;
    weaknessLabel: WeaknessLabel;
    weaknessTitle: string;
    shortDescription: string;
  }
> = {
  reasoning: {
    label: 'Reasoning (Warrant)',
    weaknessLabel: 'missing_warrant',
    weaknessTitle: 'Missing Warrant',
    shortDescription: 'Explains the causal mechanism linking a claim to its impact.',
  },
  causal_reasoning: {
    label: 'Causal Reasoning',
    weaknessLabel: 'correlation_as_causation',
    weaknessTitle: 'Correlation as Causation',
    shortDescription: 'Distinguishes coincidental trends from direct causal mechanisms.',
  },
  evidence: {
    label: 'Evidence & Support',
    weaknessLabel: 'unsupported_claim',
    weaknessTitle: 'Unsupported Claim',
    shortDescription: 'Grounds assertions in relevant examples, mechanisms, or data.',
  },
  rebuttal: {
    label: 'Rebuttal Precision',
    weaknessLabel: 'rebuttal_misdirected',
    weaknessTitle: 'Misdirected Rebuttal',
    shortDescription: 'Addresses the underlying logic of a challenge rather than surface phrasing.',
  },
};

export const EXERCISE_LABELS: Record<ExerciseType, string> = {
  warrant_identification: 'Identify the Missing Warrant',
  claim_to_impact: 'Connect Claim to Impact',
  correlation_vs_causation: 'Separate Correlation from Causation',
};
