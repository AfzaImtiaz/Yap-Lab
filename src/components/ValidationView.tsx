import React, { useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { GOLD_SET_ITEMS } from '../data/motionsAndGoldSet.ts';
import { safePostJson } from '../lib/safeFetch.ts';

interface LiveResult {
  id: string;
  humanLabel: string;
  predictedLabel: string;
  agrees: boolean;
}

const LABEL_NAMES: Record<string, string> = {
  missing_warrant: 'Missing warrant',
  correlation_as_causation: 'Correlation as causation',
  unsupported_claim: 'Unsupported claim',
  rebuttal_misdirected: 'Misdirected rebuttal',
  no_clear_weakness: 'No clear weakness',
};

export function ValidationView() {
  const [liveResults, setLiveResults] = useState<LiveResult[] | null>(null);
  const [promptVersion, setPromptVersion] = useState<string>('v1.2');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const baselineAgreed = GOLD_SET_ITEMS.filter(
    (item) => item.humanLabel === item.baselineAiLabel
  ).length;
  const baselinePct = Math.round((baselineAgreed / GOLD_SET_ITEMS.length) * 100);

  async function handleRunLiveValidation() {
    setRunning(true);
    setError('');
    try {
      const data = await safePostJson<{
        results?: LiveResult[];
        promptVersion?: string;
      }>('/api/validation/run', undefined, 'Live validation check failed.');
      setLiveResults(data.results || []);
      if (data.promptVersion) setPromptVersion(data.promptVersion);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run validation check.');
    } finally {
      setRunning(false);
    }
  }

  const liveMap = new Map((liveResults || []).map((r) => [r.id, r]));
  const liveAgreed = liveResults ? liveResults.filter((r) => r.agrees).length : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500 mb-1">
            Honest Benchmark · 20 Hand-Labelled Excerpts · Prompt {promptVersion}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Gold-Set Evaluator Validation
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            YapLab checks its AI rubric against 20 hand-labelled student answers and reports
            agreement honestly—even when sample size is small—alongside a contest option on
            every finding.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={handleRunLiveValidation}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
        >
          <Play className="w-4 h-4" />
          {running ? 'Running live check…' : 'Run live evaluator check (6 items)'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Agreement Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">Gold-set sample size</p>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {GOLD_SET_ITEMS.length} items
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">Baseline AI vs. human agreement</p>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {baselinePct}% ({baselineAgreed}/{GOLD_SET_ITEMS.length})
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">Live sample check</p>
          <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {liveResults && liveAgreed !== null
              ? `${Math.round((liveAgreed / liveResults.length) * 100)}% (${liveAgreed}/${liveResults.length})`
              : 'Not run yet'}
          </p>
        </div>
      </div>

      {/* Gold Set Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <th className="py-3 px-4 font-semibold">ID</th>
                <th className="py-3 px-4 font-semibold">Student Excerpt</th>
                <th className="py-3 px-4 font-semibold">Human Label</th>
                <th className="py-3 px-4 font-semibold">AI Label</th>
                <th className="py-3 px-4 font-semibold">Agreement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {GOLD_SET_ITEMS.map((item) => {
                const live = liveMap.get(item.id);
                const aiLabel = live ? live.predictedLabel : item.baselineAiLabel;
                const agrees = live ? live.agrees : item.humanLabel === item.baselineAiLabel;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="text-xs text-slate-500 mb-1">{item.motion}</p>
                      <p className="text-sm text-slate-900">&ldquo;{item.responseExcerpt}&rdquo;</p>
                      <p className="text-xs text-slate-500 mt-1">{item.labellerNote}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-slate-800">
                      {LABEL_NAMES[item.humanLabel] || item.humanLabel}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-slate-800">
                      {LABEL_NAMES[aiLabel] || aiLabel}
                      {live && (
                        <span className="ml-1.5 text-indigo-600 font-normal">(Live)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {agrees ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Agrees
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                          <XCircle className="w-3.5 h-3.5" />
                          Disagrees
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
