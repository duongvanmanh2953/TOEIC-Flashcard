import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../../../admin/src/lib/api';

const accessKey = 'vocabflow_access_token';
const refreshKey = 'vocabflow_refresh_token';
const originalAdapter = api.defaults.adapter;

function rejectRequest(config: InternalAxiosRequestConfig, status: number, message: string): never {
  throw new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
    status,
    statusText: '',
    data: { error: { message, statusCode: status } },
    headers: {},
    config,
  });
}

describe('admin password and session handling', () => {
  beforeEach(() => {
    localStorage.setItem(accessKey, 'previous-access');
    localStorage.setItem(refreshKey, 'previous-refresh');
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    localStorage.removeItem(accessKey);
    localStorage.removeItem(refreshKey);
  });

  it.each([
    { url: '/auth/login', status: 401, message: 'Email hoặc mật khẩu không chính xác.' },
    { url: '/admin/security/change-password', status: 400, message: 'Mật khẩu quản trị viên hiện tại không chính xác.' },
  ])('leaves the session alone when $url rejects the password', async ({ url, status, message }) => {
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => rejectRequest(config, status, message));
    api.defaults.adapter = adapter;

    await expect(api.post(url, {})).rejects.toMatchObject({ message });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(accessKey)).toBe('previous-access');
    expect(localStorage.getItem(refreshKey)).toBe('previous-refresh');
  });

  it('keeps the newly signed-in session after an earlier refresh request fails', async () => {
    let finishRefresh!: () => void;
    const pendingRefresh = new Promise<void>((resolve) => { finishRefresh = resolve; });
    let startRefresh!: () => void;
    const refreshStarted = new Promise<void>((resolve) => { startRefresh = resolve; });
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        startRefresh();
        await pendingRefresh;
      }
      rejectRequest(config, 401, 'Phiên đăng nhập đã hết hạn.');
    };

    const request = api.get('/admin/profile');
    const rejected = expect(request).rejects.toMatchObject({ statusCode: 401 });
    await refreshStarted;
    localStorage.setItem(accessKey, 'signed-in-access');
    localStorage.setItem(refreshKey, 'signed-in-refresh');
    finishRefresh();

    await rejected;
    expect(localStorage.getItem(accessKey)).toBe('signed-in-access');
    expect(localStorage.getItem(refreshKey)).toBe('signed-in-refresh');
  });

  it('retries an authenticated request with its refreshed access token', async () => {
    const reply = (config: InternalAxiosRequestConfig, data: object) => ({
      status: 200, statusText: 'OK', data, headers: {}, config,
    });
    api.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return reply(config, { data: { accessToken: 'refreshed-access', refreshToken: 'refreshed-refresh' } });
      }
      if (config.headers.Authorization === 'Bearer refreshed-access') {
        return reply(config, { success: true });
      }
      rejectRequest(config, 401, 'Phiên đăng nhập đã hết hạn.');
    };

    await expect(api.get('/admin/profile')).resolves.toEqual({ success: true });
    expect(localStorage.getItem(refreshKey)).toBe('refreshed-refresh');
  });
});
