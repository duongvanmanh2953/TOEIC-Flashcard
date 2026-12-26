import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TournamentCountdown, TournamentLobby, type BroadcastStatus } from '@vocabflow/shared/src/components/arena/TournamentLobby';
import { TikTokLiveView } from '../pages/games/arena/TikTokLiveView';

afterEach(cleanup);

const waitingRoom = { title: 'Thi từ vựng', code: 'EN-LIVE', onLeave: vi.fn(), onStart: vi.fn() };
const connectorForm = {
  channel: 'tenkenh', roomId: '', secret: '',
  onChannel: vi.fn(), onRoomId: vi.fn(), onSecret: vi.fn(), onSubmit: vi.fn(),
};

describe('TikTok tournament flow', () => {
  it('shows the waiting stage to viewers without host controls', () => {
    render(<TournamentLobby {...waitingRoom} status="DISCONNECTED" />);
    expect(screen.getByText('Đang chuẩn bị Live')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Kết nối TikTok' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bắt đầu Live' })).toBeNull();
  });

  it('offers start only after the connector reports a live connection', () => {
    const lobby = (status: BroadcastStatus) => <TournamentLobby {...waitingRoom} status={status} form={connectorForm} />;
    const { rerender } = render(lobby('DISCONNECTED'));
    expect(screen.getByRole('button', { name: 'Kết nối TikTok' })).toBeTruthy();
    for (const status of ['CONNECTING', 'WAITING_FOR_LIVE', 'ERROR', 'MOCK_ACTIVE'] as const) {
      rerender(lobby(status));
      expect(screen.queryByRole('button', { name: 'Bắt đầu Live' })).toBeNull();
    }
    rerender(lobby('CONNECTED'));
    expect(screen.getByRole('button', { name: 'Bắt đầu Live' })).toBeTruthy();
  });

  it('reports the server comment-check status', () => {
    const onTestComments = vi.fn();
    const lobby = (commentTestStatus: 'idle' | 'pending' | 'received') => (
      <TournamentLobby {...waitingRoom} status="CONNECTED" form={connectorForm}
        onTestComments={onTestComments} commentTestStatus={commentTestStatus} />
    );
    const { rerender } = render(lobby('idle'));
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra bình luận' }));
    expect(onTestComments).toHaveBeenCalledTimes(1);
    rerender(lobby('pending'));
    expect(screen.getByText(/Gửi một bình luận trên kênh TikTok/)).toBeTruthy();
    rerender(lobby('received'));
    expect(screen.getByText('Đã nhận bình luận mới.')).toBeTruthy();
  });

  it('waits for a server tick before showing a count or GO', () => {
    const { rerender } = render(<TournamentCountdown title="Thi từ vựng" live seconds={null} />);
    expect(screen.queryByText('GO')).toBeNull();
    rerender(<TournamentCountdown title="Thi từ vựng" live seconds={3} />);
    expect(screen.getByText('3')).toBeTruthy();
    rerender(<TournamentCountdown title="Thi từ vựng" live seconds={0} />);
    expect(screen.getByText('GO')).toBeTruthy();
  });

  it('keeps answers passive and follows the server through reveal, chart and ranking', () => {
    const props = {
      currentRound: 1, totalRounds: 3, question: { id: 'office', prompt: 'Choose the word.', options: ['Schedule', 'Receipt', 'Arrival', 'Journey'] },
      duration: 20, participants: [], comments: [], votes: { A: 3, C: 1 }, winners: [],
      paused: false, onLeaveRoom: vi.fn(),
    };
    const { container, rerender } = render(<TikTokLiveView {...props} seconds={6} resultSeconds={null} />);
    const activity = screen.getByRole('complementary', { name: 'Hoạt động TikTok Live' });
    expect(activity.textContent).toContain('Bình luận TikTok');
    expect(container.querySelectorAll('.arena-choices > li')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /Schedule/ })).toBeNull();
    rerender(<TikTokLiveView {...props} seconds={0} resultSeconds={null} />);
    expect(activity.textContent).toContain('Bình luận TikTok');
    expect(screen.getByRole('list', { name: 'Tỷ lệ đáp án' })).toBeTruthy();

    rerender(<TikTokLiveView {...props} seconds={0} resultSeconds={5} displayPhase="reveal" correctOptionIndex={0} />);
    expect(activity.textContent).toContain('Bình luận TikTok');
    expect(screen.getByText(/A\. Schedule/)).toBeTruthy();

    rerender(<TikTokLiveView {...props} seconds={0} resultSeconds={4} displayPhase="chart" correctOptionIndex={0} />);
    expect(screen.getByRole('list', { name: 'Tỷ lệ đáp án' }).querySelectorAll('li')).toHaveLength(4);
    expect(screen.getByText('75%')).toBeTruthy();

    rerender(<TikTokLiveView {...props} seconds={0} resultSeconds={5} displayPhase="ranking" />);
    expect(screen.getByRole('heading', { name: 'Top 10 tích lũy' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Top phản xạ' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Top 3 được cộng điểm' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Tỷ lệ đáp án' })).toBeTruthy();
  });
  it('uses the hall of fame podium with avatars and awarded points after every round, including round ten', () => {
    const participants = [1, 2, 3].map(rank => ({ userId: `p${rank}`, username: `p${rank}`, rank,
      displayName: `Người chơi ${rank}`, score: 1000 - rank * 10, avatar: `/avatar-${rank}.png` }));
    const props = { totalRounds: 10, question: { id: 'q', prompt: 'Choose a word.', options: ['One', 'Two'] },
      duration: 20, seconds: 0, resultSeconds: 5, participants, comments: [], votes: {}, winners: participants.map(player => ({ commenterId: player.userId, displayName: player.displayName, avatarUrl: player.avatar, rank: player.rank, points: 40 - player.rank * 10, answer: 'A' })),
      paused: false, onLeaveRoom: vi.fn(), displayPhase: 'ranking' as const };
    const { rerender } = render(<TikTokLiveView {...props} currentRound={1} />);
    for (const round of [1, 10]) {
      rerender(<TikTokLiveView {...props} currentRound={round} />);
      const podium = screen.getByRole('list', { name: 'Top 3 được cộng điểm' });
      expect(podium.querySelectorAll('li')).toHaveLength(3);
      expect(podium.querySelector('img')?.getAttribute('src')).toBe('/avatar-1.png');
      expect(podium.textContent).toContain('+30 điểm');
      expect(screen.getByRole('heading', { name: 'Top 10 tích lũy' })).toBeTruthy();
    }
  });

});
