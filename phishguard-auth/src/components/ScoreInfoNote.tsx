import { Info } from 'lucide-react';

export default function ScoreInfoNote({ variant = 'full' }: { variant?: 'full' | 'short' }) {
  return (
    <div className="flex items-start gap-2 p-3 bg-slate-900/50 border border-slate-800 rounded-lg">
      <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
      <p className="text-xs text-slate-500 leading-relaxed">
        {variant === 'full' ? (
          <>
            <strong className="text-slate-400">How this score is calculated:</strong> Rule-based analysis of weighted indicators (urgency language, credential requests, link/URL features, attachments, and file-specific signals such as macros or embedded scripts). Score 0-100: Low 0-29, Medium 30-59, High 60+. This is a prototype; machine-learning detection will be added in future versions.
          </>
        ) : (
          <>
            Risk levels are based on rule-based indicators (prototype). AI/ML-based detection is planned for future versions.
          </>
        )}
      </p>
    </div>
  );
}

// Compact version (agar kahin use ho raha hai toh)
export function ScoreInfoNoteCompact() {
  return (
    <p className="text-xs text-slate-500 italic">
      Risk levels are based on rule-based indicators (prototype). AI/ML-based detection is planned for future versions.
    </p>
  );
}