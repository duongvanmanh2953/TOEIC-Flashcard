import React from 'react';

const trophyArtwork = '/assets/games/championship-trophy.png?v=20261209';

interface ArenaTrophyArtworkProps {
  size?: number;
  className?: string;
}

export const ArenaTrophyArtwork: React.FC<ArenaTrophyArtworkProps> = ({
  size = 140,
  className = '',
}) => (
  <img
    src={trophyArtwork}
    className={`inline-block select-none object-contain ${className}`}
    width={size}
    height={size}
    alt=""
    decoding="async"
  />
);
