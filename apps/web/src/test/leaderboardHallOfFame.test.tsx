// @vitest-environment happy-dom
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { LeaderboardPage } from '../pages/LeaderboardPage';
import { BrowserRouter } from 'react-router-dom';
import { I18nProvider } from '../i18n';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'u_test_1',
      displayName: 'Học Viên Thử Nghiệm',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=96',
    },
  }),
}));

vi.mock('../lib/api', () => ({
  default: {
    get: vi.fn((url: string) => {
      if (url.includes('/games/user-overview')) {
        return Promise.resolve({
          data: {
            lifetimePoints: 1250,
            weeklyPoints: 450,
            currentStreak: 5,
            matchesPlayed: 14,
            englishLevel: 'B2',
          },
        });
      }
      if (url.includes('/games/leaderboard')) {
        return Promise.resolve({
          data: {
            items: [
              {
                rank: 1,
                userId: 'p1',
                displayName: 'Quán Quân 1',
                score: 3000,
                countryCode: 'VN',
              },
            ],
            currentUserRank: { rank: 12, score: 620 },
          },
        });
      }
      return Promise.resolve({ data: [] });
    }),
  },
}));

describe('LeaderboardPage — Bảng Vàng', () => {
  it('shows the standings and leaves unearned podium places vacant', async () => {
    render(
      <I18nProvider>
        <BrowserRouter>
          <LeaderboardPage />
        </BrowserRouter>
      </I18nProvider>
    );

    expect(screen.getByRole('heading', { name: 'Bảng Vàng', level: 1 })).toBeDefined();

    const podium = await screen.findByRole('list', { name: 'Top 3 Đấu trường PvP' });
    expect(within(podium).getByText('Quán Quân 1')).toBeDefined();
    expect(within(podium).getAllByText('Chưa có kết quả')).toHaveLength(2);

    const standings = screen.getByRole('table');
    expect(within(standings).getAllByRole('rowheader')).toHaveLength(1);
    expect(within(standings).getByRole('rowheader', { name: /Quán Quân 1/ })).toBeDefined();
    expect(screen.getByText('#12')).toBeDefined();
  });
});
