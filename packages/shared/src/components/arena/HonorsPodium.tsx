import React, { type ReactNode } from 'react';
import { Medal } from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { ArenaTrophyArtwork } from './ArenaTrophyArtwork';
import { ChampionshipCup } from './ChampionshipCup';
import './honors-room.css';

interface PodiumPlayer {
  rank: number;
  displayName: string;
  avatar?: string | null;
}

const places = [
  { rank: 1, label: 'Quán quân' },
  { rank: 2, label: 'Huy chương bạc' },
  { rank: 3, label: 'Huy chương đồng' },
];

export function HonorsPodium<T extends PodiumPlayer>({
  players, scoreLabel, label, renderFlag, renderScore, showTrophy = true,
}: {
  players: T[];
  scoreLabel: (player: T) => string;
  label: string;
  renderFlag?: (player: T) => ReactNode;
  renderScore?: (player: T) => ReactNode;
  showTrophy?: boolean;
}) {
  return (
    <ol className="honors-podium" aria-label={label}>
      {places.map(({ rank, label }) => {
        const player = players.find(entry => entry.rank === rank);
        return (
          <li key={rank} data-place={rank}>
            {rank === 1 && showTrophy ? (
              <span className="honors-trophy" aria-hidden="true"><img src="/assets/games/championship-trophy.png?v=20261209" alt="" /><ChampionshipCup tier="gold" size={34} className="honors-cup-overlay" /></span>
            ) : <Medal className="honors-medal" aria-hidden="true" />}
            <div className="honors-place-label">{label}</div>
            {player ? (
              <>
                <div className="honors-portrait">
                  <UserAvatar src={player.avatar} name={player.displayName} size={rank === 1 ? "xl" : "lg"} />
                  {renderFlag?.(player)}
                </div>
                <strong className="honors-name" title={player.displayName}>{player.displayName}</strong>
                <span className="honors-score">{renderScore ? renderScore(player) : scoreLabel(player)}</span>
              </>
            ) : <span className="honors-vacant">Chưa có kết quả</span>}
            <span className="honors-plinth" aria-label={`Hạng ${rank}`}>{rank}</span>
          </li>
        );
      })}
    </ol>
  );
}
