import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dices,
  Flag,
  Globe,
  MessageSquare,
  Mic,
  PenLine,
  Plus,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ALI_SAMPLE_ARGUMENTS, CURATED_MOTIONS } from '../data/motionsAndGoldSet.ts';
import {
  EXERCISE_LABELS,
  SKILL_META,
  type Assessment,
  type ChallengeItem,
  type DebateArgument,
  type DebateDataMotion,
  type DebateSession,
  type DebateSide,
  type ExerciseRecord,
  type MotionResourceItem,
  type MotionSource,
  type SessionType,
  type SkillKey,
  type StrengthFinding,
  type UserProfile,
} from '../types/thinklab.ts';
import {
  completeExerciseRecord,
  contestAssessment,
  createDraftSession,
  createExerciseRecord,
  deleteMotionSource,
  markSessionCompleted,
  saveDiagnosisResults,
  saveMotionSource,
  saveSessionChallenges,
} from '../lib/firestoreService.ts';
import { ConfidenceLabel, DisputedLabel, SeverityLabel } from './StatusLabel.tsx';
import { MotionResourcesPanel } from './MotionResourcesPanel.tsx';
import { safePostJson } from '../lib/safeFetch.ts';
import type { NavTab } from './TopBar.tsx';

export interface DebateLaunchRequest {
  motionText?: string;
  motionSource?: string;
  sessionType?: SessionType;
  targetSkill?: SkillKey;
  nonce: number;
}

interface DebateLabViewProps {
  isSignedIn: boolean;
  profile: UserProfile | null;
  sessions: DebateSession[];
  assessments: Assessment[];
  exercises: ExerciseRecord[];
  motionSources: MotionSource[];
  launchRequest: DebateLaunchRequest | null;
  onSignIn: () => Promise<void>;
  onNavigate: (tab: NavTab) => void;
  onRefreshRoadmap: () => Promise<void>;
}

type Stage = 'motion' | 'arguments' | 'challenge' | 'diagnosis' | 'exercise';

const STAGE_STEPS: Array<{ id: Stage; label: string; stepNum: number }> = [
  { id: 'motion', label: 'Motion', stepNum: 1 },
  { id: 'arguments', label: 'Arguments', stepNum: 2 },
  { id: 'challenge', label: 'Challenge', stepNum: 3 },
  { id: 'diagnosis', label: 'Diagnosis', stepNum: 4 },
  { id: 'exercise', label: 'Exercise', stepNum: 5 },
];

type InputMode = 'write' | 'speak';

const SPEECH_DURATION_PRESETS = [
  { seconds: 60, label: '1 min' },
  { seconds: 120, label: '2 min' },
  { seconds: 180, label: '3 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 420, label: '7 min max' },
];

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Unable to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function buildSpeechArguments(transcript: string, durationSec: number): DebateArgument[] {
  const clean = transcript.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const words = countWords(clean);
  const mins = Math.max(durationSec / 60, 0.1);
  const wpm = Math.round(words / mins);
  const metaTag =
    durationSec > 0
      ? `Spoken practice (${formatClock(durationSec)} · ${words} words · ${wpm} WPM)`
      : `Spoken practice (${words} words)`;

  // Split into up to 3 balanced chunks at sentence boundaries so Gemini & Firestore evaluate cleanly
  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
  const maxChunks = clean.length > 3500 ? 3 : clean.length > 1400 ? 2 : 1;
  const targetLen = Math.ceil(clean.length / maxChunks);
  const chunks: string[] = [];
  let current = '';

  for (const sent of sentences) {
    const piece = sent.trim();
    if (!piece) continue;
    if (
      current &&
      (current.length + piece.length + 1 > 3700 ||
        (chunks.length < maxChunks - 1 && current.length >= targetLen))
    ) {
      chunks.push(current.trim());
      current = piece;
    } else {
      current = current ? `${current} ${piece}` : piece;
    }
  }
  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks.slice(0, 3).map((chunk, idx) => {
    const firstSentenceMatch = chunk.match(/^[^.!?]+[.!?]?/);
    const rawClaim = firstSentenceMatch ? firstSentenceMatch[0].trim() : chunk.slice(0, 180);
    const claim =
      rawClaim.length >= 10
        ? rawClaim.slice(0, 290)
        : `Spoken point ${idx + 1}: ${chunk.slice(0, 260)}`;
    const explanation =
      chunk.length >= 10 ? chunk.slice(0, 3900) : `${chunk} (spoken argument)`.slice(0, 3900);

    return {
      id: `arg-${idx + 1}`,
      claim,
      explanation,
      evidence: idx === 0 ? metaTag : '',
    };
  });
}

function HighlightedText({
  text,
  phrase,
  tone = 'amber',
}: {
  text: string;
  phrase: string;
  tone?: 'amber' | 'emerald';
}) {
  if (!phrase || phrase.length < 3) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (idx === -1) return <>{text}</>;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + phrase.length);
  const after = text.slice(idx + phrase.length);
  return (
    <>
      {before}
      <mark
        className={`px-1 py-0.5 rounded font-medium ${
          tone === 'emerald'
            ? 'bg-emerald-100 text-emerald-950'
            : 'bg-amber-200/80 text-slate-950'
        }`}
      >
        {match}
      </mark>
      {after}
    </>
  );
}

export function DebateLabView({
  isSignedIn,
  profile,
  sessions,
  assessments,
  exercises,
  motionSources,
  launchRequest,
  onSignIn,
  onNavigate,
  onRefreshRoadmap,
}: DebateLabViewProps) {
  const [stage, setStage] = useState<Stage>('motion');

  // Step 1 state
  const [motionTab, setMotionTab] = useState<'debatedata' | 'curated' | 'scrape'>(
    'debatedata'
  );
  const [selectedMotionId, setSelectedMotionId] = useState(CURATED_MOTIONS[0].id);
  const [selectedMotionText, setSelectedMotionText] = useState(CURATED_MOTIONS[0].text);
  const [selectedMotionSource, setSelectedMotionSource] = useState(
    CURATED_MOTIONS[0].source
  );
  const [selectedInfoslide, setSelectedInfoslide] = useState('');
  const [side, setSide] = useState<DebateSide>('opposition');
  const [sessionType, setSessionType] = useState<SessionType>('training');
  const [targetSkill, setTargetSkill] = useState<SkillKey>('reasoning');

  // DebateData.io live archive state
  const [ddMotions, setDdMotions] = useState<DebateDataMotion[]>([]);
  const [ddTotalAvailable, setDdTotalAvailable] = useState<number>(38951);
  const [ddSearch, setDdSearch] = useState('');
  const [ddDateFrom, setDdDateFrom] = useState(1981);
  const [ddDateTo, setDdDateTo] = useState(2026);
  const [ddPage, setDdPage] = useState(0);
  const [ddLoading, setDdLoading] = useState(false);
  const [ddError, setDdError] = useState('');
  const [ddSavedBatch, setDdSavedBatch] = useState(false);
  const [expandedInfoId, setExpandedInfoId] = useState<string | null>(null);

  // Custom Website Scraper state
  const [scrapeUrl, setScrapeUrl] = useState(
    'https://debatedata.io/?dateFrom=1981&dateTo=2026'
  );
  const [scraping, setScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState('');

  // Step 2 state (Written + Spoken Speech Practice)
  const [inputMode, setInputMode] = useState<InputMode>('write');
  const [argumentsList, setArgumentsList] = useState<DebateArgument[]>([
    { id: 'arg-1', claim: '', explanation: '', evidence: '' },
  ]);
  const [argErrors, setArgErrors] = useState<Record<string, string>>({});

  // Spoken Speech Timer & Recording state
  const [speechMaxSec, setSpeechMaxSec] = useState<number>(300);
  const [isRecordingSpeech, setIsRecordingSpeech] = useState(false);
  const [speechElapsedSec, setSpeechElapsedSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [liveCaptionDraft, setLiveCaptionDraft] = useState('');
  const [speechTranscript, setSpeechTranscript] = useState('');
  const [recordingBlobUrl, setRecordingBlobUrl] = useState<string | null>(null);
  const [transcribingSpeech, setTranscribingSpeech] = useState(false);
  const [speechError, setSpeechError] = useState('');

  // Challenge Voice Rebuttal state
  const [recordingChallengeIdx, setRecordingChallengeIdx] = useState<number | null>(null);
  const [transcribingChallengeIdx, setTranscribingChallengeIdx] = useState<number | null>(
    null
  );

  // Audio/Speech Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechIntervalRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);
  const speechStartMsRef = useRef<number>(0);
  const liveCaptionRef = useRef<string>('');
  const challengeRecorderRef = useRef<MediaRecorder | null>(null);
  const challengeStreamRef = useRef<MediaStream | null>(null);

  // Active session state
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeSessionStatus, setActiveSessionStatus] = useState<
    DebateSession['status'] | null
  >(null);
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);

  // Step 4 Diagnosis state
  const [strengths, setStrengths] = useState<StrengthFinding[]>([]);
  const [sessionAssessments, setSessionAssessments] = useState<Assessment[]>([]);
  const [actionableFixMap, setActionableFixMap] = useState<Record<string, string>>({});
  const [noClearWeakness, setNoClearWeakness] = useState(false);
  const [overallSummary, setOverallSummary] = useState('');
  const [contestingId, setContestingId] = useState<string | null>(null);
  const [contestReason, setContestReason] = useState('');
  const [contestBusy, setContestBusy] = useState(false);
  const [roadmapSyncBusy, setRoadmapSyncBusy] = useState(false);
  const [roadmapSynced, setRoadmapSynced] = useState(false);

  // Step 5 Exercise state
  const [activeExercise, setActiveExercise] = useState<ExerciseRecord | null>(null);
  const [exerciseAnswer, setExerciseAnswer] = useState('');
  const [exerciseResult, setExerciseResult] = useState<{
    outcome: 'passed' | 'needs_work';
    feedbackText: string;
  } | null>(null);

  // Async & Long-Wait UX
  const [loadingStageText, setLoadingStageText] = useState('');
  const [slowWaitNotice, setSlowWaitNotice] = useState(false);
  const [apiError, setApiError] = useState('');

  // Motion-Specific Research Resources (News Journals, Reads, Videos, Podcasts, Tools)
  const [motionResources, setMotionResources] = useState<MotionResourceItem[]>([]);
  const [motionTopicBrief, setMotionTopicBrief] = useState('');
  const [motionResourcesLoading, setMotionResourcesLoading] = useState(false);
  const [motionResourcesError, setMotionResourcesError] = useState('');
  const [showStage2Resources, setShowStage2Resources] = useState(false);
  const motionResourcesCacheRef = useRef<
    Record<string, { topicBrief: string; resources: MotionResourceItem[] }>
  >({});

  // Keep latest sessions in a ref & guard handled launch nonce so Firestore session updates never reset stage!
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const handledLaunchNonceRef = useRef<number | null>(null);

  async function fetchDebateData(opts?: { page?: number; search?: string }) {
    setDdLoading(true);
    setDdError('');
    setDdSavedBatch(false);
    const nextPage = opts?.page ?? ddPage;
    const nextSearch = opts?.search ?? ddSearch;
    try {
      const data = await safePostJson<{ motions?: DebateDataMotion[]; totalAvailable?: number }>(
        '/api/motions/debatedata',
        {
          dateFrom: ddDateFrom,
          dateTo: ddDateTo,
          searchText: nextSearch,
          pageNumber: nextPage,
          randomActivated: true,
        },
        'Unable to load DebateData motions.'
      );
      setDdMotions(data.motions || []);
      setDdTotalAvailable(Number(data.totalAvailable || 0));
      setDdPage(nextPage);
    } catch (err) {
      setDdError(
        err instanceof Error ? err.message : 'Unable to fetch DebateData motions.'
      );
    } finally {
      setDdLoading(false);
    }
  }

  function cleanupAudioResources() {
    if (speechIntervalRef.current !== null) {
      window.clearInterval(speechIntervalRef.current);
      speechIntervalRef.current = null;
    }
    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (challengeStreamRef.current) {
      challengeStreamRef.current.getTracks().forEach((t) => t.stop());
      challengeStreamRef.current = null;
    }
    setAudioLevel(0);
  }

  useEffect(() => {
    fetchDebateData({ page: 0 });
    return () => {
      cleanupAudioResources();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (recordingBlobUrl) {
        URL.revokeObjectURL(recordingBlobUrl);
      }
    };
  }, [recordingBlobUrl]);

  async function fetchMotionResources(
    motionOverride?: string,
    sideOverride?: DebateSide,
    focusSkillOverride?: SkillKey
  ) {
    const targetMotion = (motionOverride || selectedMotionText).trim();
    const targetSide = sideOverride || side;
    if (targetMotion.length < 5) return;

    const cacheKey = `${targetMotion.toLowerCase()}::${targetSide}::${focusSkillOverride || 'any'}`;
    const cached = motionResourcesCacheRef.current[cacheKey];
    if (cached) {
      setMotionTopicBrief(cached.topicBrief);
      setMotionResources(cached.resources);
      setMotionResourcesError('');
      return;
    }

    setMotionResourcesLoading(true);
    setMotionResourcesError('');
    try {
      const data = await safePostJson<{
        topicBrief?: string;
        resources?: MotionResourceItem[];
      }>(
        '/api/motions/resources',
        {
          motionText: targetMotion,
          side: targetSide,
          focusSkill: focusSkillOverride,
        },
        'Unable to load motion-specific resources.'
      );
      const nextBrief = String(data.topicBrief || '');
      const nextItems = Array.isArray(data.resources) ? data.resources : [];
      motionResourcesCacheRef.current[cacheKey] = {
        topicBrief: nextBrief,
        resources: nextItems,
      };
      setMotionTopicBrief(nextBrief);
      setMotionResources(nextItems);
    } catch (err) {
      setMotionResourcesError(
        err instanceof Error ? err.message : 'Unable to fetch motion resources.'
      );
    } finally {
      setMotionResourcesLoading(false);
    }
  }

  useEffect(() => {
    const cacheKey = `${selectedMotionText.toLowerCase()}::${side}::any`;
    const cached = motionResourcesCacheRef.current[cacheKey];
    if (cached) {
      setMotionTopicBrief(cached.topicBrief);
      setMotionResources(cached.resources);
    } else {
      setMotionTopicBrief('');
      setMotionResources([]);
    }
    setMotionResourcesError('');
  }, [selectedMotionText, side]);

  useEffect(() => {
    if (!launchRequest) return;
    if (handledLaunchNonceRef.current === launchRequest.nonce) return;
    handledLaunchNonceRef.current = launchRequest.nonce;

    cleanupAudioResources();
    setStage('motion');
    setApiError('');
    setSpeechError('');
    setStrengths([]);
    setSessionAssessments([]);
    setActionableFixMap({});
    setChallenges([]);
    setActiveSessionId(null);
    setActiveSessionStatus(null);
    setActiveExercise(null);
    setExerciseResult(null);
    setRoadmapSynced(false);
    setSpeechTranscript('');
    setLiveCaptionDraft('');
    setSpeechElapsedSec(0);
    setIsRecordingSpeech(false);
    setRecordingBlobUrl(null);
    setArgumentsList([{ id: 'arg-1', claim: '', explanation: '', evidence: '' }]);

    if (launchRequest.sessionType) {
      setSessionType(launchRequest.sessionType);
    }
    if (launchRequest.targetSkill) {
      setTargetSkill(launchRequest.targetSkill);
    }
    if (launchRequest.motionText) {
      const matched = CURATED_MOTIONS.find(
        (m) => m.text.toLowerCase() === launchRequest.motionText?.toLowerCase()
      );
      setSelectedMotionId(matched ? matched.id : `custom_${Date.now()}`);
      setSelectedMotionText(launchRequest.motionText);
      setSelectedMotionSource(
        launchRequest.motionSource || (matched ? matched.source : 'Personalized Roadmap')
      );
      setSelectedInfoslide('');
    } else if (launchRequest.sessionType === 'retest') {
      const seenTexts = new Set(sessionsRef.current.map((s) => s.motionText));
      const unseenRetest =
        CURATED_MOTIONS.find((m) => m.role === 'retest' && !seenTexts.has(m.text)) ||
        CURATED_MOTIONS.find((m) => m.role === 'retest')!;
      setSelectedMotionId(unseenRetest.id);
      setSelectedMotionText(unseenRetest.text);
      setSelectedMotionSource(unseenRetest.source);
      setSelectedInfoslide('');
    }
  }, [launchRequest]);

  const allAvailableMotions = useMemo(() => {
    const ddPool = ddMotions.map((m) => ({
      id: m.id,
      text: m.motion,
      source: `${m.tournament}${m.year ? ` (${m.year})` : ''}`,
      infoslide: m.infoslide,
    }));
    const scraped = motionSources.flatMap((src) =>
      src.motions.map((text, idx) => ({
        id: `${src.id}_m${idx}`,
        text,
        source: src.siteTitle,
        infoslide: '',
      }))
    );
    const curated = CURATED_MOTIONS.map((m) => ({
      id: m.id,
      text: m.text,
      source: m.source,
      infoslide: '',
    }));
    return [...ddPool, ...scraped, ...curated];
  }, [ddMotions, motionSources]);

  function startSlowTimer() {
    setSlowWaitNotice(false);
    return window.setTimeout(() => setSlowWaitNotice(true), 10000);
  }

  function handleRandomizeMotion() {
    const pool =
      motionTab === 'debatedata' && ddMotions.length > 0
        ? ddMotions.map((m) => ({
            id: m.id,
            text: m.motion,
            source: `${m.tournament}${m.year ? ` (${m.year})` : ''}`,
            infoslide: m.infoslide,
          }))
        : motionTab === 'scrape' && motionSources.length > 0
          ? motionSources.flatMap((src) =>
              src.motions.map((text, idx) => ({
                id: `${src.id}_m${idx}`,
                text,
                source: src.siteTitle,
                infoslide: '',
              }))
            )
          : allAvailableMotions;

    if (!pool.length) return;
    const candidates =
      pool.length > 1 ? pool.filter((m) => m.text !== selectedMotionText) : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setSelectedMotionId(chosen.id);
    setSelectedMotionText(chosen.text);
    setSelectedMotionSource(chosen.source);
    setSelectedInfoslide(chosen.infoslide || '');
  }

  async function handleSaveDebateDataBatch() {
    if (!profile || ddMotions.length === 0) return;
    await saveMotionSource({
      userId: profile.uid,
      url: `https://debatedata.io/?dateFrom=${ddDateFrom}&dateTo=${ddDateTo}`,
      siteTitle: `DebateData (${ddDateFrom}–${ddDateTo})`,
      motions: ddMotions.map((m) => m.motion),
    });
    setDdSavedBatch(true);
  }

  async function handleScrapeWebsite(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setScrapeError('');
    const trimmed = scrapeUrl.trim();
    if (!trimmed) {
      setScrapeError('Enter a website URL starting with https:// or http://.');
      return;
    }

    setScraping(true);
    try {
      const data = await safePostJson<{
        url: string;
        siteTitle: string;
        motions: string[];
        richMotions?: Array<{ infoslide?: string }>;
      }>(
        '/api/motions/scrape',
        { url: trimmed },
        'Unable to extract motions from that URL.'
      );

      await saveMotionSource({
        userId: profile.uid,
        url: data.url,
        siteTitle: data.siteTitle,
        motions: data.motions,
      });

      if (Array.isArray(data.motions) && data.motions.length > 0) {
        setSelectedMotionId(`scraped_${Date.now()}`);
        setSelectedMotionText(data.motions[0]);
        setSelectedMotionSource(data.siteTitle);
        setSelectedInfoslide(data.richMotions?.[0]?.infoslide || '');
      }
      setScrapeUrl('');
    } catch (err) {
      setScrapeError(
        err instanceof Error ? err.message : 'Unable to scrape motions from that site.'
      );
    } finally {
      setScraping(false);
    }
  }

  async function handleStartSpeechRecording() {
    setSpeechError('');
    setApiError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setSpeechError(
        'Audio recording is not supported in this browser. Type or paste your speech transcript below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenType =
        typeof MediaRecorder !== 'undefined'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
          : '';

      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      liveCaptionRef.current = '';
      setLiveCaptionDraft('');
      setSpeechElapsedSec(0);
      if (recordingBlobUrl) {
        URL.revokeObjectURL(recordingBlobUrl);
        setRecordingBlobUrl(null);
      }

      // Live audio level meter via Web Audio API
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioContextRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);

          const tickMeter = () => {
            analyser.getByteFrequencyData(dataArr);
            let sum = 0;
            for (let i = 0; i < dataArr.length; i++) sum += dataArr[i];
            const avg = dataArr.length ? sum / dataArr.length : 0;
            setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
            animFrameRef.current = window.requestAnimationFrame(tickMeter);
          };
          animFrameRef.current = window.requestAnimationFrame(tickMeter);
        }
      } catch {
        // Visualizer is optional enhancement
      }

      // Optional browser live caption preview while recording
      try {
        const win = window as unknown as {
          SpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
        };
        const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (SpeechRec) {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-US';
          rec.onresult = (event) => {
            let full = '';
            for (let i = 0; i < event.results.length; i++) {
              full += event.results[i][0].transcript + ' ';
            }
            const cleanLive = full.trim();
            liveCaptionRef.current = cleanLive;
            setLiveCaptionDraft(cleanLive);
          };
          rec.onerror = () => {};
          rec.start();
          speechRecRef.current = rec;
        }
      } catch {
        // Optional live caption fallback
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const rawDuration = Math.max(
          1,
          Math.round((Date.now() - speechStartMsRef.current) / 1000)
        );
        setSpeechElapsedSec(rawDuration);
        cleanupAudioResources();
        setIsRecordingSpeech(false);

        const mimeRaw = recorder.mimeType || chosenType || 'audio/webm';
        const cleanMime = mimeRaw.split(';')[0].trim() || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: cleanMime });

        if (audioBlob.size < 400) {
          if (liveCaptionRef.current) {
            setSpeechTranscript((prev) =>
              prev ? `${prev}\n${liveCaptionRef.current}` : liveCaptionRef.current
            );
          } else {
            setSpeechError('No audio was captured. Check microphone access and try again.');
          }
          return;
        }

        const objUrl = URL.createObjectURL(audioBlob);
        setRecordingBlobUrl(objUrl);

        if (audioBlob.size > 12 * 1024 * 1024) {
          if (liveCaptionRef.current) {
            setSpeechTranscript(liveCaptionRef.current);
          }
          setSpeechError(
            'Audio file is too large for upload. Use your live captions or edit the transcript directly.'
          );
          return;
        }

        setTranscribingSpeech(true);
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const data = await safePostJson<{ transcript?: string }>(
            '/api/debate/transcribe',
            {
              audioBase64,
              mimeType: cleanMime,
              motionText: selectedMotionText,
            },
            'Unable to transcribe speech.'
          );
          const finalText = (data.transcript || liveCaptionRef.current || '').trim();
          if (!finalText) {
            setSpeechError(
              'No speech detected in the recording. Please speak clearly near your mic or type below.'
            );
          } else {
            setSpeechTranscript((prev) => (prev.trim() ? `${prev.trim()}\n\n${finalText}` : finalText));
            setActiveSessionId(null);
            setActiveSessionStatus(null);
          }
        } catch (err) {
          if (liveCaptionRef.current) {
            setSpeechTranscript((prev) =>
              prev.trim() ? `${prev.trim()}\n\n${liveCaptionRef.current}` : liveCaptionRef.current
            );
          }
          setSpeechError(
            err instanceof Error
              ? `${err.message} You can still edit the text box below and submit.`
              : 'Transcription failed. Edit the transcript below before submitting.'
          );
        } finally {
          setTranscribingSpeech(false);
        }
      };

      speechStartMsRef.current = Date.now();
      recorder.start(1000);
      setIsRecordingSpeech(true);

      speechIntervalRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - speechStartMsRef.current) / 1000);
        setSpeechElapsedSec(elapsed);
        if (elapsed >= speechMaxSec) {
          handleStopSpeechRecording();
        }
      }, 250);
    } catch (err) {
      cleanupAudioResources();
      setIsRecordingSpeech(false);
      setSpeechError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow microphone access in your browser or write your arguments.'
          : 'Could not start microphone recording. Check your mic settings.'
      );
    }
  }

  function handleStopSpeechRecording() {
    if (speechIntervalRef.current !== null) {
      window.clearInterval(speechIntervalRef.current);
      speechIntervalRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        cleanupAudioResources();
        setIsRecordingSpeech(false);
      }
    } else {
      cleanupAudioResources();
      setIsRecordingSpeech(false);
    }
  }

  async function handleToggleChallengeVoice(idx: number) {
    if (recordingChallengeIdx === idx) {
      const rec = challengeRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        rec.stop();
      }
      return;
    }

    if (recordingChallengeIdx !== null || !navigator.mediaDevices?.getUserMedia) return;
    setApiError('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      challengeStreamRef.current = stream;
      const preferred = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) =>
        MediaRecorder.isTypeSupported(t)
      );
      const rec = preferred
        ? new MediaRecorder(stream, { mimeType: preferred })
        : new MediaRecorder(stream);
      challengeRecorderRef.current = rec;
      const chunks: Blob[] = [];

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      rec.onstop = async () => {
        setRecordingChallengeIdx(null);
        stream.getTracks().forEach((t) => t.stop());
        challengeStreamRef.current = null;

        const cleanMime = (rec.mimeType || preferred || 'audio/webm').split(';')[0].trim();
        const blob = new Blob(chunks, { type: cleanMime });
        if (blob.size < 300) return;

        setTranscribingChallengeIdx(idx);
        try {
          const audioBase64 = await blobToBase64(blob);
          const data = await safePostJson<{ transcript?: string }>(
            '/api/debate/transcribe',
            {
              audioBase64,
              mimeType: cleanMime,
              motionText: selectedMotionText,
            },
            'Could not transcribe voice rebuttal.'
          );
          if (data.transcript) {
            setChallenges((prev) =>
              prev.map((item, i) =>
                i === idx
                  ? {
                      ...item,
                      skipped: false,
                      answer: item.answer.trim()
                        ? `${item.answer.trim()} ${data.transcript}`.slice(0, 1200)
                        : (data.transcript || '').slice(0, 1200),
                    }
                  : item
              )
            );
          } else {
            setApiError('Could not transcribe voice rebuttal.');
          }
        } catch {
          setApiError('Voice rebuttal transcription failed. Type your answer directly.');
        } finally {
          setTranscribingChallengeIdx(null);
        }
      };

      rec.start(500);
      setRecordingChallengeIdx(idx);
    } catch {
      setApiError('Microphone permission is required for voice rebuttals.');
    }
  }

  function validateArguments(): DebateArgument[] | null {
    if (inputMode === 'speak') {
      const cleanTranscript = speechTranscript.trim();
      if (cleanTranscript.length < 20) {
        setSpeechError(
          'Record or enter at least a few sentences (20+ characters) of your spoken speech before testing.'
        );
        return null;
      }
      setSpeechError('');
      const built = buildSpeechArguments(cleanTranscript, speechElapsedSec);
      if (built.length === 0) {
        setSpeechError('Unable to parse spoken speech. Add at least 20 characters.');
        return null;
      }
      setArgumentsList(built);
      return built;
    }

    const errs: Record<string, string> = {};
    argumentsList.forEach((arg, idx) => {
      if (arg.claim.trim().length < 5) {
        errs[`${arg.id}_claim`] = `Argument ${idx + 1} needs a claim (at least 5 characters).`;
      } else if (arg.claim.trim().length > 300) {
        errs[`${arg.id}_claim`] = `Argument ${idx + 1} claim exceeds 300 characters.`;
      }

      if (arg.explanation.trim().length < 10) {
        errs[`${arg.id}_explanation`] = `Argument ${idx + 1} needs an explanation (at least 10 characters).`;
      } else if (arg.explanation.trim().length > 4000) {
        errs[`${arg.id}_explanation`] = `Argument ${idx + 1} explanation exceeds 4,000 characters.`;
      }
    });
    setArgErrors(errs);
    if (Object.keys(errs).length > 0) return null;

    return argumentsList.map((a) => ({
      id: a.id,
      claim: a.claim.trim(),
      explanation: a.explanation.trim(),
      evidence: a.evidence.trim(),
    }));
  }

  async function ensureDraftSession(cleanArgs: DebateArgument[]): Promise<string> {
    if (!profile) throw new Error('Sign in required.');
    if (activeSessionId && activeSessionStatus === 'draft') {
      return activeSessionId;
    }
    const sessId = await createDraftSession({
      userId: profile.uid,
      motionId: selectedMotionId,
      motionText: selectedMotionText,
      motionSource: selectedMotionSource,
      side,
      sessionType,
      targetSkill: sessionType === 'retest' ? targetSkill : '',
      argumentsList: cleanArgs,
    });
    setActiveSessionId(sessId);
    setActiveSessionStatus('draft');
    return sessId;
  }

  async function handleSubmitArguments() {
    if (!profile) return;
    const cleanArgs = validateArguments();
    if (!cleanArgs) return;
    setApiError('');

    const timer = startSlowTimer();
    setLoadingStageText(
      inputMode === 'speak'
        ? 'Testing your spoken speech and generating feedback & probing questions…'
        : 'Testing your arguments and generating feedback & probing questions…'
    );

    try {
      const sessId = await ensureDraftSession(cleanArgs);

      const data = await safePostJson<{
        challenges?: Array<{
          argumentId: string;
          quotedPhrase: string;
          initialFeedback?: string;
          question: string;
        }>;
      }>(
        '/api/debate/challenge',
        {
          motionText: selectedMotionText,
          side,
          isSpokenSpeech: inputMode === 'speak',
          speechDurationSec: inputMode === 'speak' ? speechElapsedSec : undefined,
          arguments: cleanArgs,
        },
        'Could not test arguments.'
      );

      const generated: ChallengeItem[] = (data.challenges || []).map(
        (c: {
          argumentId: string;
          quotedPhrase: string;
          initialFeedback?: string;
          question: string;
        }) => ({
          argumentId: c.argumentId,
          quotedPhrase: c.quotedPhrase,
          initialFeedback: c.initialFeedback || '',
          question: c.question,
          answer: '',
          skipped: false,
        })
      );

      await saveSessionChallenges(profile.uid, sessId, generated);
      setActiveSessionStatus('challenged');
      setChallenges(generated);
      setStage('challenge');
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Failed to test your arguments. Your input is safely preserved.'
      );
    } finally {
      window.clearTimeout(timer);
      setLoadingStageText('');
      setSlowWaitNotice(false);
    }
  }

  async function executeDiagnosis(
    sessId: string,
    cleanArgs: DebateArgument[],
    currentChallenges: ChallengeItem[]
  ) {
    if (!profile) return;
    const data = await safePostJson<{
      strengths?: StrengthFinding[];
      findings?: Array<{
        skill: SkillKey;
        weaknessLabel: Assessment['weaknessLabel'];
        evidenceQuote: string;
        explanation: string;
        actionableFix?: string;
        severity: Assessment['severity'];
        confidence: Assessment['confidence'];
        gapType: Assessment['gapType'];
        recommendedExercise: Assessment['recommendedExercise'];
      }>;
      noClearWeakness?: boolean;
      overallSummary?: string;
      promptVersion?: string;
      model?: string;
    }>(
      '/api/debate/diagnose',
      {
        motionText: selectedMotionText,
        side,
        arguments: cleanArgs,
        challenges: currentChallenges,
      },
      'Reasoning diagnosis failed.'
    );

    const rawFindings = (data.findings || []) as Array<{
      skill: SkillKey;
      weaknessLabel: Assessment['weaknessLabel'];
      evidenceQuote: string;
      explanation: string;
      actionableFix?: string;
      severity: Assessment['severity'];
      confidence: Assessment['confidence'];
      gapType: Assessment['gapType'];
      recommendedExercise: Assessment['recommendedExercise'];
    }>;

    const fixLookup: Record<string, string> = {};
    rawFindings.forEach((f) => {
      if (f.actionableFix) {
        fixLookup[`${f.skill}::${f.evidenceQuote}`] = f.actionableFix;
      }
    });

    const savedAssessments = await saveDiagnosisResults({
      userId: profile.uid,
      sessionId: sessId,
      motionId: selectedMotionId,
      motionText: selectedMotionText,
      challenges: currentChallenges,
      strengths: data.strengths || [],
      findings: rawFindings.map((f) => ({
        skill: f.skill,
        weaknessLabel: f.weaknessLabel,
        evidenceQuote: f.evidenceQuote,
        explanation: f.actionableFix
          ? `${f.explanation} How to fix: ${f.actionableFix}`.slice(0, 990)
          : f.explanation,
        severity: f.severity,
        confidence: f.confidence,
        gapType: f.gapType,
        recommendedExercise: f.recommendedExercise,
        promptVersion: data.promptVersion || 'v1.2',
        model: data.model || 'gemini-4-hydrogen',
      })),
      noClearWeakness: Boolean(data.noClearWeakness),
      overallSummary: data.overallSummary || '',
      promptVersion: data.promptVersion || 'v1.2',
      existingSessions: sessions,
      existingAssessments: assessments,
      existingExercises: exercises,
    });

    setActiveSessionStatus('diagnosed');
    setActionableFixMap(fixLookup);
    setStrengths(data.strengths || []);
    setSessionAssessments(savedAssessments);
    setNoClearWeakness(Boolean(data.noClearWeakness));
    setOverallSummary(data.overallSummary || '');
    setStage('diagnosis');
    void fetchMotionResources(selectedMotionText, side, savedAssessments[0]?.skill);
  }

  async function handleDirectDiagnosis() {
    if (!profile) return;
    const cleanArgs = validateArguments();
    if (!cleanArgs) return;
    setApiError('');

    const timer = startSlowTimer();
    setLoadingStageText(
      'Analyzing your case directly for strengths, weaknesses, and concrete fixes…'
    );

    try {
      const sessId = await ensureDraftSession(cleanArgs);
      // Advance state machine cleanly per firestore.rules: draft -> challenged -> diagnosed
      await saveSessionChallenges(profile.uid, sessId, []);
      setActiveSessionStatus('challenged');
      setChallenges([]);
      await executeDiagnosis(sessId, cleanArgs, []);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Direct evaluation failed. Your input is safely preserved—please retry.'
      );
    } finally {
      window.clearTimeout(timer);
      setLoadingStageText('');
      setSlowWaitNotice(false);
    }
  }

  async function handleRunDiagnosis() {
    if (!profile || !activeSessionId) return;
    setApiError('');
    const timer = startSlowTimer();
    setLoadingStageText('Evaluating your arguments and rebuttals with verbatim quotes…');

    try {
      const cleanArgs = argumentsList.map((a) => ({
        id: a.id,
        claim: a.claim.trim(),
        explanation: a.explanation.trim(),
        evidence: a.evidence.trim(),
      }));

      await executeDiagnosis(activeSessionId, cleanArgs, challenges);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Reasoning diagnosis failed. Your answers are preserved—please retry.'
      );
    } finally {
      window.clearTimeout(timer);
      setLoadingStageText('');
      setSlowWaitNotice(false);
    }
  }

  async function handleContestSubmit(assessmentId: string) {
    if (!profile) return;
    setContestBusy(true);
    setApiError('');
    try {
      await contestAssessment({
        userId: profile.uid,
        assessmentId,
        reason: contestReason,
        sessions,
        assessments,
        exercises,
      });
      setSessionAssessments((prev) =>
        prev.map((a) =>
          a.id === assessmentId
            ? { ...a, isDisputed: true, disputeReason: contestReason.trim() }
            : a
        )
      );
      setContestingId(null);
      setContestReason('');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to save contest.');
    } finally {
      setContestBusy(false);
    }
  }

  async function handleStartExercise(finding: Assessment) {
    if (!profile || !activeSessionId) return;
    setApiError('');
    const timer = startSlowTimer();
    setLoadingStageText('Generating a targeted drill on a different topic…');

    try {
      const data = await safePostJson<{
        topic: string;
        promptText: string;
        sampleClaim: string;
      }>(
        '/api/exercise/generate',
        {
          skill: finding.skill,
          weaknessLabel: finding.weaknessLabel,
          exerciseType: finding.recommendedExercise,
          avoidMotion: selectedMotionText,
          experienceLevel: profile.experienceLevel,
        },
        'Unable to generate exercise.'
      );

      const record = await createExerciseRecord({
        userId: profile.uid,
        sessionId: activeSessionId,
        assessmentId: finding.id,
        skill: finding.skill,
        exerciseType: finding.recommendedExercise,
        topic: data.topic,
        promptText: data.promptText,
        sampleClaim: data.sampleClaim,
      });

      setActiveExercise(record);
      setExerciseAnswer('');
      setExerciseResult(null);
      setStage('exercise');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to start exercise.');
    } finally {
      window.clearTimeout(timer);
      setLoadingStageText('');
      setSlowWaitNotice(false);
    }
  }

  async function handleSubmitExerciseAnswer() {
    if (!profile || !activeExercise || !activeSessionId) return;
    if (exerciseAnswer.trim().length < 10) {
      setApiError('Write at least 10 characters in your drill response.');
      return;
    }
    setApiError('');
    const timer = startSlowTimer();
    setLoadingStageText('Evaluating your exercise response…');

    try {
      const data = await safePostJson<{
        feedbackText: string;
        outcome: 'passed' | 'needs_work';
      }>(
        '/api/exercise/check',
        {
          exerciseType: activeExercise.exerciseType,
          topic: activeExercise.topic,
          sampleClaim: activeExercise.sampleClaim,
          promptText: activeExercise.promptText,
          userAnswer: exerciseAnswer.trim(),
        },
        'Unable to check exercise answer.'
      );

      await completeExerciseRecord({
        userId: profile.uid,
        exerciseId: activeExercise.id,
        sessionId: activeSessionId,
        userAnswer: exerciseAnswer.trim(),
        feedbackText: data.feedbackText,
        outcome: data.outcome,
      });

      setExerciseResult({
        outcome: data.outcome,
        feedbackText: data.feedbackText,
      });
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Exercise evaluation failed.');
    } finally {
      window.clearTimeout(timer);
      setLoadingStageText('');
      setSlowWaitNotice(false);
    }
  }

  async function handleFinishWithoutExercise() {
    if (profile && activeSessionId) {
      await markSessionCompleted(profile.uid, activeSessionId);
    }
    setStage('motion');
    setActiveSessionId(null);
    onNavigate('profile');
  }

  async function handleUpdateRoadmapClick() {
    setRoadmapSyncBusy(true);
    try {
      await onRefreshRoadmap();
      setRoadmapSynced(true);
    } finally {
      setRoadmapSyncBusy(false);
    }
  }

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-3">
            Sign in to enter the YapLab Debate Lab
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
            Your arguments, verbatim-quoted reasoning diagnoses, DebateData draws, and
            personalized roadmap are saved privately to your account.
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

  const currentStepIndex = STAGE_STEPS.findIndex((s) => s.id === stage);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Interactive Stepper Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
            {STAGE_STEPS.map((st, idx) => {
              const isCurrent = st.id === stage;
              const isDone = idx < currentStepIndex;
              return (
                <div
                  key={st.id}
                  className="flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-mono font-semibold flex items-center justify-center tabular-nums ${
                      isCurrent
                        ? 'bg-indigo-600 text-white'
                        : isDone
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {st.stepNum}
                  </span>
                  <span
                    className={`text-xs sm:text-sm ${
                      isCurrent
                        ? 'font-semibold text-slate-900'
                        : isDone
                          ? 'font-medium text-slate-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {st.label}
                  </span>
                  {idx < STAGE_STEPS.length - 1 && (
                    <span aria-hidden="true" className="text-slate-300 ml-1">
                      /
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <span className="text-xs font-mono text-slate-500 whitespace-nowrap tabular-nums">
            Step {currentStepIndex + 1} / 5
          </span>
        </div>
      </div>

      {/* Live Loading Banner */}
      {loadingStageText && (
        <div
          role="status"
          aria-live="polite"
          className="bg-indigo-50 border border-indigo-200 rounded-xl p-5"
        >
          <p className="text-sm font-semibold text-indigo-950">{loadingStageText}</p>
          {slowWaitNotice && (
            <p className="text-xs text-indigo-800 mt-1">
              This is taking longer than usual. Your submitted text is safely preserved.
            </p>
          )}
        </div>
      )}

      {/* Error Alert */}
      {apiError && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-2.5 text-sm text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            <span>{apiError}</span>
          </div>
          {stage === 'arguments' && (
            <button
              type="button"
              onClick={handleSubmitArguments}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-800 bg-white border border-red-300 rounded-lg hover:bg-red-50 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
          {stage === 'challenge' && (
            <button
              type="button"
              onClick={handleRunDiagnosis}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-800 bg-white border border-red-300 rounded-lg hover:bg-red-50 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
        </div>
      )}

      <AnimatePresence mode="wait">
        {/* STAGE 1: MOTION SELECTION & DEBATEDATA SCRAPER */}
        {stage === 'motion' && (
          <motion.div
            key="stage-motion"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Choose or Scrape a Debate Motion
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Draw live tournament motions from DebateData (1981–2026), pick a core
                  YapLab motion, or scrape any linked website.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRandomizeMotion}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-950 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <Dices className="w-4 h-4 text-indigo-300" />
                Randomize motion
              </button>
            </div>

            {/* Active Motion Preview */}
            <div className="bg-slate-950 text-white rounded-xl p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>Selected motion · {selectedMotionSource}</span>
                <span className="capitalize font-mono">{sessionType} mode</span>
              </div>
              <p className="text-base sm:text-lg font-semibold text-white leading-snug">
                {selectedMotionText}
              </p>
              {selectedInfoslide && (
                <p className="text-xs text-slate-300 leading-relaxed pt-2 border-t border-slate-800">
                  <span className="font-semibold text-indigo-300">Infoslide: </span>
                  {selectedInfoslide}
                </p>
              )}
            </div>

            {/* Source Switcher */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setMotionTab('debatedata')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  motionTab === 'debatedata'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                DebateData.io ({ddTotalAvailable.toLocaleString()})
              </button>
              <button
                type="button"
                onClick={() => setMotionTab('curated')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  motionTab === 'curated'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Curated Core ({CURATED_MOTIONS.length})
              </button>
              <button
                type="button"
                onClick={() => setMotionTab('scrape')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  motionTab === 'scrape'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Link Website &amp; Scrape ({motionSources.length})
              </button>
            </div>

            {/* TAB A: LIVE DEBATEDATA.IO ARCHIVE */}
            {motionTab === 'debatedata' && (
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      aria-label="Search DebateData motions"
                      placeholder="Filter by keyword (e.g. AI, climate, courts, tax)…"
                      value={ddSearch}
                      onChange={(e) => setDdSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          fetchDebateData({ page: 0, search: ddSearch });
                        }
                      }}
                      className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label htmlFor="dd-from" className="text-xs text-slate-600">
                      Years
                    </label>
                    <input
                      id="dd-from"
                      type="number"
                      min={1981}
                      max={2026}
                      value={ddDateFrom}
                      onChange={(e) => setDdDateFrom(Number(e.target.value) || 1981)}
                      className="w-20 px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg tabular-nums"
                    />
                    <span className="text-slate-400">–</span>
                    <input
                      aria-label="Year to"
                      type="number"
                      min={1981}
                      max={2026}
                      value={ddDateTo}
                      onChange={(e) => setDdDateTo(Number(e.target.value) || 2026)}
                      className="w-20 px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={ddLoading}
                    onClick={() => fetchDebateData({ page: ddPage + 1, search: ddSearch })}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap cursor-pointer min-h-[40px]"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    {ddLoading ? 'Fetching…' : 'Draw 12 random'}
                  </button>
                  <button
                    type="button"
                    disabled={ddMotions.length === 0 || ddSavedBatch}
                    onClick={handleSaveDebateDataBatch}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer min-h-[40px]"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    {ddSavedBatch ? 'Saved batch' : 'Save batch'}
                  </button>
                </div>

                {ddError && (
                  <p role="alert" className="text-xs text-red-700 font-medium">
                    {ddError}
                  </p>
                )}

                {ddLoading && ddMotions.length === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-24 bg-slate-100 rounded-lg animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {ddMotions.map((m) => {
                      const selected = selectedMotionText === m.motion;
                      const infoExpanded = expandedInfoId === m.id;
                      return (
                        <div
                          key={m.id}
                          className={`rounded-lg border p-4 transition-colors ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50/70'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMotionId(m.id);
                              setSelectedMotionText(m.motion);
                              setSelectedMotionSource(
                                `${m.tournament}${m.year ? ` (${m.year})` : ''}`
                              );
                              setSelectedInfoslide(m.infoslide);
                            }}
                            className="w-full text-left cursor-pointer"
                          >
                            <p className="text-xs text-slate-500 mb-1">
                              {m.tournament}
                              {m.year && ` · ${m.year}`}
                              {m.style && ` · ${m.style}`}
                            </p>
                            <p className="text-sm font-medium text-slate-900 leading-snug">
                              {m.motion}
                            </p>
                            {m.types.length > 0 && (
                              <p className="text-xs text-slate-500 mt-1.5">
                                {m.types.join(' · ')}
                              </p>
                            )}
                          </button>

                          {m.infoslide && (
                            <div className="mt-2 pt-2 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedInfoId(infoExpanded ? null : m.id)
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                              >
                                {infoExpanded ? (
                                  <>
                                    <ChevronUp className="w-3.5 h-3.5" />
                                    Hide infoslide
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="w-3.5 h-3.5" />
                                    View infoslide
                                  </>
                                )}
                              </button>
                              {infoExpanded && (
                                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                                  {m.infoslide}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB B: CURATED CORE */}
            {motionTab === 'curated' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {CURATED_MOTIONS.map((m) => {
                  const selected = selectedMotionText === m.text;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMotionId(m.id);
                        setSelectedMotionText(m.text);
                        setSelectedMotionSource(m.source);
                        setSelectedInfoslide('');
                        setSessionType(m.role);
                      }}
                      className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50/70'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <p className="text-xs text-slate-500 mb-1">
                        {m.category}
                        <span aria-hidden="true"> · </span>
                        <span className="capitalize">{m.role}</span>
                      </p>
                      <p className="text-sm font-medium text-slate-900">{m.text}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TAB C: LINK WEBSITE & SCRAPE */}
            {motionTab === 'scrape' && (
              <div className="space-y-5">
                <form onSubmit={handleScrapeWebsite} className="space-y-3">
                  <label
                    htmlFor="scrape-url"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Link DebateData.io or any debate/news/Wikipedia URL to scrape motions
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      id="scrape-url"
                      type="url"
                      placeholder="https://debatedata.io/?dateFrom=1981&dateTo=2026"
                      value={scrapeUrl}
                      onChange={(e) => setScrapeUrl(e.target.value)}
                      className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                    <button
                      type="submit"
                      disabled={scraping}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                    >
                      <Globe className="w-4 h-4" />
                      {scraping ? 'Scraping motions…' : 'Scrape & save'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>Presets:</span>
                    {[
                      {
                        label: 'DebateData (1981–2026)',
                        url: 'https://debatedata.io/?dateFrom=1981&dateTo=2026',
                      },
                      {
                        label: 'Wikipedia: Universal Basic Income',
                        url: 'https://en.wikipedia.org/wiki/Universal_basic_income',
                      },
                      {
                        label: 'Wikipedia: AI Regulation',
                        url: 'https://en.wikipedia.org/wiki/Artificial_intelligence_regulation',
                      },
                    ].map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setScrapeUrl(preset.url)}
                        className="text-indigo-600 hover:underline cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  {scrapeError && (
                    <p role="alert" className="text-xs font-medium text-red-700">
                      {scrapeError}
                    </p>
                  )}
                </form>

                {motionSources.length === 0 ? (
                  <p className="text-sm text-slate-600 py-4 border-t border-slate-100">
                    No saved scraped sources yet. Click &ldquo;Scrape &amp; save&rdquo;
                    above to store motions from DebateData.io or any public webpage.
                  </p>
                ) : (
                  <div className="space-y-4 border-t border-slate-100 pt-4">
                    {motionSources.map((src) => (
                      <div key={src.id} className="border border-slate-200 rounded-lg p-4">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {src.siteTitle}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{src.url}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteMotionSource(profile.uid, src.id)}
                            aria-label={`Remove ${src.siteTitle}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          {src.motions.map((mText, idx) => {
                            const isSelected = selectedMotionText === mText;
                            return (
                              <button
                                key={`${src.id}_${idx}`}
                                type="button"
                                onClick={() => {
                                  setSelectedMotionId(`${src.id}_m${idx}`);
                                  setSelectedMotionText(mText);
                                  setSelectedMotionSource(src.siteTitle);
                                  setSelectedInfoslide('');
                                }}
                                className={`text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'border-indigo-600 bg-indigo-50 text-slate-900 font-medium'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                {mText}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Side & Session Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-2">
                  Your debate side
                </label>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSide('proposition')}
                    className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      side === 'proposition'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Proposition (For)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSide('opposition')}
                    className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      side === 'opposition'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Opposition (Against)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-800 mb-2">
                  Session purpose
                </label>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSessionType('training')}
                    className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      sessionType === 'training'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Standard practice
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionType('retest')}
                    className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      sessionType === 'retest'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Skill transfer retest
                  </button>
                </div>
              </div>
            </div>

            {sessionType === 'retest' && (
              <div>
                <label
                  htmlFor="retest-skill"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Skill being retested on this unseen motion
                </label>
                <select
                  id="retest-skill"
                  value={targetSkill}
                  onChange={(e) => setTargetSkill(e.target.value as SkillKey)}
                  className="w-full sm:w-80 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  {Object.entries(SKILL_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <MotionResourcesPanel
              motionText={selectedMotionText}
              side={side}
              topicBrief={motionTopicBrief}
              resources={motionResources}
              loading={motionResourcesLoading}
              error={motionResourcesError}
              onFetchResources={() => fetchMotionResources()}
              compactHeaderTitle="Motion-Specific Journals, Reads, Videos, Podcasts & Tools"
            />

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStage('arguments')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer min-h-[44px]"
              >
                Build your arguments
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* STAGE 2: BUILD ARGUMENTS (WRITE OR SPEAK OUT LOUD) */}
        {stage === 'arguments' && (
          <motion.div
            key="stage-arguments"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  <span className="capitalize">{side}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="capitalize">{sessionType}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{selectedMotionSource}</span>
                </p>
                <h1 className="text-xl font-bold text-slate-900">{selectedMotionText}</h1>
                {selectedInfoslide && (
                  <p className="text-xs text-slate-600 mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <span className="font-semibold">Infoslide: </span>
                    {selectedInfoslide}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const next = !showStage2Resources;
                    setShowStage2Resources(next);
                    if (next && motionResources.length === 0 && !motionResourcesLoading) {
                      fetchMotionResources();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  {showStage2Resources ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      Hide motion sources
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      Motion journals &amp; sources
                    </>
                  )}
                </button>
                {inputMode === 'write' && (
                  <button
                    type="button"
                    onClick={() => {
                      setArgumentsList(ALI_SAMPLE_ARGUMENTS);
                      setActiveSessionId(null);
                      setActiveSessionStatus(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Fill sample case
                  </button>
                )}
              </div>
            </div>

            {showStage2Resources && (
              <MotionResourcesPanel
                motionText={selectedMotionText}
                side={side}
                topicBrief={motionTopicBrief}
                resources={motionResources}
                loading={motionResourcesLoading}
                error={motionResourcesError}
                onFetchResources={() => fetchMotionResources()}
                compactHeaderTitle="Motion Prep Sources (Journals, Reads, Videos, Podcasts & Tools)"
              />
            )}

            {/* Practice Mode Switcher: Write Structured Case vs Speak Out Loud */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setInputMode('write')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    inputMode === 'write'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5" />
                  Write structured case
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('speak')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    inputMode === 'speak'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5 text-indigo-600" />
                  Speak out loud (timed speech)
                </button>
              </div>
              <p className="text-xs text-slate-600">
                {inputMode === 'write'
                  ? 'Break down 1–3 structured claims with mechanisms & evidence.'
                  : 'Deliver a live practice speech (up to 7 min) and get AI reasoning critique.'}
              </p>
            </div>

            {inputMode === 'write' ? (
              <div className="space-y-6">
                {argumentsList.map((arg, idx) => (
                  <div
                    key={arg.id}
                    className="pt-4 first:pt-0 border-t first:border-t-0 border-slate-200 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Argument {idx + 1}
                      </h2>
                      {argumentsList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setArgumentsList((prev) => prev.filter((a) => a.id !== arg.id));
                            setActiveSessionId(null);
                            setActiveSessionStatus(null);
                          }}
                          className="text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`${arg.id}_claim`}
                        className="block text-sm font-medium text-slate-800 mb-1"
                      >
                        Claim *
                      </label>
                      <input
                        id={`${arg.id}_claim`}
                        type="text"
                        maxLength={300}
                        placeholder="One concise sentence stating what happens or why your side wins this point"
                        value={arg.claim}
                        onChange={(e) => {
                          const val = e.target.value;
                          setActiveSessionId(null);
                          setActiveSessionStatus(null);
                          setArgumentsList((prev) =>
                            prev.map((item) =>
                              item.id === arg.id ? { ...item, claim: val } : item
                            )
                          );
                        }}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                      {argErrors[`${arg.id}_claim`] && (
                        <p className="text-xs text-red-700 mt-1">
                          {argErrors[`${arg.id}_claim`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`${arg.id}_explanation`}
                        className="block text-sm font-medium text-slate-800 mb-1"
                      >
                        Explanation &amp; causal mechanism *
                      </label>
                      <textarea
                        id={`${arg.id}_explanation`}
                        rows={4}
                        maxLength={4000}
                        placeholder="Why does your claim lead to that impact? Spell out the step-by-step causal link."
                        value={arg.explanation}
                        onChange={(e) => {
                          const val = e.target.value;
                          setActiveSessionId(null);
                          setActiveSessionStatus(null);
                          setArgumentsList((prev) =>
                            prev.map((item) =>
                              item.id === arg.id ? { ...item, explanation: val } : item
                            )
                          );
                        }}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                      <div className="flex items-center justify-between mt-1">
                        {argErrors[`${arg.id}_explanation`] ? (
                          <p className="text-xs text-red-700">
                            {argErrors[`${arg.id}_explanation`]}
                          </p>
                        ) : (
                          <span className="text-xs text-slate-500">
                            Required · 10 to 4,000 characters
                          </span>
                        )}
                        <span className="text-xs text-slate-500 tabular-nums">
                          {arg.explanation.length} / 4000
                        </span>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`${arg.id}_evidence`}
                        className="block text-sm font-medium text-slate-800 mb-1"
                      >
                        Evidence or example (optional)
                      </label>
                      <input
                        id={`${arg.id}_evidence`}
                        type="text"
                        maxLength={800}
                        placeholder="Empirical precedent, real-world policy case, or study reference"
                        value={arg.evidence}
                        onChange={(e) => {
                          const val = e.target.value;
                          setActiveSessionId(null);
                          setActiveSessionStatus(null);
                          setArgumentsList((prev) =>
                            prev.map((item) =>
                              item.id === arg.id ? { ...item, evidence: val } : item
                            )
                          );
                        }}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* SPOKEN SPEECH PRACTICE PANEL */
              <div className="space-y-5">
                {/* Speech Duration Selector */}
                <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 rounded-xl p-4 bg-white">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-indigo-600" />
                      Practice speech time limit
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Choose a round length up to 7 minutes max (auto-stops at limit).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SPEECH_DURATION_PRESETS.map((preset) => (
                      <button
                        key={preset.seconds}
                        type="button"
                        disabled={isRecordingSpeech}
                        onClick={() => setSpeechMaxSec(preset.seconds)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                          speechMaxSec === preset.seconds
                            ? 'bg-slate-950 text-white border-slate-950'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Recorder Console */}
                <div className="bg-slate-950 text-white rounded-xl p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono text-indigo-300 uppercase tracking-wide">
                        {isRecordingSpeech
                          ? 'Recording live speech'
                          : transcribingSpeech
                            ? 'Transcribing speech audio…'
                            : 'Ready to speak out loud'}
                      </p>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-3xl font-mono font-bold tabular-nums">
                          {formatClock(speechElapsedSec)}
                        </span>
                        <span className="text-sm font-mono text-slate-400 tabular-nums">
                          / {formatClock(speechMaxSec)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 tabular-nums">
                        {formatClock(Math.max(0, speechMaxSec - speechElapsedSec))} remaining
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {!isRecordingSpeech ? (
                        <button
                          type="button"
                          disabled={transcribingSpeech}
                          onClick={handleStartSpeechRecording}
                          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap cursor-pointer min-h-[44px]"
                        >
                          <Mic className="w-4 h-4" />
                          {speechTranscript.trim() ? 'Record another take' : 'Start speaking'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStopSpeechRecording}
                          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-500 whitespace-nowrap cursor-pointer min-h-[44px]"
                        >
                          <Square className="w-4 h-4 fill-current" />
                          Stop &amp; transcribe
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Audio Input Level Bars */}
                  <div className="space-y-2">
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          speechElapsedSec >= speechMaxSec * 0.85
                            ? 'bg-amber-400'
                            : 'bg-indigo-500'
                        }`}
                        style={{
                          width: `${Math.min(100, (speechElapsedSec / speechMaxSec) * 100)}%`,
                        }}
                      />
                    </div>
                    {isRecordingSpeech && (
                      <div className="flex items-end gap-1 h-6 pt-1" aria-hidden="true">
                        {Array.from({ length: 16 }).map((_, barIdx) => {
                          const scale = Math.max(
                            0.18,
                            Math.min(
                              1,
                              (audioLevel / 100) * (0.65 + ((barIdx % 5) * 0.14))
                            )
                          );
                          return (
                            <span
                              key={barIdx}
                              className="flex-1 bg-indigo-400 rounded-sm transition-all duration-75"
                              style={{ height: `${Math.round(scale * 100)}%` }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {isRecordingSpeech && liveCaptionDraft && (
                    <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
                      <p className="text-xs text-slate-400 mb-1">
                        Live preview captions (full accuracy runs on stop):
                      </p>
                      <p className="text-sm text-slate-100 leading-relaxed">
                        {liveCaptionDraft}
                      </p>
                    </div>
                  )}
                </div>

                {recordingBlobUrl && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                    <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                      Play back your speech:
                    </span>
                    <audio controls src={recordingBlobUrl} className="w-full sm:max-w-md h-9" />
                  </div>
                )}

                {speechError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {speechError}
                  </p>
                )}

                {/* Editable Speech Transcript */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="speech-transcript"
                      className="text-sm font-medium text-slate-800"
                    >
                      Spoken speech transcript (you can review or edit before testing)
                    </label>
                    <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
                      <span>{countWords(speechTranscript)} words</span>
                      {speechElapsedSec > 0 && countWords(speechTranscript) > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {Math.round(
                              countWords(speechTranscript) /
                                Math.max(speechElapsedSec / 60, 0.1)
                            )}{' '}
                            WPM
                          </span>
                        </>
                      )}
                      {speechTranscript.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setSpeechTranscript('');
                            setSpeechElapsedSec(0);
                            setRecordingBlobUrl(null);
                            setActiveSessionId(null);
                            setActiveSessionStatus(null);
                          }}
                          className="font-sans text-red-700 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    id="speech-transcript"
                    rows={7}
                    maxLength={11000}
                    placeholder="Your spoken speech will appear here after you stop recording—or paste/type your speech directly to test it."
                    value={speechTranscript}
                    onChange={(e) => {
                      setSpeechTranscript(e.target.value);
                      setActiveSessionId(null);
                      setActiveSessionStatus(null);
                    }}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 leading-relaxed"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isRecordingSpeech}
                  onClick={() => setStage('motion')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Change motion
                </button>
                {inputMode === 'write' && argumentsList.length < 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSessionId(null);
                      setActiveSessionStatus(null);
                      setArgumentsList((prev) => [
                        ...prev,
                        {
                          id: `arg-${prev.length + 1}`,
                          claim: '',
                          explanation: '',
                          evidence: '',
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add argument (max 3)
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={
                    Boolean(loadingStageText) || isRecordingSpeech || transcribingSpeech
                  }
                  onClick={handleDirectDiagnosis}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 disabled:opacity-50 whitespace-nowrap cursor-pointer min-h-[44px]"
                >
                  <Sparkles className="w-4 h-4" />
                  Get instant full diagnosis
                </button>
                <button
                  type="button"
                  disabled={
                    Boolean(loadingStageText) || isRecordingSpeech || transcribingSpeech
                  }
                  onClick={handleSubmitArguments}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap cursor-pointer min-h-[44px]"
                >
                  Test &amp; get AI feedback
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* STAGE 3: INITIAL FEEDBACK + INTERACTIVE AI CHALLENGE */}
        {stage === 'challenge' && (
          <motion.div
            key="stage-challenge"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500 mb-1">
                  AI Coach Feedback &amp; Cross-Examination · {selectedMotionText}
                </p>
                <h1 className="text-xl font-bold text-slate-900">
                  Initial Feedback &amp; Targeted Challenges
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Review the AI critique on each point, then answer by text or voice before
                  running your final diagnosis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStage('arguments')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Edit arguments
              </button>
            </div>

            <div className="space-y-6">
              {challenges.map((ch, idx) => {
                const sourceArg =
                  argumentsList.find((a) => a.id === ch.argumentId) || argumentsList[idx];
                const isRecThis = recordingChallengeIdx === idx;
                const isTransThis = transcribingChallengeIdx === idx;
                return (
                  <div
                    key={`${ch.argumentId}_${idx}`}
                    className="pt-5 first:pt-0 border-t first:border-t-0 border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
                  >
                    {/* Left: Student text with live inline highlight */}
                    <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                      <p className="text-xs font-semibold text-slate-500">
                        Your Argument {idx + 1}
                      </p>
                      {sourceArg && (
                        <>
                          <p className="text-sm font-semibold text-slate-900">
                            <HighlightedText
                              text={sourceArg.claim}
                              phrase={ch.quotedPhrase}
                            />
                          </p>
                          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                            <HighlightedText
                              text={sourceArg.explanation}
                              phrase={ch.quotedPhrase}
                            />
                          </p>
                        </>
                      )}
                    </div>

                    {/* Right: Initial Critique + Probing Question + Rebuttal */}
                    <div className="lg:col-span-7 space-y-3.5">
                      {ch.initialFeedback && (
                        <div className="bg-indigo-50/70 border border-indigo-200 rounded-lg p-3.5 space-y-1">
                          <p className="text-xs font-semibold text-indigo-800 flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5" />
                            AI Coach Initial Feedback
                          </p>
                          <p className="text-sm text-slate-800 leading-relaxed">
                            {ch.initialFeedback}
                          </p>
                        </div>
                      )}

                      <div>
                        <p className="text-xs font-mono text-indigo-600 font-semibold mb-1">
                          Challenge {idx + 1}
                        </p>
                        <p className="text-base font-semibold text-slate-900">
                          {ch.question}
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label
                            htmlFor={`challenge-answer-${idx}`}
                            className="block text-xs font-medium text-slate-700"
                          >
                            Your rebuttal or mechanism clarification
                          </label>
                          <button
                            type="button"
                            disabled={
                              ch.skipped ||
                              isTransThis ||
                              (recordingChallengeIdx !== null && !isRecThis)
                            }
                            onClick={() => handleToggleChallengeVoice(idx)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                              isRecThis
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {isRecThis ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                Stop voice reply
                              </>
                            ) : isTransThis ? (
                              'Transcribing…'
                            ) : (
                              <>
                                <Mic className="w-3 h-3 text-indigo-600" />
                                Answer by voice
                              </>
                            )}
                          </button>
                        </div>
                        <textarea
                          id={`challenge-answer-${idx}`}
                          rows={3}
                          maxLength={1200}
                          disabled={ch.skipped}
                          placeholder={
                            ch.skipped
                              ? 'Question skipped'
                              : 'Address the exact point raised by the question (type or speak)…'
                          }
                          value={ch.answer}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChallenges((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, answer: val, skipped: false } : item
                              )
                            );
                          }}
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
                        />
                        <div className="flex items-center justify-between mt-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setChallenges((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, skipped: !item.skipped } : item
                                )
                              )
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                            {ch.skipped ? 'Undo skip' : 'Skip question'}
                          </button>
                          <span className="text-xs text-slate-500 tabular-nums">
                            {ch.answer.length} / 1200
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="button"
                disabled={
                  Boolean(loadingStageText) ||
                  recordingChallengeIdx !== null ||
                  transcribingChallengeIdx !== null
                }
                onClick={handleRunDiagnosis}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 cursor-pointer min-h-[44px]"
              >
                Finish &amp; diagnose reasoning
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* STAGE 4: STRENGTHS & PRIORITY WEAKNESSES DIAGNOSIS */}
        {stage === 'diagnosis' && (
          <motion.div
            key="stage-diagnosis"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 mb-5">
                <div>
                  <p className="text-xs text-slate-500 mb-1">
                    YapLab Diagnosis · AI rubric estimate verified against verbatim quotes
                  </p>
                  <h1 className="text-2xl font-bold text-slate-900">
                    Case Strengths &amp; Priority Weaknesses
                  </h1>
                </div>
                <button
                  type="button"
                  disabled={roadmapSyncBusy}
                  onClick={handleUpdateRoadmapClick}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {roadmapSyncBusy
                    ? 'Updating roadmap…'
                    : roadmapSynced
                      ? 'Roadmap updated'
                      : 'Sync personalized roadmap'}
                </button>
              </div>

              {overallSummary && (
                <p className="text-sm text-slate-700 leading-relaxed mb-6">
                  {overallSummary}
                </p>
              )}

              {/* Case Strengths */}
              <div className="mb-8">
                <h2 className="text-base font-semibold text-slate-900 mb-3">
                  What worked in your case (Strengths)
                </h2>
                {strengths.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    No clear verbatim strength excerpt was isolated in this round.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {strengths.map((str, i) => (
                      <div
                        key={i}
                        className="border border-emerald-200 bg-emerald-50/40 rounded-lg p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-900">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                            {str.title}
                          </span>
                          <span className="text-xs text-slate-600">
                            {SKILL_META[str.skill].label}
                          </span>
                        </div>
                        <blockquote className="bg-white border border-emerald-100 text-slate-900 text-sm px-3 py-2 rounded">
                          &ldquo;{str.evidenceQuote}&rdquo;
                        </blockquote>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {str.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Priority Weaknesses */}
              <div>
                <h2 className="text-base font-semibold text-slate-900 mb-3">
                  Priority Reasoning Gaps (Max 2)
                </h2>
                {noClearWeakness || sessionAssessments.length === 0 ? (
                  <div className="border border-slate-200 bg-slate-50 rounded-lg p-5 space-y-3">
                    <p className="text-sm font-semibold text-slate-900">
                      No clear weakness found in this session
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Your claims, causal explanations, and challenge answers held up across
                      the four active rubric skills. Try a harder tournament motion from
                      DebateData or complete a retest to verify consistency.
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleFinishWithoutExercise}
                        className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
                      >
                        Save &amp; view skill profile
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {sessionAssessments.map((finding, idx) => (
                      <div
                        key={finding.id}
                        className={`border rounded-xl p-5 space-y-3.5 ${
                          finding.isDisputed
                            ? 'border-slate-200 bg-slate-50 opacity-80'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-slate-900">
                            0{idx + 1}. {SKILL_META[finding.skill].weaknessTitle}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3">
                            {finding.isDisputed ? (
                              <DisputedLabel />
                            ) : (
                              <>
                                <SeverityLabel severity={finding.severity} />
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <ConfidenceLabel confidence={finding.confidence} />
                              </>
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="text-xs font-medium text-slate-500 mb-1">
                            Your exact words (verified verbatim):
                          </p>
                          <blockquote className="bg-amber-100 text-slate-900 text-sm px-3.5 py-2.5 rounded-lg">
                            &ldquo;{finding.evidenceQuote}&rdquo;
                          </blockquote>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed">
                          <span className="font-semibold text-slate-900">
                            Why this matters:{' '}
                          </span>
                          {finding.explanation}
                        </p>

                        {actionableFixMap[`${finding.skill}::${finding.evidenceQuote}`] && (
                          <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-3.5 space-y-1">
                            <p className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                              <Wrench className="w-3.5 h-3.5" />
                              How to strengthen this argument
                            </p>
                            <p className="text-sm text-slate-800 leading-relaxed">
                              {actionableFixMap[`${finding.skill}::${finding.evidenceQuote}`]}
                            </p>
                          </div>
                        )}

                        <p className="text-xs text-slate-500">
                          Skill: {SKILL_META[finding.skill].label}
                          <span aria-hidden="true"> · </span>
                          Gap type: <span className="capitalize">{finding.gapType}</span>
                          <span aria-hidden="true"> · </span>
                          Suggested drill: {EXERCISE_LABELS[finding.recommendedExercise]}
                        </p>

                        {finding.isDisputed ? (
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
                            <span className="font-semibold">Disputed by you: </span>
                            {finding.disputeReason} (Excluded from confirmed weaknesses.)
                          </div>
                        ) : contestingId === finding.id ? (
                          <div className="pt-2 space-y-2 border-t border-slate-100">
                            <label
                              htmlFor={`contest-${finding.id}`}
                              className="block text-xs font-medium text-slate-700"
                            >
                              Why do you disagree with this finding? (max 500 chars)
                            </label>
                            <textarea
                              id={`contest-${finding.id}`}
                              rows={2}
                              maxLength={500}
                              value={contestReason}
                              onChange={(e) => setContestReason(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={contestBusy || contestReason.trim().length < 3}
                                onClick={() => handleContestSubmit(finding.id)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-700 rounded-lg hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
                              >
                                {contestBusy ? 'Submitting…' : 'Submit contest'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setContestingId(null);
                                  setContestReason('');
                                }}
                                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              disabled={Boolean(loadingStageText)}
                              onClick={() => handleStartExercise(finding)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer min-h-[40px]"
                            >
                              Start targeted exercise
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setContestingId(finding.id);
                                setContestReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[40px]"
                            >
                              <Flag className="w-3.5 h-3.5" />
                              Contest this finding
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Motion-Specific Resources After Diagnosis */}
              <div className="pt-6 mt-6 border-t border-slate-100">
                <MotionResourcesPanel
                  motionText={selectedMotionText}
                  side={side}
                  focusSkill={sessionAssessments[0]?.skill}
                  topicBrief={motionTopicBrief}
                  resources={motionResources}
                  loading={motionResourcesLoading}
                  error={motionResourcesError}
                  onFetchResources={() =>
                    fetchMotionResources(selectedMotionText, side, sessionAssessments[0]?.skill)
                  }
                  compactHeaderTitle="Deepen This Motion: Related News Journals, Reads, Videos, Podcasts & Tools"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-6 mt-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setStage('motion');
                    setActiveSessionId(null);
                    setActiveSessionStatus(null);
                    setArgumentsList([{ id: 'arg-1', claim: '', explanation: '', evidence: '' }]);
                    setSpeechTranscript('');
                    setSpeechElapsedSec(0);
                    setRecordingBlobUrl(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[40px]"
                >
                  Practice another motion
                </button>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('roadmap')}
                    className="px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer min-h-[40px]"
                  >
                    Open personalized roadmap
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('profile')}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[40px]"
                  >
                    View skill profile
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* STAGE 5: TARGETED EXERCISE */}
        {stage === 'exercise' && activeExercise && (
          <motion.div
            key="stage-exercise"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="pb-4 border-b border-slate-100">
              <p className="text-xs text-slate-500 mb-1">
                {EXERCISE_LABELS[activeExercise.exerciseType]} · Unseen Practice Topic
              </p>
              <h1 className="text-xl font-bold text-slate-900">{activeExercise.topic}</h1>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <p className="text-xs font-medium text-slate-500">Flawed / incomplete claim:</p>
              <p className="text-sm font-medium text-slate-900">
                &ldquo;{activeExercise.sampleClaim}&rdquo;
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-800 leading-relaxed mb-3">
                {activeExercise.promptText}
              </p>
              <label
                htmlFor="exercise-answer"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Your response
              </label>
              <textarea
                id="exercise-answer"
                rows={4}
                maxLength={1500}
                disabled={Boolean(exerciseResult)}
                placeholder="Write the explicit causal link or missing evidence step…"
                value={exerciseAnswer}
                onChange={(e) => setExerciseAnswer(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:bg-slate-100"
              />
            </div>

            {!exerciseResult ? (
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStage('diagnosis')}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  ← Back to diagnosis
                </button>
                <button
                  type="button"
                  disabled={Boolean(loadingStageText)}
                  onClick={handleSubmitExerciseAnswer}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 cursor-pointer min-h-[44px]"
                >
                  Check exercise response
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="border-t border-slate-100 pt-5 space-y-4">
                <div
                  className={`border rounded-lg p-4 ${
                    exerciseResult.outcome === 'passed'
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-amber-200 bg-amber-50/50'
                  }`}
                >
                  <p
                    className={`text-sm font-semibold mb-1 ${
                      exerciseResult.outcome === 'passed'
                        ? 'text-emerald-900'
                        : 'text-amber-900'
                    }`}
                  >
                    {exerciseResult.outcome === 'passed'
                      ? 'Mechanism demonstrated'
                      : 'Needs another causal step'}
                  </p>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {exerciseResult.feedbackText}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setStage('motion');
                      setSessionType('retest');
                      setTargetSkill(activeExercise.skill);
                      const unseen =
                        CURATED_MOTIONS.find(
                          (m) => m.role === 'retest' && m.text !== selectedMotionText
                        ) || CURATED_MOTIONS[3];
                      setSelectedMotionId(unseen.id);
                      setSelectedMotionText(unseen.text);
                      setSelectedMotionSource(unseen.source);
                      setSelectedInfoslide('');
                      setActiveSessionId(null);
                      setArgumentsList([
                        { id: 'arg-1', claim: '', explanation: '', evidence: '' },
                      ]);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer min-h-[44px]"
                  >
                    Retest on an unseen motion
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('profile')}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[44px]"
                  >
                    View before/after &amp; profile
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('roadmap')}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer min-h-[44px]"
                  >
                    Open personalized roadmap
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
