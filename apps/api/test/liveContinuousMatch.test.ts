import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameModeType } from '@prisma/client';
import { GameRoomManager } from '../src/modules/games/game-room.manager';
import { GamesGateway } from '../src/modules/games/games.gateway';
import { GamesService } from '../src/modules/games/games.service';

const question = { id: 'old-1', prompt: 'Choose a word', correctAnswer: 'A', options: ['Schedule', 'Receipt'],
  correctOptionIndex: 0, difficulty: 1, category: 'Office', direction: 'EN_VI' };

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

function setup() {
  const roomManager = new GameRoomManager();
  const room = roomManager.createRoom('LIVE-CYCLE', GameModeType.CLASSIC_QUIZ, 'Live', [question], 20, 'en', true);
  room.status = 'STARTING';
  const persistGameResults = vi.fn().mockResolvedValue(undefined);
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  const disconnectRoomLive = vi.fn().mockResolvedValue(undefined);
  const getQuestionsForRoom = vi.fn().mockResolvedValue([{ ...question, id: 'new-1' }, { ...question, id: 'new-2' }]);
  const gateway = new GamesGateway(
    { roomManager, persistGameResults, prisma: { customGameRoom: { updateMany } } } as any,
    { getQuestionsForRoom } as any, { disconnectRoomLive } as any, null!, null!, null!,
  );
  const emit = vi.fn();
  gateway.server = { to: () => ({ emit }) } as any;
  gateway['startNextRound'](room.roomCode);
  const answer = (id = 'first') => roomManager.submitLiveComment(room.roomCode, {
    eventId: id, username: 'mai', displayName: 'Mai', commentText: 'A', timestamp: Date.now(),
    roomCode: room.roomCode, provider: 'TIKTOK_LIVE', verifiedTikTok: true,
  });
  const events = (name: string) => emit.mock.calls.filter(([event]) => event === name);
  return { roomManager, room, gateway, answer, events, persistGameResults, disconnectRoomLive, getQuestionsForRoom };
}

describe('Continuous Live matches', () => {
  it('settles at reveal, shows the award podium after exactly 5s, and rotates without losing room points', async () => {
    const { roomManager, room, gateway, answer, events, persistGameResults, disconnectRoomLive } = setup();
    try {
      answer();
      expect(room.players.get('tt_mai')?.score).toBe(0);
      expect(gateway['visibleLiveAwards'](room)).toEqual([]);
      await vi.advanceTimersByTimeAsync(20000);
      expect(room.players.get('tt_mai')?.score).toBe(30);
      expect(events('round_ended')).toHaveLength(1);
      expect(events('live_quiz_phase').map(([, data]) => data.phase)).toEqual(['reveal']);
      await vi.advanceTimersByTimeAsync(4999);
      expect(events('live_quiz_phase')).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(events('live_quiz_phase').map(([, data]) => data.phase)).toEqual(['reveal', 'ranking']);
      roomManager.settleLiveRound(room);
      expect(room.players.get('tt_mai')?.score).toBe(30);
      await vi.advanceTimersByTimeAsync(5000);
      expect(events('game_finished')[0][1]).toMatchObject({ autoNextMatchAt: Date.now() + 10000 });
      expect(persistGameResults).toHaveBeenCalledTimes(1);
      expect(disconnectRoomLive).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(10000);
      expect(room.status).toBe('IN_ROUND');
      expect(room.currentRound).toBe(1);
      expect(room.currentQuestion?.id).toBe('new-1');
      expect(events('live_match_restarted')).toHaveLength(1);
      expect(room.players.get('tt_mai')?.score).toBe(30);
      expect(room.players.get('tt_mai')?.lastAnsweredRound).toBe(-1);
      expect(room.questionCommentAwards?.get(1)).toEqual([]);
      answer('second');
      expect(room.players.get('tt_mai')?.score).toBe(30);
      await vi.advanceTimersByTimeAsync(20000);
      expect(room.players.get('tt_mai')?.score).toBe(60);
      expect(room.liveMatchBaseline?.get('tt_mai')?.score).toBe(30);
    } finally { gateway.onModuleDestroy(); }
  });

  it('stores only newly earned points when the room score is cumulative', async () => {
    const { roomManager, room, gateway, answer } = setup();
    try {
      answer();
      await vi.advanceTimersByTimeAsync(40000);
      answer('second');
      await vi.advanceTimersByTimeAsync(30000);
      const createMany = vi.fn().mockResolvedValue({ count: 1 });
      await GamesService.prototype.persistGameResults.call({ roomManager,
        prisma: { tikTokMatchResult: { createMany } } } as any, room.roomCode);
      expect(createMany).toHaveBeenCalledTimes(1);
      expect(createMany.mock.calls[0][0].data[0]).toMatchObject({
        username: 'mai', score: 30, correctCount: 1, speedPlacements: 1,
      });
      expect(room.players.get('tt_mai')?.score).toBe(60);
    } finally { gateway.onModuleDestroy(); }
  });

  it('does not restart after a host explicitly stops the match', async () => {
    const { room, gateway, events, disconnectRoomLive } = setup();
    try {
      await gateway['finishGame'](room.roomCode, false);
      await vi.advanceTimersByTimeAsync(20000);
      expect(events('live_match_restarted')).toHaveLength(0);
      expect(disconnectRoomLive).toHaveBeenCalledWith(room.roomCode);
    } finally { gateway.onModuleDestroy(); }
  });

  it('waits for the previous result writes before an immediate next match', async () => {
    const { room, gateway, persistGameResults, getQuestionsForRoom } = setup();
    try {
      let settle!: () => void;
      persistGameResults.mockImplementation(() => new Promise<void>(done => { settle = done; }));
      const finishing = gateway['finishGame'](room.roomCode, true);
      const continuing = gateway['continueLiveMatch'](room);
      await Promise.resolve();
      expect(getQuestionsForRoom).not.toHaveBeenCalled();
      settle();
      await finishing;
      await continuing;
      expect(room.status).toBe('IN_ROUND');
      expect(getQuestionsForRoom).toHaveBeenCalledTimes(1);
    } finally { gateway.onModuleDestroy(); }
  });

  it('lets the host stay on the final result and cancel the automatic next match', async () => {
    const { room, gateway, events } = setup();
    try {
      await vi.advanceTimersByTimeAsync(30000);
      vi.spyOn(gateway as any, 'isHost').mockReturnValue(true);
      gateway.handleHostEndGame({} as any, { roomCode: room.roomCode });
      await vi.advanceTimersByTimeAsync(10000);
      expect(room.liveAutoContinueAt).toBeUndefined();
      expect(events('live_match_restarted')).toHaveLength(0);
      expect(events('live_match_auto_stopped')).toHaveLength(1);
    } finally { gateway.onModuleDestroy(); }
  });

  it('ignores a duplicate next-match request while the new bank is loading', async () => {
    const { room, gateway, events, getQuestionsForRoom } = setup();
    try {
      await gateway['finishGame'](room.roomCode, true);
      let resolve!: (value: any) => void;
      getQuestionsForRoom.mockImplementation(() => new Promise(done => { resolve = done; }));
      const first = gateway['continueLiveMatch'](room);
      getQuestionsForRoom.mockResolvedValue([{ ...question, id: 'new-2' }]);
      await gateway['continueLiveMatch'](room);
      resolve([{ ...question, id: 'new-1' }]);
      await first;
      expect(events('live_match_restarted')).toHaveLength(1);
      expect(room.currentQuestion?.id).toBe('new-2');
    } finally { gateway.onModuleDestroy(); }
  });
});
