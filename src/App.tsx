/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { CURATED_MOTIONS } from './data/motionsAndGoldSet.ts';
import { auth, firebaseProjectId, googleProvider, testConnection } from './lib/firebase.ts';
import {
  deleteAllUserData,
  ensureUserProfile,
  replaceRoadmapItems,
  seedAliDemoJourney,
  subscribeUserWorkspace,
  updateUserProfile,
} from './lib/firestoreService.ts';
import { safePostJson } from './lib/safeFetch.ts';
import type {
  Assessment,
  DebateSession,
  ExerciseRecord,
  MotionSource,
  RoadmapItem,
  SkillKey,
  SkillProfile,
  UserProfile,
} from './types/thinklab.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { TopBar, type NavTab } from './components/TopBar.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import {
  DebateLabView,
  type DebateLaunchRequest,
} from './components/DebateLabView.tsx';
import { RoadmapView } from './components/RoadmapView.tsx';
import { SkillProfileView } from './components/SkillProfileView.tsx';
import { ValidationView } from './components/ValidationView.tsx';
import { ProfileModal } from './components/ProfileModal.tsx';

function YapLabWorkspace() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<DebateSession[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [exercises, setExercises] = useState<ExerciseRecord[]>([]);
  const [skillProfiles, setSkillProfiles] = useState<SkillProfile[]>([]);
  const [roadmapItems, setRoadmapItems] = useState<RoadmapItem[]>([]);
  const [motionSources, setMotionSources] = useState<MotionSource[]>([]);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [launchRequest, setLaunchRequest] = useState<DebateLaunchRequest | null>(null);

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    let unsubWorkspace: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }

      setAuthUser(user);
      if (!user) {
        setProfile(null);
        setSessions([]);
        setAssessments([]);
        setExercises([]);
        setSkillProfiles([]);
        setRoadmapItems([]);
        setMotionSources([]);
        setAuthLoading(false);
        return;
      }

      try {
        const userProfile = await ensureUserProfile(user);
        setProfile(userProfile);
        unsubWorkspace = subscribeUserWorkspace(user.uid, {
          onSessions: setSessions,
          onAssessments: setAssessments,
          onExercises: setExercises,
          onSkillProfiles: setSkillProfiles,
          onRoadmap: setRoadmapItems,
          onMotionSources: setMotionSources,
        });
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to load workspace profile.'
        );
      } finally {
        setAuthLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubWorkspace) unsubWorkspace();
    };
  }, []);

  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  async function handleSignIn() {
    setAuthError('');
    setUnauthorizedDomain(null);
    setCopiedDomain(false);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof (err as { code?: unknown })?.code === 'string'
          ? (err as { code: string }).code
          : '';
      const rawMessage = err instanceof Error ? err.message : '';
      if (
        code === 'auth/unauthorized-domain' ||
        rawMessage.includes('auth/unauthorized-domain')
      ) {
        const host =
          typeof window !== 'undefined' && window.location.hostname
            ? window.location.hostname
            : 'your deployed domain';
        setUnauthorizedDomain(host);
        setAuthError(
          `This deployed domain (${host}) is not yet in Firebase Authentication's Authorized Domains list.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and click Sign in again.'
        );
      } else {
        setAuthError(
          rawMessage || 'Sign-in was cancelled or failed.'
        );
      }
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setActiveTab('overview');
  }

  function handleLaunchSession(opts: {
    motionText?: string;
    motionSource?: string;
    sessionType?: 'training' | 'retest';
    targetSkill?: SkillKey;
  }) {
    setLaunchRequest({
      ...opts,
      nonce: Date.now(),
    });
    setActiveTab('debate');
  }

  async function handleGenerateRoadmap(focusSkillOverride?: SkillKey) {
    if (!profile) return;
    const skillSummary = (
      ['reasoning', 'causal_reasoning', 'evidence', 'rebuttal'] as SkillKey[]
    ).map((sk) => {
      const found = skillProfiles.find((sp) => sp.skill === sk);
      return {
        skill: sk,
        status: found?.status || ('not_assessed' as const),
        observationCount: found?.observationCount || 0,
      };
    });

    const recentFindings = assessments
      .filter((a) => !a.isDisputed)
      .slice(0, 6)
      .map((a) => ({
        weaknessLabel: a.weaknessLabel,
        motionText: a.motionText.slice(0, 280),
        explanation: a.explanation.slice(0, 380),
      }));

    const availableMotions = [
      ...motionSources.flatMap((ms) => ms.motions),
      ...CURATED_MOTIONS.map((m) => m.text),
    ].slice(0, 18);

    const data = await safePostJson<{ items?: Array<Omit<RoadmapItem, 'id' | 'userId' | 'order' | 'status' | 'createdAt' | 'updatedAt' | 'completedResourceIds'>> }>(
      '/api/roadmap/generate',
      {
        displayName: profile.displayName,
        experienceLevel: profile.experienceLevel,
        goal: profile.goal,
        focusSkillOverride,
        skillSummary,
        recentFindings,
        availableMotions,
      },
      'Unable to generate personalized roadmap.'
    );

    await replaceRoadmapItems(profile.uid, roadmapItems, data.items || []);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isSignedIn={Boolean(authUser)}
        onPrimaryAction={() => {
          if (!authUser) {
            handleSignIn();
          } else {
            handleLaunchSession({ sessionType: 'training' });
          }
        }}
      />

      {authError && (
        <div
          role="alert"
          className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4"
        >
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-900 space-y-2">
            <p className="font-medium">{authError}</p>
            {unauthorizedDomain && (
              <div className="text-xs text-red-800 space-y-2 pt-1 border-t border-red-200/80">
                <p>
                  To enable Google Sign-In on this deployed URL, open{' '}
                  <span className="font-semibold">
                    Firebase Console → Authentication → Settings → Authorized domains
                  </span>{' '}
                  and add:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="px-2 py-1 bg-white border border-red-200 rounded font-mono text-xs text-slate-900 select-all">
                    {unauthorizedDomain}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(unauthorizedDomain);
                      setCopiedDomain(true);
                    }}
                    className="px-2.5 py-1 bg-white border border-red-300 rounded font-medium text-red-900 hover:bg-red-100 cursor-pointer"
                  >
                    {copiedDomain ? 'Copied' : 'Copy domain'}
                  </button>
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 bg-red-900 text-white rounded font-medium hover:bg-red-800"
                  >
                    Open Firebase Authorized Domains
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'overview' && (
          <OverviewView
            isSignedIn={Boolean(authUser)}
            authLoading={authLoading}
            profile={profile}
            sessions={sessions}
            assessments={assessments}
            skillProfiles={skillProfiles}
            roadmapItems={roadmapItems}
            motionSources={motionSources}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenProfileModal={() => setShowProfileModal(true)}
            onLoadAliDemo={async () => {
              if (authUser) {
                await seedAliDemoJourney(authUser);
              }
            }}
            onNavigate={setActiveTab}
            onLaunchSession={handleLaunchSession}
          />
        )}

        {activeTab === 'debate' && (
          <DebateLabView
            isSignedIn={Boolean(authUser)}
            profile={profile}
            sessions={sessions}
            assessments={assessments}
            exercises={exercises}
            motionSources={motionSources}
            launchRequest={launchRequest}
            onSignIn={handleSignIn}
            onNavigate={setActiveTab}
            onRefreshRoadmap={handleGenerateRoadmap}
          />
        )}

        {activeTab === 'roadmap' && (
          <RoadmapView
            isSignedIn={Boolean(authUser)}
            profile={profile}
            skillProfiles={skillProfiles}
            roadmapItems={roadmapItems}
            onSignIn={handleSignIn}
            onGenerateRoadmap={handleGenerateRoadmap}
            onLaunchSession={handleLaunchSession}
          />
        )}

        {activeTab === 'profile' && (
          <SkillProfileView
            isSignedIn={Boolean(authUser)}
            profile={profile}
            sessions={sessions}
            assessments={assessments}
            exercises={exercises}
            skillProfiles={skillProfiles}
            onSignIn={handleSignIn}
            onLaunchRetest={(skill) =>
              handleLaunchSession({ sessionType: 'retest', targetSkill: skill })
            }
          />
        )}

        {activeTab === 'validation' && <ValidationView />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span>YapLab · Longitudinal Debate Reasoning Coach</span>
          <span>
            YapLab estimates reasoning skills using an AI rubric validated against a
            20-item hand-labelled sample. Every finding quotes your text verbatim and can
            be contested.
          </span>
        </div>
      </footer>

      {showProfileModal && profile && (
        <ProfileModal
          profile={profile}
          onClose={() => setShowProfileModal(false)}
          onSave={async (updates) => {
            await updateUserProfile(profile.uid, updates);
            setProfile((prev) =>
              prev ? { ...prev, ...updates, updatedAt: Date.now() } : prev
            );
          }}
          onDeleteAllData={async () => {
            await deleteAllUserData(profile.uid);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <YapLabWorkspace />
      </MotionConfig>
    </ErrorBoundary>
  );
}
