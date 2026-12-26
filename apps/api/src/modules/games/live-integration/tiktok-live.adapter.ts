import { Injectable, Logger } from '@nestjs/common';
import type { TikTokLiveConnection } from 'tiktok-live-connector';

// Keep native import in the CommonJS Nest build. Connector 2.x ships as ESM.
const loadTikTokConnector = new Function('return import("tiktok-live-connector")') as
  () => Promise<typeof import('tiktok-live-connector')>;
import {
  ILiveIntegrationAdapter,
  LiveCommentEvent,
  LiveConnectionResult,
  LiveConnectionStatus,
  LiveProviderType,
} from './live-adapter.interface';

interface TikTokCommentPayload {
  uniqueId: string;
  eventId?: string;
  timestamp?: number;
  nickname: string;
  comment: string;
  profilePictureUrl?: string;
}

@Injectable()
export class TikTokLiveAdapter implements ILiveIntegrationAdapter {
  readonly providerType: LiveProviderType = 'TIKTOK_LIVE';
  private readonly logger = new Logger(TikTokLiveAdapter.name);
  private readonly rooms = new Map<string, LiveConnectionResult>();
  private readonly attempts = new Map<string, AbortController>();
  private readonly activeConnections = new Map<string, TikTokLiveConnection>();
  private readonly listeners: ((event: LiveCommentEvent) => void)[] = [];
  private readonly statusListeners: ((roomCode: string, result: LiveConnectionResult) => void)[] = [];

  async connect(
    roomCode: string,
    targetChannel: string,
    config?: { roomId?: string; sessionToken?: string },
  ): Promise<LiveConnectionResult> {
    const code = roomCode.toUpperCase();
    const target = (targetChannel || '').trim();
    const username = (target.match(/^https?:\/\/(?:www\.)?tiktok\.com\/@([\w.]+)\/live(?:[/?#]|$)/i)?.[1] ?? target.replace(/^@/, '')).trim();
    const roomId = config?.roomId?.trim();
    const channelOrUsername = username ? `@${username}` : undefined;
    const buildResult = (status: LiveConnectionStatus, message: string, resolvedId = roomId): LiveConnectionResult => ({
      success: status === 'CONNECTED',
      status,
      provider: this.providerType,
      channelOrUsername,
      roomId: resolvedId,
      message,
    });
    if ((!username && !roomId) || (username && !/^[a-zA-Z0-9_.]{2,32}$/.test(username)) || (roomId && !/^\d{1,30}$/.test(roomId))) {
      return buildResult('ERROR', 'Nhập tên kênh, URL TikTok Live hoặc Room ID hợp lệ.');
    }

    const previous = this.activeConnections.get(code);
    this.attempts.get(code)?.abort();
    this.activeConnections.delete(code);
    const attempt = new AbortController();
    this.attempts.set(code, attempt);
    this.publish(code, buildResult('CONNECTING', 'Đang xác minh luồng và mở kết nối bình luận.'));
    let connection: TikTokLiveConnection | undefined;
    let timer: NodeJS.Timeout | undefined;
    const isCurrent = () => this.attempts.get(code) === attempt;
    const cancelled = () => buildResult('DISCONNECTED', 'Yêu cầu kết nối đã được thay thế.');
    try {
      if (previous) await this.close(previous);
      const { TikTokLiveConnection, UserOfflineError, WebcastEvent, ControlEvent } = await loadTikTokConnector();
      if (!isCurrent()) return cancelled();
      connection = new TikTokLiveConnection(username, {
        processInitialData: false,
        fetchRoomInfoOnConnect: true,
        signApiKey: process.env.TIKTOK_LIVE_SIGN_API_KEY || undefined,
        wsClientOptions: { handshakeTimeout: 8000 },
      });
      if (config?.sessionToken) {
        await connection.webClient.cookieJar.setCookie(
          `sessionid=${encodeURIComponent(config.sessionToken)}; Domain=.tiktok.com; Path=/; Secure`,
          'https://www.tiktok.com',
        );
      }
      const conn = connection;
      conn.on(WebcastEvent.CHAT, (data) => {
        if (!isCurrent() || this.getStatus(code) !== 'CONNECTED') return;
        const user = data.user;
        // Connector 2.5 exposes the public handle as displayId and the chat
        // text as content. Keep the older aliases as fallbacks for compatible
        // connector payloads.
        const uniqueId = (user as typeof user & { displayId?: string } | undefined)?.displayId || user?.uniqueId;
        const comment = (data as typeof data & { content?: string }).content || data.comment;
        if (!uniqueId || !comment) return;
        this.emitComment(code, {
          uniqueId,
          nickname: user?.nickname || uniqueId,
          comment,
          profilePictureUrl: user?.avatarThumb?.urlList?.[0],
          timestamp: Number(data.common?.createTime) || Date.now(),
          eventId: data.common?.msgId ? String(data.common.msgId) : undefined,
        }, true);
      });
      const onStreamClosed = () => {
        if (!isCurrent() || this.getStatus(code) !== 'CONNECTED') return;
        this.attempts.delete(code);
        this.activeConnections.delete(code);
        this.publish(code, buildResult('DISCONNECTED', 'Luồng TikTok Live đã ngắt. Kết nối lại để tiếp tục nhận bình luận.', conn.roomId));
        void this.close(conn);
      };
      conn.on(ControlEvent.DISCONNECTED, onStreamClosed);
      conn.on(WebcastEvent.STREAM_END, onStreamClosed);
      conn.on(ControlEvent.ERROR, () => {
        if (!isCurrent()) return;
        this.logger.warn(`TikTok connector event error for room ${code}`);
        if (this.getStatus(code) !== 'CONNECTED') return;
        this.attempts.delete(code);
        this.activeConnections.delete(code);
        this.publish(code, buildResult('ERROR', 'TikTok đã mở kết nối nhưng luồng bình luận bị lỗi. Hãy kết nối lại.', conn.roomId));
        void this.close(conn);
      });

      const pending = conn.connect(roomId);
      const deadline = new Promise<never>((_, reject) => {
        attempt.signal.addEventListener('abort', () => reject(new Error('Connection cancelled')), { once: true });
        timer = setTimeout(() => reject(new Error('Connection timed out')), 24000);
      });
      try {
        const state = await Promise.race([pending, deadline]);
        if (!isCurrent()) return cancelled();
        if (!state.isConnected || !conn.isConnected) throw new Error('TikTok chat socket did not connect');
        this.activeConnections.set(code, conn);
        return this.publish(code, buildResult('CONNECTED', 'Đã kết nối TikTok Live. Bình luận đang được tiếp nhận.', state.roomId));
      } catch (error) {
        void pending.then(() => this.close(conn), () => this.close(conn));
        if (!isCurrent()) return cancelled();
        this.attempts.delete(code);
        const isOffline = error instanceof UserOfflineError;
        if (!isOffline) this.logger.warn(`TikTok Live connection failed for room ${code}`);
        return this.publish(code, buildResult(
          isOffline ? 'WAITING_FOR_LIVE' : 'ERROR',
          isOffline ? 'Kênh chưa phát trực tiếp. Bắt đầu Live trên TikTok rồi thử lại.'
            : 'Chưa mở được kết nối bình luận. Kiểm tra tên kênh, Room ID và trạng thái Live rồi thử lại.',
        ));
      }
    } catch {
      if (!isCurrent()) return cancelled();
      this.attempts.delete(code);
      if (connection) void this.close(connection);
      this.logger.warn(`TikTok connector initialization failed for room ${code}`);
      return this.publish(code, buildResult('ERROR', 'Không khởi tạo được TikTok Live Connector. Vui lòng thử lại.'));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async close(connection: TikTokLiveConnection): Promise<void> {
    try {
      await connection.disconnect();
    } catch {
      this.logger.warn('TikTok connector could not close cleanly.');
    }
  }

  async disconnect(roomCode: string): Promise<void> {
    const code = roomCode.toUpperCase();
    const conn = this.activeConnections.get(code);
    this.attempts.get(code)?.abort();
    this.attempts.delete(code);
    this.activeConnections.delete(code);
    this.rooms.delete(code);
    if (conn) await this.close(conn);
  }

  getStatus(roomCode: string): LiveConnectionStatus {
    return this.getConnection(roomCode)?.status ?? 'DISCONNECTED';
  }

  getConnection(roomCode: string): LiveConnectionResult | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  onStatus(callback: (code: string, result: LiveConnectionResult) => void): void {
    this.statusListeners.push(callback);
  }

  private publish(code: string, result: LiveConnectionResult): LiveConnectionResult {
    this.rooms.set(code, result);
    for (const listener of this.statusListeners) listener(code, result);
    return result;
  }

  onComment(callback: (event: LiveCommentEvent) => void): void {
    this.listeners.push(callback);
  }

  /**
   * Safe comment ingestion: collects only public username, display name, text, and avatar.
   * Strips out any private personal identifiable information (PII).
   */
  ingestExternalComment(roomCode: string, payload: TikTokCommentPayload): void {
    this.emitComment(roomCode, payload, false);
  }

  private emitComment(roomCode: string, rawPayload: TikTokCommentPayload, verifiedTikTok: boolean): void {
    const code = roomCode.toUpperCase();
    const cleanUsername = (rawPayload.uniqueId || '').replace(/[^a-zA-Z0-9_.]/g, '');
    if (!cleanUsername) return;
    const cleanDisplayName = (rawPayload.nickname || cleanUsername).slice(0, 32);
    const cleanComment = (rawPayload.comment || '').slice(0, 100).trim();

    // Timestamp normalization (handle seconds vs milliseconds)
    let timestamp = Number.isFinite(rawPayload.timestamp) ? rawPayload.timestamp! : Date.now();
    if (timestamp < 10000000000) {
      // Unix timestamp in seconds -> convert to ms
      timestamp = timestamp * 1000;
    }

    const event: LiveCommentEvent = {
      eventId: `tt_${verifiedTikTok ? 'native' : 'external'}_${code}_${rawPayload.eventId || `${Date.now()}_${cleanUsername}`}`,
      roomCode: code,
      username: cleanUsername,
      displayName: cleanDisplayName,
      avatarUrl: rawPayload.profilePictureUrl,
      commentText: cleanComment,
      timestamp,
      provider: 'TIKTOK_LIVE',
      verifiedTikTok,
    };

    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (err: any) {
        this.logger.error(`Error delivering TikTok comment event: ${err?.message}`);
      }
    }
  }
}
