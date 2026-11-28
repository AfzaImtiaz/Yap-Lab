import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  MinusCircle,
  TrendingUp,
} from 'lucide-react';
import type { ConfidenceLevel, SeverityLevel, SkillStatus } from '../types/thinklab.ts';

export function SkillStatusLabel({ status }: { status: SkillStatus }) {
  switch (status) {
    case 'resolved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Resolved
        </span>
      );
    case 'improving':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 whitespace-nowrap shrink-0">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          Improving
        </span>
      );
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Confirmed
        </span>
      );
    case 'suspected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap shrink-0">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          Suspected
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
          <MinusCircle className="w-3.5 h-3.5 shrink-0" />
          Not assessed
        </span>
      );
  }
}

export function SeverityLabel({ severity }: { severity: SeverityLevel }) {
  if (severity === 'high') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" />
        High severity
      </span>
    );
  }
  if (severity === 'moderate') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5" />
        Moderate severity
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5" />
      Low severity
    </span>
  );
}

export function ConfidenceLabel({ confidence }: { confidence: ConfidenceLevel }) {
  const label =
    confidence === 'high'
      ? 'High confidence'
      : confidence === 'medium'
        ? 'Medium confidence'
        : 'Low confidence';

  return (
    <span
      title="Categorical AI estimate based on quoted text — not a calibrated probability."
      className="text-xs font-medium text-slate-600 whitespace-nowrap"
    >
      {label}
    </span>
  );
}

export function DisputedLabel() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 whitespace-nowrap">
      <Flag className="w-3.5 h-3.5" />
      Disputed
    </span>
  );
}
