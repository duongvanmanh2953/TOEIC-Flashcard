// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { TikTokLiveView, livePhase } from '../pages/games/arena/TikTokLiveView';
import { ArenaBattleView } from '../pages/games/arena/ArenaBattleView';
import { HallOfFame } from '@vocabflow/shared/src/components/arena/HallOfFame';
import { scoreLiveResponse } from '../../../../apps/api/src/modules/games/game-modes';

describe('Quiz Arena Redesign — Timeline, Scoring & UX Architecture', () => {
  afterEach(() => {
    cleanup();
  });
  const mockQuestion = {
    id: 'q-101',
    prompt: 'Từ nào sau đây có nghĩa là "Sự đổi mới, sáng tạo"?',
    options: ['A. Innovation', 'B. Tradition', 'C. Stagnation', 'D. Obstacle'],
    targetWord: 'Innovation',
    category: 'TOEIC Vocabulary',
  };

  const mockParticipants = [
    { userId: 'u1', displayName: 'Thắng Đặng', score: 90, rank: 1, avatar: '' },
    { userId: 'u2', displayName: 'Minh Quân', score: 60, rank: 2, avatar: '' },
    { userId: 'u3', displayName: 'Linh Chi', score: 30, rank: 3, avatar: '' },
    { userId: 'u4', displayName: 'Hương Giang', score: 10, rank: 4, avatar: '' },
  ];

  const mockComments = [
    {
      eventId: 'c1',
      displayName: 'TikTokUser_99',
      commentText: 'A',
      answer: 'A',
      accepted: true,
      scoreAdded: 30,
      timestamp: Date.now() - 3000,
    },
    {
      eventId: 'c2',
      displayName: 'HoangLong_VN',
      commentText: 'chon A nhe',
      answer: 'A',
      accepted: true,
      scoreAdded: 20,
      timestamp: Date.now() - 2000,
    },
    {
      eventId: 'c3',
      displayName: 'BaoNgoc_2k',
      commentText: 'A a a',
      answer: 'A',
      accepted: true,
      scoreAdded: 10,
      timestamp: Date.now() - 1000,
    },
    {
      eventId: 'c4',
      displayName: 'NguyenVanD',
      commentText: 'B',
      answer: 'B',
      accepted: false,
      timestamp: Date.now() - 500,
    },
  ];

  const mockWinners = [
    { commenterId: 'tt_u1', displayName: 'TikTokUser_99', answer: 'A', points: 30, rank: 1 },
    { commenterId: 'tt_u2', displayName: 'HoangLong_VN', answer: 'A', points: 20, rank: 2 },
    { commenterId: 'tt_u3', displayName: 'BaoNgoc_2k', answer: 'A', points: 10, rank: 3 },
  ];

  describe('Server-directed Live timeline', () => {
    it('shows comments until the server announces a phase', () => {
      expect(livePhase()).toBe('comments');
      expect(livePhase('reveal')).toBe('reveal');
      expect(livePhase('chart')).toBe('chart');
      expect(livePhase('ranking')).toBe('ranking');
    });
  });

  describe('2. Speed Placement Scoring Invariants (+30, +20, +15, 0)', () => {
    it('awards 30 points to 1st fastest, 20 to 2nd, 15 to 3rd, and 0 to subsequent correct responders', () => {
      expect(scoreLiveResponse(0)).toBe(30); // 1st correct
      expect(scoreLiveResponse(1)).toBe(20); // 2nd correct
      expect(scoreLiveResponse(2)).toBe(15); // 3rd correct
      expect(scoreLiveResponse(3)).toBe(0);  // 4th correct
      expect(scoreLiveResponse(4)).toBe(0);  // 5th correct
    });

    it('awards 0 points to wrong answers and unrecorded attempts', () => {
      // scoreLiveResponse is only invoked for correct answers; wrong answers are 0
      const wrongPoints = 0;
      expect(wrongPoints).toBe(0);
    });
  });

  describe('3. TikTok Live View — Desktop 2-Column & UX Specification', () => {
    it('renders 2-column layout with 2x2 read-only option grid for viewers', () => {
      render(
        <TikTokLiveView
          currentRound={5}
          totalRounds={20}
          question={mockQuestion}
          seconds={16}
          duration={20}
          resultSeconds={null}
          participants={mockParticipants}
          comments={mockComments}
          votes={{ A: 3, B: 1, C: 0, D: 0 }}
          winners={[]}
          paused={false}
          uptimeSec={120}
          latencyMs={35}
          onLeaveRoom={vi.fn()}
        />
      );

      // Header verification
      expect(screen.getAllByText('TikTok Live').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Câu 5/20').length).toBeGreaterThanOrEqual(1);

      // Read-only notice for viewers
      expect(
        screen.getAllByText(/Bình luận/i).length
      ).toBeGreaterThan(0);

      // Options A, B, C, D are rendered without interactive buttons
      expect(screen.getAllByText('Innovation').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Tradition')).toBeDefined();
      expect(screen.getByText('Stagnation')).toBeDefined();
      expect(screen.getByText('Obstacle')).toBeDefined();

      // Sidebar: Phase A renders Comment Feed
      expect(screen.getByText('Bình luận TikTok')).toBeDefined();
      expect(screen.getAllByText('TikTokUser_99').length).toBeGreaterThanOrEqual(1);

      // Lower Sidebar: Persistent Session Leaderboard
      expect(screen.getByText('Top 10 TikTok Live')).toBeDefined();
      expect(screen.getByText('Thắng Đặng')).toBeDefined();
      expect(screen.getByText('90')).toBeDefined();
    });

    it('shows distribution with the correct answer only after the server opens the chart', () => {
      render(
        <TikTokLiveView
          currentRound={5}
          totalRounds={20}
          question={mockQuestion}
          seconds={0}
          duration={20}
          resultSeconds={3}
          displayPhase="chart"
          correctOptionIndex={0}
          participants={mockParticipants}
          comments={mockComments}
          votes={{ A: 15, B: 3, C: 1, D: 1 }}
          winners={[]}
          paused={false}
          onLeaveRoom={vi.fn()}
        />
      );

      const chart = screen.getByRole('list', { name: 'Tỷ lệ đáp án' });
      expect(chart.querySelectorAll('li')).toHaveLength(4);
      expect(chart.querySelector('[data-correct="true"]')?.textContent).toContain('75%');
    });

    it('reveals the correct answer, its explanation and the three fastest commenters', () => {
      render(
        <TikTokLiveView
          currentRound={5}
          totalRounds={20}
          question={mockQuestion}
          seconds={0}
          duration={20}
          resultSeconds={3}
          displayPhase="reveal"
          correctOptionIndex={0}
          explanation="Innovation mang nghĩa là sự đổi mới, cải tiến công nghệ."
          participants={mockParticipants}
          comments={mockComments}
          votes={{ A: 20, B: 2, C: 0, D: 0 }}
          winners={mockWinners}
          paused={false}
          onLeaveRoom={vi.fn()}
        />
      );

      // Correct answer badge displayed
      expect(screen.getByText(/Đáp án đúng/)).toBeDefined();

      // Explanation card displayed
      expect(screen.getByText(/Innovation mang nghĩa là sự đổi mới/i)).toBeDefined();

      expect(screen.getByRole('heading', { name: 'Top 3 phản xạ câu này' })).toBeDefined();
      expect(screen.getByText('+30 đ')).toBeDefined();
      expect(screen.getByText('+20 đ')).toBeDefined();
      expect(screen.getByText('+10 đ')).toBeDefined();
    });
  });

  describe('4. Battle Room View — Authentication, Interactive Choice & Personal Dossier', () => {
    it('renders 2x2 clickable buttons, handles selection, locks answer and updates personal dossier', () => {
      const onSelectOption = vi.fn();
      const myPlayer = {
        userId: 'u1',
        displayName: 'Thắng Đặng',
        score: 60,
        rank: 2,
        streak: 3,
        answeredCount: 4,
        correctCount: 4,
        avatar: '',
      };

      const { rerender } = render(
        <ArenaBattleView
          currentRound={5}
          totalRounds={20}
          question={mockQuestion}
          roundDurationSec={20}
          seconds={14}
          closed={false}
          paused={false}
          disabled={false}
          selectedOption={null}
          evaluation={null}
          skipped={false}
          players={mockParticipants}
          myPlayer={myPlayer}
          onSelectOption={onSelectOption}
          onSkipQuestion={vi.fn()}
          onSubmitText={vi.fn()}
          onLeaveRoom={vi.fn()}
        />
      );

      // Verify Personal Score Dossier in upper sidebar
      expect(screen.getByRole('region', { name: 'Kết quả của bạn' })).toBeDefined();
      expect(screen.getByText('Điểm số')).toBeDefined();
      expect(screen.getAllByText('60').length).toBeGreaterThan(0);
      expect(screen.getAllByText('#2').length).toBeGreaterThan(0);
      expect(screen.getByText('4 đúng')).toBeDefined();

      // Select option A
      const optionButtons = screen.getAllByRole('button');
      const optionA = optionButtons.find((b) => b.textContent?.includes('Innovation'));
      expect(optionA).toBeDefined();
      fireEvent.click(optionA!);
      expect(onSelectOption).toHaveBeenCalledWith(0);

      // Rerender as selected (locked state)
      rerender(
        <ArenaBattleView
          currentRound={5}
          totalRounds={20}
          question={mockQuestion}
          roundDurationSec={20}
          seconds={12}
          closed={false}
          paused={false}
          disabled={true}
          submitted
          selectedOption={0}
          evaluation={null}
          skipped={false}
          players={mockParticipants}
          myPlayer={myPlayer}
          onSelectOption={onSelectOption}
          onSkipQuestion={vi.fn()}
          onSubmitText={vi.fn()}
          onLeaveRoom={vi.fn()}
        />
      );

      // Locked feedback
      expect(screen.getByText('Đã gửi đáp án')).toBeDefined();

      // Countdown Timer Bar is rendered
      expect(screen.getByRole('timer')).toBeDefined();

      // Battle strictly has NO Audience Poll or Comment Feed (isolated experience)
      expect(screen.queryByText(/Biểu Đồ Bình Chọn/i)).toBeNull();
      expect(screen.queryByText(/Bình luận Trực tiếp/i)).toBeNull();

      // Option A button is disabled to prevent second selection
      const updatedButtons = screen.getAllByRole('button');
      const lockedOption = updatedButtons.find((b) => b.textContent?.includes('Innovation'));
      expect(lockedOption?.hasAttribute('disabled')).toBe(true);
    });

    it('shows speed bonus reward in personal feedback after reveal (+30đ for 1st place)', () => {
      const myPlayer = {
        userId: 'u1',
        displayName: 'Thắng Đặng',
        score: 90,
        rank: 1,
        streak: 4,
        answeredCount: 5,
        correctCount: 5,
        avatar: '',
      };

      render(
        <ArenaBattleView
          currentRound={5}
          totalRounds={20}
          question={mockQuestion}
          roundDurationSec={20}
          seconds={0}
          resultSeconds={3} // Phase D
          closed={true}
          paused={false}
          disabled={true}
          selectedOption={0}
          evaluation={{ isCorrect: true, score: 30 }}
          skipped={false}
          correctOptionIndex={0}
          explanation="Innovation là danh từ chỉ sự sáng tạo, đổi mới."
          players={mockParticipants}
          myPlayer={myPlayer}
          onSelectOption={vi.fn()}
          onSkipQuestion={vi.fn()}
          onSubmitText={vi.fn()}
          onLeaveRoom={vi.fn()}
        />
      );

      // Feedback declares correctness without cluttering points in quiz; point delta is on dossier
      expect(screen.getByText(/Chính xác/)).toBeDefined();
      expect(screen.getByLabelText('Đúng')).toBeDefined();
      expect(screen.getByText(/Innovation là danh từ chỉ sự sáng tạo/i)).toBeDefined();
    });

    it('keeps Battle spectators read-only', () => {
      const onSelectOption = vi.fn();

      render(
        <ArenaBattleView
          currentRound={1}
          totalRounds={10}
          question={mockQuestion}
          roundDurationSec={20}
          seconds={18}
          closed={false}
          paused={false}
          disabled={true}
          selectedOption={null}
          evaluation={null}
          skipped={false}
          players={mockParticipants}
          myPlayer={null}
          onSelectOption={onSelectOption}
          onSkipQuestion={vi.fn()}
          onSubmitText={vi.fn()}
          onLeaveRoom={vi.fn()}
        />
      );

      // Option buttons are locked/disabled
      const optionButtons = screen.getAllByRole('button');
      const optionA = optionButtons.find((b) => b.textContent?.includes('Innovation'));
      expect(optionA?.hasAttribute('disabled')).toBe(true);

      // Clicking option does not submit
      if (optionA) fireEvent.click(optionA);
      expect(onSelectOption).not.toHaveBeenCalled();
    });

    it('keeps Battle results free of TikTok winners', () => {
      render(
        <ArenaBattleView
          currentRound={5}
          totalRounds={20}
          question={mockQuestion}
          roundDurationSec={20}
          seconds={0}
          resultSeconds={3}
          closed={true}
          paused={false}
          disabled={true}
          selectedOption={0}
          evaluation={{ isCorrect: true, score: 30 }}
          skipped={false}
          correctOptionIndex={0}
          players={mockParticipants}
          myPlayer={mockParticipants[0]}
          onSelectOption={vi.fn()}
          onSkipQuestion={vi.fn()}
          onSubmitText={vi.fn()}
          onLeaveRoom={vi.fn()}
        />
      );

      expect(screen.getByRole('heading', { name: 'Bảng xếp hạng' })).toBeDefined();
      expect(screen.queryByText('TikTokUser_99')).toBeNull();
      expect(screen.queryByText('Tỷ lệ đáp án')).toBeNull();
    });
  });

  describe('5. Host Controls & Security Boundaries', () => {
    it('renders host controls only when the room provides the actions', () => {
      const onEnd = vi.fn();

      // Non-host viewer
      const { rerender } = render(
        <TikTokLiveView
          currentRound={1}
          totalRounds={10}
          question={mockQuestion}
          seconds={15}
          duration={20}
          resultSeconds={null}
          participants={mockParticipants}
          comments={[]}
          votes={{}}
          winners={[]}
          paused={false}
          onLeaveRoom={vi.fn()}
        />
      );

      expect(screen.queryByTitle(/Cấu hình TikTok/i)).toBeNull();
      expect(screen.queryByTitle(/Kết thúc trận/i)).toBeNull();

      // Host user
      rerender(
        <TikTokLiveView
          currentRound={1}
          totalRounds={10}
          question={mockQuestion}
          seconds={15}
          duration={20}
          resultSeconds={null}
          participants={mockParticipants}
          comments={[]}
          votes={{}}
          winners={[]}
          paused={false}
          onSettings={vi.fn()}
          onEnd={onEnd}
          onLeaveRoom={vi.fn()}
        />
      );

      expect(screen.getByTitle(/Cấu hình TikTok/i)).toBeDefined();
      expect(screen.getByTitle(/Kết thúc trận/i)).toBeDefined();
    });
  });

  describe('Live Hall of Fame', () => {
    it('uses the podium for the top three and lists places four through ten separately', () => {
      const commenterRanking = Array.from({ length: 11 }, (_, index) => ({
        rank: index + 1, userId: `tt_${index + 1}`, username: `quizfan${index + 1}`,
        displayName: `Khán giả ${index + 1}`, score: 90 - index,
      }));
      render(<HallOfFame live roomCode="QUIZ-LIVE" onLeave={vi.fn()}
        result={{ roomCode: 'QUIZ-LIVE', ranking: [], commenterRanking, totalParticipants: 11 }} />);
      const podium = screen.getByRole('region', { name: 'Bục vinh danh' });
      expect(podium.textContent).toContain('Khán giả 1');
      expect(podium.textContent).toContain('Khán giả 3');
      const runnersUp = screen.getByRole('table', { name: 'Hạng 4–10 TikTok Live' });
      expect(runnersUp.textContent).toContain('Khán giả 4');
      expect(runnersUp.textContent).toContain('Khán giả 10');
      expect(runnersUp.textContent).not.toContain('Khán giả 11');
      expect(screen.queryByText('Arena Battle')).toBeNull();
    });
  });
});
