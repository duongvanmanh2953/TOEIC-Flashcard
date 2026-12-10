// @vitest-environment happy-dom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QuizArena, type QuizArenaProps } from '../../../../packages/shared/src/components/arena/QuizArena';

const props: QuizArenaProps = {
  title: 'Office vocabulary', mode: 'live', connected: true,
  round: 1, total: 2, duration: 20, seconds: 16, elapsed: 5,
  ranking: [], question: { id: '1', prompt: 'Choose a word', options: ['Schedule', 'Receipt', 'Office', 'Service'] },
  correctIndex: 0, explanation: 'The word means a planned list of activities.',
  onLeave: vi.fn(),
};

afterEach(cleanup);

describe('Shared Quiz Arena press, poll and reveal', () => {
  it('shows read-only Live answers, then the reveal, distribution and Top 10 in order', () => {
    const { rerender } = render(<QuizArena {...props} livePhase="answer" seconds={1} votes={{ A: 3, C: 1 }} />);
    expect(screen.queryByRole('button', { name: /Schedule/ })).toBeNull();
    expect(screen.getByText('Bình luận TikTok')).toBeTruthy();
    expect(screen.queryByText('75%')).toBeNull();

    rerender(<QuizArena {...props} livePhase="reveal" seconds={0} resultSeconds={11} correctAnswer="Schedule" rewards={[
      { commenterId: 'one', displayName: 'Mai', points: 30, rank: 1 },
    ]} />);
    expect(screen.queryByText('Bình luận TikTok')).toBeNull();
    expect(screen.getByText(props.explanation!)).toBeTruthy();
    expect(screen.getByText('Top 3 đúng nhanh nhất câu này')).toBeTruthy();

    rerender(<QuizArena {...props} livePhase="poll" seconds={0} resultSeconds={8} votes={{ A: 3, C: 1 }} />);
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.queryByText('Xếp hạng toàn phiên')).toBeNull();

    rerender(<QuizArena {...props} livePhase="ranking" seconds={0} resultSeconds={4} />);
    expect(screen.queryByText('75%')).toBeNull();
    expect(screen.getByText('Xếp hạng toàn phiên')).toBeTruthy();
  });

  it('locks Battle choices after selection and disables anonymous interaction', () => {
    const onAnswer = vi.fn();
    const onLogin = vi.fn();
    const { rerender } = render(<QuizArena {...props} mode="battle" disabled onLogin={onLogin} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: /Receipt/ }));
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập để thi đấu' }));
    expect(onLogin).toHaveBeenCalledOnce();

    rerender(<QuizArena {...props} mode="battle" onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: /Receipt/ }));
    expect(onAnswer).toHaveBeenCalledWith(1);
    rerender(<QuizArena {...props} mode="battle" onAnswer={onAnswer} selected={1} submitted />);
    fireEvent.click(screen.getByRole('button', { name: /Schedule/ }));
    expect(onAnswer).toHaveBeenCalledOnce();
    expect(screen.getByText('Đã khóa câu trả lời')).toBeTruthy();
    expect(screen.queryByLabelText('Đáp án đúng')).toBeNull();
  });

  it('hides start and edit buttons on QuizWaitingScreen when countdown is active', async () => {
    const { QuizWaitingScreen } = await import('../../../../packages/shared/src/components/arena/QuizArena');
    const onStart = vi.fn();
    const onEdit = vi.fn();

    // In pure WAITING without countdown: buttons must be shown
    const { rerender } = render(
      <QuizWaitingScreen
        title="Battle Room"
        mode="battle"
        connected
        code="ROOM123"
        total={10}
        countdown={null}
        startsAt={null}
        starting={false}
        onLeave={vi.fn()}
        onStart={onStart}
        onEdit={onEdit}
      />
    );
    expect(screen.getByText('Bắt đầu ngay')).toBeTruthy();
    expect(screen.getByText('Sửa câu hỏi')).toBeTruthy();

    // When counting down: buttons must NOT be shown
    rerender(
      <QuizWaitingScreen
        title="Battle Room"
        mode="battle"
        connected
        code="ROOM123"
        total={10}
        countdown={5}
        startsAt={null}
        starting={true}
        onLeave={vi.fn()}
        onStart={onStart}
        onEdit={onEdit}
      />
    );
    expect(screen.queryByText('Bắt đầu ngay')).toBeNull();
    expect(screen.queryByText('Sửa câu hỏi')).toBeNull();
    expect(screen.getByText(/Phòng đang đếm ngược/)).toBeTruthy();
  });

  it('keeps Battle focused on players and switches to explanation without showing vote ratios', () => {
    // 15s đầu (phase answer): Trong battle hiển thị điểm cá nhân và top user, không hiển thị danh sách comment TikTok
    const { rerender } = render(
      <QuizArena
        {...props}
        mode="battle"
        seconds={15}
        ranking={[{ userId: 'u1', displayName: 'Player 1', score: 100 }]}
        player={{ userId: 'me', displayName: 'Me', score: 50, rank: 2 }}
      />
    );
    expect(screen.queryByText('Bình luận TikTok')).toBeNull();
    expect(screen.getByText('Điểm cá nhân')).toBeTruthy();
    expect(screen.getByText('Top đấu thủ dẫn đầu')).toBeTruthy();

    // Battle never shows ratios, even with vote data present.
    rerender(
      <QuizArena
        {...props}
        mode="battle"
        seconds={4}
        votes={{ A: 4, B: 1 }}
        player={{ userId: 'me', displayName: 'Me', score: 50, rank: 2 }}
      />
    );
    expect(screen.queryByText('Tỉ lệ lựa chọn')).toBeNull();
    expect(screen.queryByText('80%')).toBeNull();

    // 2s tiếp theo: hiển thị đáp án đúng (xanh ở đáp án đúng)
    rerender(
      <QuizArena
        {...props}
        mode="battle"
        seconds={0}
        resultSeconds={6}
        correctIndex={0}
        player={{ userId: 'me', displayName: 'Me', score: 50, rank: 2 }}
      />
    );
    expect(screen.getByLabelText('Đáp án đúng')).toBeTruthy();
    expect(screen.queryByText(props.explanation!)).toBeNull();

    // 5s cuối: 4 đáp án được thay bằng phần giải thích, và hiển thị top 3 có điểm câu này
    rerender(
      <QuizArena
        {...props}
        mode="battle"
        seconds={0}
        resultSeconds={4}
        correctIndex={0}
        rewards={[{ commenterId: 'u1', displayName: 'Quán Quân', points: 30, rank: 1 }]}
        player={{ userId: 'me', displayName: 'Me', score: 80, rank: 1 }}
      />
    );
    expect(screen.getByText(props.explanation!)).toBeTruthy();
    expect(screen.getByText('Quán Quân')).toBeTruthy();
    // 4 đáp án thông thường không còn hiển thị, thay vào đó là giải thích
    expect(screen.queryByRole('button', { name: /Receipt/ })).toBeNull();
  });

  it('supports Exam mode with Question Palette and navigation controls', () => {
    const onSelectQuestion = vi.fn();
    const onToggleFlag = vi.fn();
    const onSubmitExam = vi.fn();
    const onNext = vi.fn();

    render(
      <QuizArena
        {...props}
        mode="battle"
        config={{ gameplayFormat: 'EXAM', hasQuestionPalette: true, allowEarlySubmit: true }}
        examState={{
          currentQuestionIndex: 0,
          totalQuestions: 5,
          answers: { 0: 0, 1: 2 },
          flagged: { 2: true },
          onSelectQuestion,
          onToggleFlag,
          onSubmitExam,
          onNext,
        }}
      />
    );

    // Question palette renders 5 question chips
    expect(screen.getByText('Danh sách câu hỏi')).toBeTruthy();
    expect(screen.getByText('2/5 câu')).toBeTruthy();

    // Navigation buttons
    expect(screen.getByText('Câu tiếp')).toBeTruthy();
    expect(screen.getByText('Gắn cờ')).toBeTruthy();
    expect(screen.getByText('Nộp bài trước')).toBeTruthy();

    // Clicking flag toggles flag
    fireEvent.click(screen.getByText('Gắn cờ'));
    expect(onToggleFlag).toHaveBeenCalledWith(0);

    // Clicking next question
    fireEvent.click(screen.getByText('Câu tiếp'));
    expect(onNext).toHaveBeenCalledOnce();

    // Clicking early submit
    fireEvent.click(screen.getByText('Nộp bài trước'));
    expect(onSubmitExam).toHaveBeenCalledOnce();
  });
});
