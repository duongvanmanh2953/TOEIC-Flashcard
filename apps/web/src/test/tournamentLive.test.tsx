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

  it('reports whether a real comment arrives during the connection check', () => {
    const { rerender } = render(<TournamentLobby {...waitingRoom} status="CONNECTED" commentCount={0} form={connectorForm} />);
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra bình luận' }));
    expect(screen.getByText(/Đang nghe thử bình luận/)).toBeTruthy();
    rerender(<TournamentLobby {...waitingRoom} status="CONNECTED" commentCount={1} form={connectorForm} />);
    expect(screen.getByText(/Đã nhận được bình luận Live/)).toBeTruthy();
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
    expect(screen.queryByRole('list', { name: 'Tỷ lệ đáp án' })).toBeNull();

    rerender(<TikTokLiveView {...props} seconds={0} resultSeconds={5} displayPhase="reveal" correctOptionIndex={0} />);
    expect(activity.textContent).toContain('Top 3 phản xạ câu này');
    expect(screen.getByText(/A\. Schedule/)).toBeTruthy();

    rerender(<TikTokLiveView {...props} seconds={0} resultSeconds={4} displayPhase="chart" correctOptionIndex={0} />);
    expect(screen.getByRole('list', { name: 'Tỷ lệ đáp án' }).querySelectorAll('li')).toHaveLength(4);
    expect(screen.getByText('75%')).toBeTruthy();

    rerender(<TikTokLiveView {...props} seconds={0} resultSeconds={5} displayPhase="ranking" />);
    expect(screen.getByRole('heading', { name: 'Top 10 TikTok Live' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Tỷ lệ đáp án' })).toBeNull();
  });
});
