import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { ExperienceLevel, UserProfile } from '../types/thinklab.ts';

interface ProfileModalProps {
  profile: UserProfile;
  onClose: () => void;
  onSave: (updates: {
    displayName: string;
    experienceLevel: ExperienceLevel;
    goal: string;
  }) => Promise<void>;
  onDeleteAllData: () => Promise<void>;
}

export function ProfileModal({
  profile,
  onClose,
  onSave,
  onDeleteAllData,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile.experienceLevel
  );
  const [goal, setGoal] = useState(profile.goal);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        displayName: displayName.trim(),
        experienceLevel,
        goal: goal.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setSaving(true);
    setError('');
    try {
      await onDeleteAllData();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete workspace data.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 id="profile-modal-title" className="text-lg font-semibold text-slate-900">
            Debater Profile & Privacy
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label
              htmlFor="profile-level"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Experience level
            </label>
            <select
              id="profile-level"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
            >
              <option value="beginner">Beginner (0–6 months)</option>
              <option value="intermediate">Intermediate (Club / Novice rounds)</option>
              <option value="competitive">Competitive (Inter-varsity / Open)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="profile-goal"
              className="block text-sm font-medium text-slate-800 mb-1"
            >
              Training focus goal
            </label>
            <textarea
              id="profile-goal"
              rows={3}
              maxLength={300}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {goal.length} / 300 characters
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-600 leading-relaxed">
            Your submitted arguments, challenges, and assessments are saved to your private
            account and sent to the Gemini AI coach for reasoning diagnosis. Findings are
            AI-assisted estimates and can be contested anytime.
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700 font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800 py-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete my data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDelete}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer"
                >
                  Confirm wipe
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save profile'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
