import { Info } from 'lucide-react';

export const RISK_THRESHOLDS = {
  LOW_MAX: 29,
  MEDIUM_MAX: 59,
  HIGH_MIN: 60,
};

export function ScoreInfoNote() {
  return (
    <div className="flex items-start gap-2 mt-2 text-xs text-slate-500">
      <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-500" />
      <p className="leading-relaxed">
        <span className="text-slate-400 font-medium">How this score is calculated:</span>{' '}
        Rule-based analysis of weighted indicators (urgency language, credential requests,
        link/URL features, attachments, and file-specific signals such as macros or embedded
        scripts). Score 0-100: Low 0-{RISK_THRESHOLDS.LOW_MAX}, Medium{' '}
        {RISK_THRESHOLDS.LOW_MAX + 1}-{RISK_THRESHOLDS.MEDIUM_MAX}, High{' '}
        {RISK_THRESHOLDS.HIGH_MIN}+. This is a prototype; machine-learning detection will be
        added in future versions.
      </p>
    </div>
  );
}

export function ScoreInfoNoteCompact() {
  return (
    <div className="flex items-center gap-2 text-xs text-slate-500">
      <Info className="h-3.5 w-3.5 shrink-0" />
      <p>
        Risk levels are based on rule-based indicators (prototype). AI/ML-based detection is
        planned for future versions.
      </p>
    </div>
  );
}