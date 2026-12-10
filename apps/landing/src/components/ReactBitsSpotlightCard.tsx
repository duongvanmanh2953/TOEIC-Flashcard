import React, { useRef } from 'react';
import './react-bits-spotlight.css';

interface SpotlightCardProps extends React.PropsWithChildren {
  className?: string;
  spotlightColor?: string;
}

// Adapted from React Bits' SpotlightCard (David Haz): https://reactbits.dev/components/spotlight-card
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  spotlightColor = 'rgba(255, 255, 255, 0.15)',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (event) => {
    const card = cardRef.current;
    if (!card || event.pointerType !== 'mouse') return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--spotlight-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--spotlight-y', `${event.clientY - bounds.top}px`);
    card.style.setProperty('--spotlight-color', spotlightColor);
  };

  return (
    <div ref={cardRef} onPointerMove={handlePointerMove} className={`rb-spotlight ${className}`}>
      {children}
    </div>
  );
};
