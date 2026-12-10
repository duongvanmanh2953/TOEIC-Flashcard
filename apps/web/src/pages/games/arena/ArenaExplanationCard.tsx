import React from 'react';
import { CheckCircle2, Lightbulb } from 'lucide-react';

export interface ArenaExplanationCardProps {
  correctLetter?: string;
  correctText?: string;
  explanation?: string;
  className?: string;
}

export const ArenaExplanationCard: React.FC<ArenaExplanationCardProps> = ({
  correctLetter,
  correctText,
  explanation,
  className = '',
}) => {
  return (
    <section className={`arena-reveal-card ${className}`} aria-label="Đáp án và lời giải">
      {(correctText || correctLetter) && (
        <h4><CheckCircle2 size={18} aria-hidden="true" /> Đáp án đúng
          <strong>{correctLetter ? `${correctLetter}. ` : ''}{correctText}</strong>
        </h4>
      )}
      {explanation?.trim() && (
        <p><Lightbulb size={16} aria-hidden="true" /> {explanation}</p>
      )}
    </section>
  );
};
