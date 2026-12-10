import React, { useMemo } from 'react';
import { Check, Circle, Minus, X } from 'lucide-react';
import './battle-question-map.css';

export interface QuestionMapItem {
  round: number;
  part?: string | number;
  prompt?: string;
  isCorrect?: boolean;
  skipped?: boolean;
  selectedText?: string;
  selectedOptionIndex?: number | null;
  scoreEarned?: number;
}

export interface BattleQuestionMapProps {
  totalRounds: number;
  currentRound?: number;
  history?: QuestionMapItem[];
  parts?: QuestionMapItem[];
  selectedRound?: number;
  onSelectRound?: (round: number) => void;
  interactive?: boolean;
  className?: string;
  compact?: boolean;
}

const EMPTY: QuestionMapItem[] = [];
const markers = {
  unanswered: { label: 'Chưa trả lời', Icon: Minus },
  correct: { label: 'Đúng', Icon: Check },
  wrong: { label: 'Sai', Icon: X },
  current: { label: 'Đang xem', Icon: Circle },
};

export function BattleQuestionMap({
  totalRounds, currentRound, history = EMPTY, parts = EMPTY, selectedRound, onSelectRound,
  interactive = false, className = '', compact = false,
}: BattleQuestionMapProps) {
  const byRound = useMemo(() => new Map(history.map(item => [item.round, item])), [history]);
  const groups = useMemo(() => {
    const metadata = new Map([...history, ...parts].filter(item => item.part != null && item.part !== '').map(item => [item.round, item.part]));
    const next = new Map<string, number[]>();
    for (let round = 1; round <= totalRounds; round++) {
      const part = metadata.get(round);
      const label = part == null ? 'Câu hỏi' : /^part\b|^phần\b/i.test(String(part)) ? String(part) : `Part ${part}`;
      const group = next.get(label);
      if (group) group.push(round);
      else next.set(label, [round]);
    }
    return Array.from(next);
  }, [totalRounds, parts, history]);

  return (
    <div className={`battle-question-map ${className}`} data-compact={compact}>
      <div className="battle-question-groups" tabIndex={0} aria-label="Danh sách câu hỏi" role="region">
        {groups.map(([part, rounds]) => (
          <section key={part}>
            <h3>{part}<small>{rounds.length} câu</small></h3>
            <ol>
              {rounds.map(round => {
                const item = byRound.get(round);
                const active = round === selectedRound || round === currentRound;
                const state = item?.skipped ? 'unanswered' : item?.isCorrect === true ? 'correct' : item?.isCorrect === false ? 'wrong' : 'unanswered';
                const Marker = markers[state].Icon;
                const label = `Câu ${round} · ${markers[state].label}${active ? ' · Đang xem' : ''}`;
                const content = <><b>{String(round).padStart(2, '0')}</b><Marker size={11} aria-hidden="true" /></>;
                return <li key={round} data-state={state} data-active={active}>
                  {interactive ? <button type="button" aria-label={label} aria-current={active ? 'step' : undefined} onClick={() => onSelectRound?.(round)}>{content}</button>
                    : <span aria-label={label} title={label} aria-current={active ? 'step' : undefined}>{content}</span>}
                </li>;
              })}
            </ol>
          </section>
        ))}
      </div>
      <div className="battle-question-legend">
        {Object.entries(markers).map(([state, { label, Icon }]) => <span key={state} data-state={state}><Icon size={12} aria-hidden="true" /> {label}</span>)}
      </div>
    </div>
  );
}
