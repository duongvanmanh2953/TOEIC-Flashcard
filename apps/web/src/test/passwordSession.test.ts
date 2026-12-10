import { AxiosError } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import studentApi from '../../../student/src/lib/api';
import webApi from '../lib/api';

describe.each([
  { app: 'Web', api: webApi },
  { app: 'Student', api: studentApi },
])('$app password session handling', ({ api }) => {
  const accessKey = 'vocabflow_access_token';
  const refreshKey = 'vocabflow_refresh_token';
  const originalAdapter = api.defaults.adapter;

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    localStorage.removeItem(accessKey);
    localStorage.removeItem(refreshKey);
  });

  it.each([
    { url: '/auth/login', status: 401, message: 'Email hoặc mật khẩu không chính xác.' },
    { url: '/auth/change-password', status: 400, message: 'Mật khẩu hiện tại không chính xác.' },
  ])('keeps the session when $url rejects the password', async ({ url, status, message }) => {
    localStorage.setItem(accessKey, 'access-fixture');
    localStorage.setItem(refreshKey, 'refresh-fixture');

    const adapter = vi.fn(async (config) => {
      throw new AxiosError(message, 'ERR_BAD_REQUEST', config, undefined, {
        status,
        statusText: '',
        data: { error: { message } },
        headers: {},
        config,
      });
    });
    api.defaults.adapter = adapter;

    await expect(api.post(url, {})).rejects.toEqual({ message });
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(accessKey)).toBe('access-fixture');
    expect(localStorage.getItem(refreshKey)).toBe('refresh-fixture');
  });
});
