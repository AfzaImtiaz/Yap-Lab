import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { recomputeSkillProfiles } from './profileEngine.ts';
import type {
  Assessment,
  ChallengeItem,
  DebateArgument,
  DebateSide,
  DebateSession,
  ExerciseRecord,
  ExperienceLevel,
  MotionSource,
  RoadmapItem,
  RoadmapStatus,
  SessionType,
  SkillKey,
  SkillProfile,
  StrengthFinding,
  UserProfile,
} from '../types/thinklab.ts';

export function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clamp(val: string, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  if (ts && typeof ts === 'object' && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        uid: String(d.uid),
        displayName: String(d.displayName),
        email: String(d.email),
        experienceLevel: (d.experienceLevel as ExperienceLevel) || 'beginner',
        goal: String(d.goal || ''),
        createdAt: toMillis(d.createdAt),
        updatedAt: toMillis(d.updatedAt),
      };
    }

    const displayName = clamp(
      user.displayName || user.email?.split('@')[0] || 'Debater',
      120
    );
    const email = clamp(user.email || 'user@yaplab.app', 200);

    await setDoc(ref, {
      uid: user.uid,
      displayName,
      email,
      experienceLevel: 'beginner',
      goal: 'Build complete causal warrants and address opponent challenges directly.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName,
      email,
      experienceLevel: 'beginner',
      goal: 'Build complete causal warrants and address opponent challenges directly.',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    experienceLevel: ExperienceLevel;
    goal: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clamp(updates.displayName, 120) || 'Debater',
      experienceLevel: updates.experienceLevel,
      goal: clamp(updates.goal, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserWorkspace(
  uid: string,
  callbacks: {
    onSessions: (items: DebateSession[]) => void;
    onAssessments: (items: Assessment[]) => void;
    onExercises: (items: ExerciseRecord[]) => void;
    onSkillProfiles: (items: SkillProfile[]) => void;
    onRoadmap: (items: RoadmapItem[]) => void;
    onMotionSources: (items: MotionSource[]) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const sessPath = `users/${uid}/sessions`;
  unsubs.push(
    onSnapshot(
      query(collection(db, sessPath), where('userId', '==', uid)),
      (snap) => {
        const items: DebateSession[] = snap.docs
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              userId: String(v.userId),
              motionId: String(v.motionId),
              motionText: String(v.motionText),
              motionSource: String(v.motionSource || 'YapLab Core'),
              side: v.side as DebateSide,
              sessionType: v.sessionType as SessionType,
              targetSkill: String(v.targetSkill || ''),
              status: v.status,
              arguments: Array.isArray(v.arguments) ? v.arguments : [],
              challenges: Array.isArray(v.challenges) ? v.challenges : [],
              strengths: Array.isArray(v.strengths) ? v.strengths : [],
              noClearWeakness: Boolean(v.noClearWeakness),
              overallSummary: String(v.overallSummary || ''),
              promptVersion: String(v.promptVersion || 'v1'),
              createdAt: toMillis(v.createdAt),
              updatedAt: toMillis(v.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
        callbacks.onSessions(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, sessPath)
    )
  );

  const assessPath = `users/${uid}/assessments`;
  unsubs.push(
    onSnapshot(
      query(collection(db, assessPath), where('userId', '==', uid)),
      (snap) => {
        const items: Assessment[] = snap.docs
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              userId: String(v.userId),
              sessionId: String(v.sessionId),
              motionId: String(v.motionId),
              motionText: String(v.motionText),
              skill: v.skill,
              weaknessLabel: v.weaknessLabel,
              evidenceQuote: String(v.evidenceQuote),
              explanation: String(v.explanation),
              severity: v.severity,
              confidence: v.confidence,
              gapType: v.gapType,
              recommendedExercise: v.recommendedExercise,
              promptVersion: String(v.promptVersion),
              model: String(v.model),
              isDisputed: Boolean(v.isDisputed),
              disputeReason: String(v.disputeReason || ''),
              createdAt: toMillis(v.createdAt),
              updatedAt: toMillis(v.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
        callbacks.onAssessments(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, assessPath)
    )
  );

  const exPath = `users/${uid}/exercises`;
  unsubs.push(
    onSnapshot(
      query(collection(db, exPath), where('userId', '==', uid)),
      (snap) => {
        const items: ExerciseRecord[] = snap.docs
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              userId: String(v.userId),
              sessionId: String(v.sessionId),
              assessmentId: String(v.assessmentId),
              skill: v.skill,
              exerciseType: v.exerciseType,
              topic: String(v.topic),
              promptText: String(v.promptText),
              sampleClaim: String(v.sampleClaim || ''),
              userAnswer: String(v.userAnswer || ''),
              feedbackText: String(v.feedbackText || ''),
              outcome: v.outcome,
              createdAt: toMillis(v.createdAt),
              updatedAt: toMillis(v.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
        callbacks.onExercises(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, exPath)
    )
  );

  const spPath = `users/${uid}/skillProfiles`;
  unsubs.push(
    onSnapshot(
      query(collection(db, spPath), where('userId', '==', uid)),
      (snap) => {
        const items: SkillProfile[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            userId: String(v.userId),
            skill: v.skill,
            weaknessLabel: v.weaknessLabel,
            status: v.status,
            observationCount: Number(v.observationCount || 0),
            distinctMotions: Number(v.distinctMotions || 0),
            disputedCount: Number(v.disputedCount || 0),
            updatedAt: toMillis(v.updatedAt),
          };
        });
        callbacks.onSkillProfiles(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, spPath)
    )
  );

  const rmPath = `users/${uid}/roadmapItems`;
  unsubs.push(
    onSnapshot(
      query(collection(db, rmPath), where('userId', '==', uid)),
      (snap) => {
        const items: RoadmapItem[] = snap.docs
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              userId: String(v.userId),
              order: Number(v.order || 0),
              title: String(v.title),
              description: String(v.description),
              focusSkill: v.focusSkill,
              actionType: v.actionType,
              recommendedMotion: String(v.recommendedMotion || ''),
              status: v.status,
              coachTip: typeof v.coachTip === 'string' ? v.coachTip : '',
              resourceIds: Array.isArray(v.resourceIds) ? v.resourceIds.map(String) : [],
              completedResourceIds: Array.isArray(v.completedResourceIds)
                ? v.completedResourceIds.map(String)
                : [],
              createdAt: toMillis(v.createdAt),
              updatedAt: toMillis(v.updatedAt),
            };
          })
          .sort((a, b) => a.order - b.order);
        callbacks.onRoadmap(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, rmPath)
    )
  );

  const msPath = `users/${uid}/motionSources`;
  unsubs.push(
    onSnapshot(
      query(collection(db, msPath), where('userId', '==', uid)),
      (snap) => {
        const items: MotionSource[] = snap.docs
          .map((d) => {
            const v = d.data();
            return {
              id: d.id,
              userId: String(v.userId),
              url: String(v.url),
              siteTitle: String(v.siteTitle),
              motions: Array.isArray(v.motions) ? v.motions.map(String) : [],
              createdAt: toMillis(v.createdAt),
              updatedAt: toMillis(v.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
        callbacks.onMotionSources(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, msPath)
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function createDraftSession(params: {
  userId: string;
  motionId: string;
  motionText: string;
  motionSource: string;
  side: DebateSide;
  sessionType: SessionType;
  targetSkill: string;
  argumentsList: DebateArgument[];
}): Promise<string> {
  const sessionId = makeSafeId('sess');
  const path = `users/${params.userId}/sessions/${sessionId}`;
  try {
    await setDoc(doc(db, 'users', params.userId, 'sessions', sessionId), {
      id: sessionId,
      userId: params.userId,
      motionId: clamp(params.motionId, 128) || 'custom-motion',
      motionText: clamp(params.motionText, 500),
      motionSource: clamp(params.motionSource, 500) || 'Custom Motion',
      side: params.side,
      sessionType: params.sessionType,
      targetSkill: clamp(params.targetSkill, 64),
      status: 'draft',
      arguments: params.argumentsList.slice(0, 3).map((a) => ({
        id: clamp(a.id, 64),
        claim: clamp(a.claim, 300),
        explanation: clamp(a.explanation, 4000),
        evidence: clamp(a.evidence, 800),
      })),
      challenges: [],
      strengths: [],
      noClearWeakness: false,
      overallSummary: '',
      promptVersion: 'v1',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sessionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveSessionChallenges(
  userId: string,
  sessionId: string,
  challenges: ChallengeItem[]
): Promise<void> {
  const path = `users/${userId}/sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'sessions', sessionId), {
      challenges: challenges.slice(0, 3),
      status: 'challenged',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveDiagnosisResults(params: {
  userId: string;
  sessionId: string;
  motionId: string;
  motionText: string;
  challenges: ChallengeItem[];
  strengths: StrengthFinding[];
  findings: Omit<
    Assessment,
    'id' | 'userId' | 'sessionId' | 'motionId' | 'motionText' | 'isDisputed' | 'disputeReason' | 'createdAt' | 'updatedAt'
  >[];
  noClearWeakness: boolean;
  overallSummary: string;
  promptVersion: string;
  existingSessions: DebateSession[];
  existingAssessments: Assessment[];
  existingExercises: ExerciseRecord[];
}): Promise<Assessment[]> {
  const batch = writeBatch(db);
  const sessRef = doc(db, 'users', params.userId, 'sessions', params.sessionId);

  batch.update(sessRef, {
    challenges: params.challenges.slice(0, 3),
    strengths: params.strengths.slice(0, 3),
    noClearWeakness: params.noClearWeakness,
    overallSummary: clamp(params.overallSummary, 1200),
    promptVersion: clamp(params.promptVersion, 32),
    status: 'diagnosed',
    updatedAt: serverTimestamp(),
  });

  const newAssessments: Assessment[] = [];
  const now = Date.now();

  for (const f of params.findings.slice(0, 2)) {
    const assessmentId = makeSafeId('asmt');
    const aRef = doc(db, 'users', params.userId, 'assessments', assessmentId);
    const record: Assessment = {
      id: assessmentId,
      userId: params.userId,
      sessionId: params.sessionId,
      motionId: clamp(params.motionId, 128),
      motionText: clamp(params.motionText, 500),
      skill: f.skill,
      weaknessLabel: f.weaknessLabel,
      evidenceQuote: clamp(f.evidenceQuote, 1200),
      explanation: clamp(f.explanation, 1000),
      severity: f.severity,
      confidence: f.confidence,
      gapType: f.gapType,
      recommendedExercise: f.recommendedExercise,
      promptVersion: clamp(f.promptVersion, 32),
      model: clamp(f.model, 64),
      isDisputed: false,
      disputeReason: '',
      createdAt: now,
      updatedAt: now,
    };
    newAssessments.push(record);
    batch.set(aRef, {
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Deterministic Skill Profile recomputation
  const updatedSessions = params.existingSessions.map((s) =>
    s.id === params.sessionId ? { ...s, status: 'diagnosed' as const } : s
  );
  const allAssessments = [...params.existingAssessments, ...newAssessments];
  const computedProfiles = recomputeSkillProfiles(
    params.userId,
    updatedSessions,
    allAssessments,
    params.existingExercises
  );

  for (const sp of computedProfiles) {
    const spRef = doc(db, 'users', params.userId, 'skillProfiles', sp.id);
    batch.set(spRef, {
      ...sp,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return newAssessments;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${params.userId}/sessions/${params.sessionId}`
    );
  }
}

export async function markSessionCompleted(
  userId: string,
  sessionId: string
): Promise<void> {
  const path = `users/${userId}/sessions/${sessionId}`;
  try {
    const ref = doc(db, 'users', userId, 'sessions', sessionId);
    const snap = await getDoc(ref);
    if (!snap.exists() || snap.data().status !== 'diagnosed') {
      return;
    }
    await updateDoc(ref, {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function contestAssessment(params: {
  userId: string;
  assessmentId: string;
  reason: string;
  sessions: DebateSession[];
  assessments: Assessment[];
  exercises: ExerciseRecord[];
}): Promise<void> {
  const path = `users/${params.userId}/assessments/${params.assessmentId}`;
  const cleanReason = clamp(params.reason, 500);
  if (cleanReason.length < 3) {
    throw new Error('Please provide at least 3 characters explaining why you disagree.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', params.userId, 'assessments', params.assessmentId), {
    isDisputed: true,
    disputeReason: cleanReason,
    updatedAt: serverTimestamp(),
  });

  const nextAssessments = params.assessments.map((a) =>
    a.id === params.assessmentId
      ? { ...a, isDisputed: true, disputeReason: cleanReason }
      : a
  );
  const recomputed = recomputeSkillProfiles(
    params.userId,
    params.sessions,
    nextAssessments,
    params.exercises
  );
  for (const sp of recomputed) {
    batch.set(doc(db, 'users', params.userId, 'skillProfiles', sp.id), {
      ...sp,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createExerciseRecord(params: {
  userId: string;
  sessionId: string;
  assessmentId: string;
  skill: SkillKey;
  exerciseType: ExerciseRecord['exerciseType'];
  topic: string;
  promptText: string;
  sampleClaim: string;
}): Promise<ExerciseRecord> {
  const exerciseId = makeSafeId('ex');
  const path = `users/${params.userId}/exercises/${exerciseId}`;
  const now = Date.now();
  const docData: ExerciseRecord = {
    id: exerciseId,
    userId: params.userId,
    sessionId: params.sessionId,
    assessmentId: params.assessmentId,
    skill: params.skill,
    exerciseType: params.exerciseType,
    topic: clamp(params.topic, 300),
    promptText: clamp(params.promptText, 2000),
    sampleClaim: clamp(params.sampleClaim, 1000),
    userAnswer: '',
    feedbackText: '',
    outcome: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'users', params.userId, 'exercises', exerciseId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function completeExerciseRecord(params: {
  userId: string;
  exerciseId: string;
  sessionId: string;
  userAnswer: string;
  feedbackText: string;
  outcome: 'passed' | 'needs_work';
}): Promise<void> {
  const path = `users/${params.userId}/exercises/${params.exerciseId}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'users', params.userId, 'exercises', params.exerciseId), {
    userAnswer: clamp(params.userAnswer, 1500),
    feedbackText: clamp(params.feedbackText, 1500),
    outcome: params.outcome,
    updatedAt: serverTimestamp(),
  });

  try {
    const sessRef = doc(db, 'users', params.userId, 'sessions', params.sessionId);
    const sessSnap = await getDoc(sessRef);
    if (sessSnap.exists() && sessSnap.data().status === 'diagnosed') {
      batch.update(sessRef, {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replaceRoadmapItems(
  userId: string,
  existingItems: RoadmapItem[],
  newItems: Array<{
    title: string;
    description: string;
    focusSkill: SkillKey;
    actionType: RoadmapItem['actionType'];
    recommendedMotion: string;
    coachTip?: string;
    resourceIds?: string[];
  }>
): Promise<void> {
  const batch = writeBatch(db);

  for (const old of existingItems) {
    batch.delete(doc(db, 'users', userId, 'roadmapItems', old.id));
  }

  newItems.slice(0, 12).forEach((item, index) => {
    const id = makeSafeId('road');
    const safeTitle = clamp(item.title, 200);
    const safeDesc = clamp(item.description, 800);
    batch.set(doc(db, 'users', userId, 'roadmapItems', id), {
      id,
      userId,
      order: index + 1,
      title: safeTitle.length >= 3 ? safeTitle : 'Practice Reasoning Milestone',
      description:
        safeDesc.length >= 5
          ? safeDesc
          : 'Complete this practice step and verify skill transfer.',
      focusSkill: item.focusSkill,
      actionType: item.actionType,
      recommendedMotion: clamp(item.recommendedMotion, 400),
      status: index === 0 ? 'in_progress' : 'todo',
      coachTip: clamp(item.coachTip || '', 300),
      resourceIds: Array.isArray(item.resourceIds)
        ? item.resourceIds.slice(0, 12).map((r) => clamp(r, 80)).filter(Boolean)
        : [],
      completedResourceIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}/roadmapItems`);
  }
}

export async function updateRoadmapItemStatus(
  userId: string,
  itemId: string,
  status: RoadmapStatus
): Promise<void> {
  const path = `users/${userId}/roadmapItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'roadmapItems', itemId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleRoadmapResource(
  userId: string,
  itemId: string,
  resourceId: string,
  currentCompleted: string[]
): Promise<void> {
  const path = `users/${userId}/roadmapItems/${itemId}`;
  const exists = currentCompleted.includes(resourceId);
  const next = exists
    ? currentCompleted.filter((id) => id !== resourceId)
    : [...currentCompleted, resourceId].slice(0, 20);
  try {
    await updateDoc(doc(db, 'users', userId, 'roadmapItems', itemId), {
      completedResourceIds: next,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMotionSource(params: {
  userId: string;
  url: string;
  siteTitle: string;
  motions: string[];
}): Promise<string> {
  const sourceId = makeSafeId('src');
  const path = `users/${params.userId}/motionSources/${sourceId}`;
  try {
    await setDoc(doc(db, 'users', params.userId, 'motionSources', sourceId), {
      id: sourceId,
      userId: params.userId,
      url: clamp(params.url, 500),
      siteTitle: clamp(params.siteTitle, 200),
      motions: params.motions.slice(0, 25).map((m) => clamp(m, 350)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sourceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMotionSource(
  userId: string,
  sourceId: string
): Promise<void> {
  const path = `users/${userId}/motionSources/${sourceId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'motionSources', sourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedAliDemoJourney(user: User): Promise<void> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const existingUser = await getDoc(userRef);
  const batch = writeBatch(db);

  if (!existingUser.exists()) {
    batch.set(userRef, {
      uid,
      displayName: clamp(user.displayName || 'Ali', 120),
      email: clamp(user.email || 'ali@yaplab.app', 200),
      experienceLevel: 'beginner',
      goal: 'Connect claims to impacts with explicit causal warrants across unfamiliar motions.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(userRef, {
      experienceLevel: 'beginner',
      goal: 'Connect claims to impacts with explicit causal warrants across unfamiliar motions.',
      updatedAt: serverTimestamp(),
    });
  }

  const sess1Id = makeSafeId('sess_demo1');
  const sess2Id = makeSafeId('sess_demo2');
  const asmt1Id = makeSafeId('asmt_demo1');
  const ex1Id = makeSafeId('ex_demo1');

  batch.set(doc(db, 'users', uid, 'sessions', sess1Id), {
    id: sess1Id,
    userId: uid,
    motionId: 'motion-attendance',
    motionText: 'This House would make university lecture attendance compulsory',
    motionSource: 'YapLab Core',
    side: 'opposition',
    sessionType: 'training',
    targetSkill: '',
    status: 'completed',
    arguments: [
      {
        id: 'arg-1',
        claim: 'Compulsory attendance makes university students dependent on lecturers.',
        explanation:
          'When attendance is mandatory, students just sit in class because they have to, which makes them lazy and hurts their independent study habits.',
        evidence: 'First-year students often prefer recorded lectures.',
      },
    ],
    challenges: [
      {
        argumentId: 'arg-1',
        quotedPhrase: 'makes them lazy and hurts their independent study habits',
        question:
          'How does sitting in a scheduled lecture prevent a student from studying independently outside class hours?',
        answer:
          'Because they spend all their energy showing up at 9am and assume attending counts as learning.',
        skipped: false,
      },
    ],
    strengths: [
      {
        skill: 'evidence',
        title: 'Grounded student preference context',
        evidenceQuote: 'First-year students often prefer recorded lectures.',
        explanation:
          'You identified a concrete behavioral preference that sets up why flexibility can support self-paced study.',
      },
    ],
    noClearWeakness: false,
    overallSummary:
      'Your opening stance identifies a plausible tension between compliance and autonomy, though the causal step from attendance to lower independence needs an explicit mechanism.',
    promptVersion: 'v1.0',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'assessments', asmt1Id), {
    id: asmt1Id,
    userId: uid,
    sessionId: sess1Id,
    motionId: 'motion-attendance',
    motionText: 'This House would make university lecture attendance compulsory',
    skill: 'reasoning',
    weaknessLabel: 'missing_warrant',
    evidenceQuote: 'makes them lazy and hurts their independent study habits',
    explanation:
      'The claim states an effect (laziness and weaker study habits) without explaining the mechanism by which mandatory presence crowds out self-directed learning.',
    severity: 'moderate',
    confidence: 'high',
    gapType: 'reasoning',
    recommendedExercise: 'warrant_identification',
    promptVersion: 'v1.0',
    model: 'gemini-4-hydrogen',
    isDisputed: false,
    disputeReason: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'exercises', ex1Id), {
    id: ex1Id,
    userId: uid,
    sessionId: sess1Id,
    assessmentId: asmt1Id,
    skill: 'reasoning',
    exerciseType: 'warrant_identification',
    topic: 'Remote work mandates for junior employees',
    sampleClaim: 'Mandatory office days automatically make junior engineers less innovative.',
    promptText:
      'Write a two-step causal warrant explaining how rigid in-office schedules could plausibly reduce experimentation among junior staff, rather than merely asserting the outcome.',
    userAnswer:
      'Rigid commute blocks consume 2 hours of cognitive recovery daily, leaving junior staff with less unstructured time to prototype side tools and forcing them to stick to safe ticket templates.',
    feedbackText:
      'You supplied an explicit intermediate mechanism (time/energy depletion -> risk-averse ticket execution) connecting the policy to reduced experimentation.',
    outcome: 'passed',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'sessions', sess2Id), {
    id: sess2Id,
    userId: uid,
    motionId: 'motion-social-media',
    motionText:
      'This House believes social media platforms cause more academic harm than benefit',
    motionSource: 'YapLab Core',
    side: 'proposition',
    sessionType: 'retest',
    targetSkill: 'reasoning',
    status: 'completed',
    arguments: [
      {
        id: 'arg-1',
        claim: 'Short-form feeds fragment sustained attention required for dense coursework.',
        explanation:
          'Because feeds deliver variable-reward novelty every 20 seconds, students condition their working memory to seek rapid switching, making 40-minute textbook synthesis harder to sustain.',
        evidence:
          'Studies of task-switching show measurable resumption lag after each notification check.',
      },
    ],
    challenges: [
      {
        argumentId: 'arg-1',
        quotedPhrase: 'condition their working memory to seek rapid switching',
        question:
          'Couldn’t students simply silence notifications while studying without abandoning platforms altogether?',
        answer:
          'Silencing helps during a single session, but the baseline habit loop still increases urge-driven checking between paragraphs whenever material feels difficult.',
        skipped: false,
      },
    ],
    strengths: [
      {
        skill: 'reasoning',
        title: 'Explicit cognitive mechanism linking feed design to study lag',
        evidenceQuote:
          'students condition their working memory to seek rapid switching, making 40-minute textbook synthesis harder to sustain.',
        explanation:
          'You bridged the claim and academic impact via a clear habit-conditioning step and directly addressed the silencing counterexample.',
      },
    ],
    noClearWeakness: true,
    overallSummary:
      'Clear improvement in warrant completeness: you explained both the underlying mechanism and why partial mitigation fails.',
    promptVersion: 'v1.0',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Derived skill profiles
  const profiles: Array<{
    id: SkillKey;
    weaknessLabel: SkillProfile['weaknessLabel'];
    status: SkillProfile['status'];
    observationCount: number;
    distinctMotions: number;
  }> = [
    {
      id: 'reasoning',
      weaknessLabel: 'missing_warrant',
      status: 'improving',
      observationCount: 1,
      distinctMotions: 1,
    },
    {
      id: 'causal_reasoning',
      weaknessLabel: 'correlation_as_causation',
      status: 'not_assessed',
      observationCount: 0,
      distinctMotions: 0,
    },
    {
      id: 'evidence',
      weaknessLabel: 'unsupported_claim',
      status: 'not_assessed',
      observationCount: 0,
      distinctMotions: 0,
    },
    {
      id: 'rebuttal',
      weaknessLabel: 'rebuttal_misdirected',
      status: 'not_assessed',
      observationCount: 0,
      distinctMotions: 0,
    },
  ];

  for (const p of profiles) {
    batch.set(doc(db, 'users', uid, 'skillProfiles', p.id), {
      id: p.id,
      userId: uid,
      skill: p.id,
      weaknessLabel: p.weaknessLabel,
      status: p.status,
      observationCount: p.observationCount,
      distinctMotions: p.distinctMotions,
      disputedCount: 0,
      updatedAt: serverTimestamp(),
    });
  }

  // Roadmap milestones
  const roadmap = [
    {
      title: 'Confirm Warrant Transfer on Unseen Policy Motion',
      description:
        'Debate an unseen retest motion focusing on explicit 2-step causal mechanisms to move Reasoning from Improving to Resolved.',
      focusSkill: 'reasoning' as const,
      actionType: 'retest' as const,
      recommendedMotion:
        'This House would replace standardized university entrance exams with holistic admissions',
      status: 'in_progress' as const,
      coachTip:
        'Ask "Why?" twice before submitting: link the policy change directly to actor incentives, then to the final student outcome.',
      resourceIds: ['art-toulmin-warrant', 'vid-crashcourse-logic', 'tool-warrant-builder'],
      completedResourceIds: [],
    },
    {
      title: 'Stress-Test Causal Reasoning Against Confounders',
      description:
        'Practice separating correlation from causation when citing empirical policy trends.',
      focusSkill: 'causal_reasoning' as const,
      actionType: 'debate_drill' as const,
      recommendedMotion:
        'This House would implement congestion pricing in all major metropolitan centers',
      status: 'todo' as const,
      coachTip:
        'Whenever two trends move together, test whether a hidden third factor (like transit funding or income growth) explains both.',
      resourceIds: ['art-spurious-correlations', 'vid-causal-inference', 'tool-confounder-tester'],
      completedResourceIds: [],
    },
    {
      title: 'Scrape & Randomize Live Tournament Motions',
      description:
        'Draw a fresh motion from DebateData.io or a linked debate site and drill targeted rebuttal under a 2-minute clock.',
      focusSkill: 'rebuttal' as const,
      actionType: 'scrape_practice' as const,
      recommendedMotion:
        'This House would require all AI-generated media to carry mandatory cryptographic watermarks',
      status: 'todo' as const,
      coachTip:
        'Attack the opponent’s strongest premise ("Even if X holds, Y does not follow because…") instead of nitpicking phrasing.',
      resourceIds: ['art-graham-disagree', 'vid-oxford-rebuttal', 'tool-prep-timer'],
      completedResourceIds: [],
    },
  ];

  roadmap.forEach((item, idx) => {
    const id = makeSafeId(`road_demo${idx + 1}`);
    batch.set(doc(db, 'users', uid, 'roadmapItems', id), {
      id,
      userId: uid,
      order: idx + 1,
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/sessions`);
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  const subcollections = [
    'sessions',
    'assessments',
    'exercises',
    'skillProfiles',
    'roadmapItems',
    'motionSources',
  ];

  try {
    const batch = writeBatch(db);
    for (const sub of subcollections) {
      const snap = await getDocs(
        query(collection(db, 'users', uid, sub), where('userId', '==', uid))
      );
      snap.docs.forEach((d) => batch.delete(d.ref));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
