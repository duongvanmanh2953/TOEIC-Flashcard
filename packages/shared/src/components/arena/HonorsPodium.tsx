import React, { type ReactNode } from 'react';
import { UserAvatar } from './UserAvatar';
import './honors-room.css';

interface PodiumPlayer {
  rank: number;
  displayName: string;
  avatar?: string | null;
  gender?: 'male' | 'female' | null;
}

const places = [
  { rank: 1, label: 'Quán quân' },
  { rank: 2, label: 'Huy chương bạc' },
  { rank: 3, label: 'Huy chương đồng' },
];

export function HonorsPodium<T extends PodiumPlayer>({
  players, scoreLabel, label, renderFlag, renderScore,
}: {
  players: T[];
  scoreLabel: (player: T) => string;
  label: string;
  renderFlag?: (player: T) => ReactNode;
  renderScore?: (player: T) => ReactNode;
}) {
  return (
    <div className="honors-podium-stage award-stage">
      <img className="honors-podium-art" src="/assets/games/awards/podium-avatar-slots.png" alt="" aria-hidden="true" />
      <ol className="award-places" aria-label={label}>
        {places.map(({ rank, label: placeLabel }) => {
          const player = players.find(entry => entry.rank === rank);
          return (
            <li key={rank} data-place={rank}>
              {player ? (
                <>
                  <div className="honors-podium-player-avatar">
                    <UserAvatar src={player.avatar} name={player.displayName} gender={player.avatar ? undefined : player.gender} ageGroup="adult" size="md" />
                    {renderFlag?.(player)}
                  </div>
                  <div className="award-caption">
                    <strong className="honors-name" title={player.displayName}>{player.displayName}</strong>
                    <span className="honors-score">{renderScore ? renderScore(player) : scoreLabel(player)}</span>
                  </div>
                </>
              ) : <span className="award-caption">Chưa có kết quả</span>}
              <span className="sr-only">{placeLabel}, hạng {rank}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
