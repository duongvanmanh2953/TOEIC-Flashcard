import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { App } from '@capacitor/app';
import api from '../lib/api';
import { readMobileOAuthCallback } from '../lib/mobileOAuthCallback';
import {
  signInAnonymously,
  signInWithGoogle,
  signInWithFacebook,
  getRedirectAuthResult,
  FirebaseUserToken,
  getOrCreateAnonymousUid,
  isFirebaseConfigured as checkFirebaseConfigured,
  fetchRemoteFirebaseConfig,
} from '../lib/firebase';
import { FirebaseConfigModal } from '../components/auth/FirebaseConfigModal';
import { idbClearAllUserData } from '../lib/idb';
import { ingestSsoTokens, broadcastAuthChange, subscribeAuthChange } from '../lib/sso';

export type AuthState = 'AUTH_LOADING' | 'GUEST' | 'AUTHENTICATED' | 'AUTH_ERROR' | 'UNAUTHENTICATED';

export interface User {
  id: string;
  email: string | null;
  displayName: string;
  avatar?: string;
  gender?: 'male' | 'female' | null;
  avatarAge?: 'child' | 'teen' | 'adult' | null;
  role: string;
  isAnonymous?: boolean;
  tier?: 'FREE' | 'PLUS' | 'PRO';
  subscription?: {
    id?: string;
    tier: 'FREE' | 'PLUS' | 'PRO';
    planName: string;
    currentPeriodEnd?: string | Date;
  } | null;
  profile?: {
    englishLevel: string;
    targetLevel: string;
    dailyGoal: number;
  };
  streak?: {
    currentStreak: number;
    longestStreak: number;
    lastStudyDate?: string | null;
  };
  xp?: {
    totalXP: number;
    currentLevel: number;
  };
}

export function isProUser(u: User | null | undefined): boolean {
  if (!u) return false;
  return (
    u.role === 'PREMIUM_USER' ||
    u.role === 'ADMIN' ||
    u.role === 'SUPER_ADMIN' ||
    u.tier === 'PRO' ||
    u.subscription?.tier === 'PRO'
  );
}

export function normalizeUser(rawUser: any): User {
  if (!rawUser) return rawUser;
  const isPro =
    rawUser.role === 'PREMIUM_USER' ||
    rawUser.role === 'ADMIN' ||
    rawUser.role === 'SUPER_ADMIN' ||
    rawUser.tier === 'PRO' ||
    rawUser.subscription?.tier === 'PRO';

  const isPlus =
    !isPro && (rawUser.tier === 'PLUS' || rawUser.subscription?.tier === 'PLUS');

  const resolvedTier: 'FREE' | 'PLUS' | 'PRO' = isPro ? 'PRO' : isPlus ? 'PLUS' : 'FREE';

  return {
    ...rawUser,
    tier: resolvedTier,
    subscription: isPro
      ? {
          id: rawUser.subscription?.id || 'pro-active',
          tier: 'PRO',
          planName: rawUser.subscription?.planName || 'VocabFlow Pro (Unlimited)',
          currentPeriodEnd: rawUser.subscription?.currentPeriodEnd || '2099-12-31T23:59:59.000Z',
        }
      : isPlus
      ? {
          id: rawUser.subscription?.id || 'plus-active',
          tier: 'PLUS',
          planName: rawUser.subscription?.planName || 'VocabFlow Plus',
          currentPeriodEnd: rawUser.subscription?.currentPeriodEnd,
        }
      : rawUser.subscription || {
          tier: 'FREE',
          planName: 'Free',
        },
  };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  authState: AuthState;
  isGuest: boolean;
  theme: 'light' | 'dark';
  loginPromptOpen: boolean;
  loginPromptReason: string;
  firebaseConfigModalOpen: boolean;
  isFirebaseConfigured: boolean;
  openFirebaseConfigModal: () => void;
  closeFirebaseConfigModal: () => void;
  toggleTheme: () => void;
  promptLogin: (reason?: string) => void;
  closeLoginPrompt: () => void;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  register: (data: { email: string; password: string; displayName: string }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginWithFacebook: () => Promise<void>;
  logout: (options?: { passwordChanged?: boolean }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  migrateGuestData: (targetUserId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authState, setAuthState] = useState<AuthState>('AUTH_LOADING');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [loginPromptReason, setLoginPromptReason] = useState('');
  const [firebaseConfigModalOpen, setFirebaseConfigModalOpen] = useState(false);
  const [isConfigured, setIsConfigured] = useState(() => checkFirebaseConfigured());

  const openFirebaseConfigModal = () => setFirebaseConfigModalOpen(true);
  const closeFirebaseConfigModal = () => {
    setFirebaseConfigModalOpen(false);
    setIsConfigured(checkFirebaseConfigured());
  };

  // Initialize theme
  useEffect(() => {
    const savedTheme =
      (localStorage.getItem('vocabflow_theme') as 'light' | 'dark') ||
      (localStorage.getItem('vocabflow_theme') as 'light' | 'dark') ||
      'dark';
    setTheme(savedTheme);
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('vocabflow_theme', nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
  };

  const promptLogin = useCallback((reason = 'Lưu tiến trình học của bạn') => {
    setLoginPromptReason(reason);
    setLoginPromptOpen(true);
  }, []);

  const closeLoginPrompt = () => {
    setLoginPromptOpen(false);
  };

  /**
   * Migrate Guest Session data (favorites, custom words, quiz attempts)
   * into the newly authenticated user profile.
   */
  const migrateGuestData = async (targetUserId: string) => {
    try {
      const guestFavorites = JSON.parse(localStorage.getItem('vocabflow_guest_favorites') || '[]');
      const guestWords = JSON.parse(localStorage.getItem('vocabflow_guest_words') || '[]');
      const guestReviews = JSON.parse(localStorage.getItem('vocabflow_guest_reviews') || '[]');

      if (guestFavorites.length > 0 || guestWords.length > 0 || guestReviews.length > 0) {
        await api.post('/auth/migrate-guest', {
          targetUserId,
          favorites: guestFavorites,
          customWords: guestWords,
          reviews: guestReviews,
        }).catch(() => {
          // Ignore backend failure if running locally, preserve data
        });

        // Clean guest staging keys
        localStorage.removeItem('vocabflow_guest_favorites');
        localStorage.removeItem('vocabflow_guest_words');
        localStorage.removeItem('vocabflow_guest_reviews');
      }
    } catch (err) {
      console.warn('Guest data migration completed with notice:', err);
    }
  };

  const refreshProfile = async () => {
    const hadTokens = Boolean(
      localStorage.getItem('vocabflow_access_token') ||
      localStorage.getItem('vocabflow_refresh_token')
    );

    try {
      const res: any = await api.get('/auth/me', { _skipAuthRedirect: true } as any);
      if (res?.success && res.data) {
        setUser(normalizeUser({ ...res.data, isAnonymous: false }));
        setAuthState('AUTHENTICATED');
        if (res.data?.accessToken) {
          localStorage.setItem('vocabflow_access_token', res.data.accessToken);
        }
        return;
      }
    } catch {
      // Fallback to check refresh token before guest session
    }

    // Attempt token recovery via refresh token (from cross-app SSO handoff or cookie)
    const refreshToken = localStorage.getItem('vocabflow_refresh_token');
    if (refreshToken) {
      try {
        const refRes: any = await api.post('/auth/refresh', { refreshToken });
        const newAccess = refRes?.data?.accessToken || refRes?.accessToken;
        const newRefresh = refRes?.data?.refreshToken || refRes?.refreshToken;
        if (newAccess) {
          localStorage.setItem('vocabflow_access_token', newAccess);
          if (newRefresh) {
            localStorage.setItem('vocabflow_refresh_token', newRefresh);
          }
          const retryRes: any = await api.get('/auth/me', { _skipAuthRedirect: true } as any);
          if (retryRes?.success && retryRes.data) {
            setUser(normalizeUser({ ...retryRes.data, isAnonymous: false }));
            setAuthState('AUTHENTICATED');
            return;
          }
        }
      } catch {
        // Refresh failed
      }
    }

    // If user held tokens but session expired or is invalid, logout and push to login!
    if (hadTokens) {
      localStorage.removeItem('vocabflow_access_token');
      localStorage.removeItem('vocabflow_refresh_token');
      sessionStorage.clear();
      setUser(null);
      setAuthState('UNAUTHENTICATED');
      broadcastAuthChange({ type: 'LOGOUT' });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('VOCABFLOW_TOAST', {
            detail: {
              type: 'warning',
              title: 'Phiên đăng nhập đã hết hạn',
              message: 'Phiên làm việc của bạn đã hết hạn. Vui lòng đăng nhập lại.',
            },
          }),
        );
        const path = window.location.pathname;
        if (!path.includes('/login') && !path.includes('/register')) {
          setTimeout(() => {
            window.location.href = `/login?expired=1`;
          }, 300);
        }
      }
      return;
    }

    // Initialize Anonymous Guest Session ONLY for first-time visitors with no tokens
    const anon = await signInAnonymously().catch(() => null);
    // An OAuth callback may finish while the first guest session is being initialized.
    if (localStorage.getItem('vocabflow_access_token')) return;
    const anonUid = anon?.uid || getOrCreateAnonymousUid();
    setUser({
      id: anonUid,
      email: null,
      displayName: anon?.displayName || 'Khách Khám Phá',
      role: 'GUEST',
      isAnonymous: true,
      profile: {
        englishLevel: 'B1',
        targetLevel: 'B2',
        dailyGoal: 20,
      },
      streak: {
        currentStreak: 0,
        longestStreak: 0,
      },
      xp: {
        totalXP: 0,
        currentLevel: 1,
      },
    });
    setAuthState('GUEST');
  };

  // Restore session on app load (supports cross-app SSO handoff, localStorage, and cookie SSO)
  useEffect(() => {
    // 0. Pre-fetch remote Firebase configuration from backend
    fetchRemoteFirebaseConfig().then((cfg) => {
      if (cfg) setIsConfigured(true);
    }).catch(() => {});

    // 1. Ingest SSO tokens from URL if arriving from another sub-app (Admin/Kid)
    ingestSsoTokens();

    // 2. Fetch authenticated profile
    refreshProfile().catch(() => {});

    // 3. Multi-tab synchronization
    const unsubscribe = subscribeAuthChange((payload) => {
      if (payload?.type === 'LOGOUT') {
        setUser(null);
        setAuthState('GUEST');
        localStorage.removeItem('vocabflow_access_token');
        localStorage.removeItem('vocabflow_refresh_token');
      } else if (payload?.type === 'LOGIN' || payload?.type === 'SSO_INGESTED') {
        refreshProfile().catch(() => {});
      }
    });

    return () => unsubscribe();
  }, []);

  const login = async (credentials: { email: string; password: string }) => {
    const res: any = await api.post('/auth/login', credentials);
    if (res?.success) {
      localStorage.setItem('vocabflow_access_token', res.data.accessToken);
      localStorage.setItem('vocabflow_refresh_token', res.data.refreshToken);
      setUser(normalizeUser({ ...res.data.user, isAnonymous: false }));
      setAuthState('AUTHENTICATED');
      broadcastAuthChange({ type: 'LOGIN', user: res.data.user });
      await migrateGuestData(res.data.user.id);
      refreshProfile().catch(() => {});
    }
  };

  const register = async (data: { email: string; password: string; displayName: string }) => {
    const res: any = await api.post('/auth/register', data);
    if (res?.success) {
      localStorage.setItem('vocabflow_access_token', res.data.accessToken);
      localStorage.setItem('vocabflow_refresh_token', res.data.refreshToken);
      setUser(normalizeUser({ ...res.data.user, isAnonymous: false }));
      setAuthState('AUTHENTICATED');
      await migrateGuestData(res.data.user.id);
      refreshProfile().catch(() => {});
    }
  };

  const handleOAuthUserSuccess = async (firebaseUser: FirebaseUserToken) => {
    const providerName = firebaseUser.providerId?.includes('facebook') ? 'facebook' : 'google';
    const params = new URLSearchParams(window.location.search);
    const state = params.get('state');
    if (window.location.pathname === '/login' && params.get('mobile_auth') === 'true' && state) {
      if (!/^[a-f0-9]{64}$/.test(state) || providerName !== params.get('provider') || !firebaseUser.accessToken) {
        throw new Error('Phiên đăng nhập di động không hợp lệ. Hãy thử lại từ ứng dụng.');
      }
      const fragment = new URLSearchParams({ state, idToken: firebaseUser.accessToken });
      const callback = `vn.vocabflow.student://auth-callback#${fragment}`;
      window.dispatchEvent(new CustomEvent('vocabflow:oauth-return', { detail: callback }));
      window.location.assign(callback);
      return;
    }
    const res: any = await api.post('/auth/oauth', {
      provider: providerName,
      providerId: firebaseUser.uid,
      idToken: firebaseUser.accessToken,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      avatar: firebaseUser.photoURL,
    });

    if (res?.data || res?.user) {
      const payload = res.data || res;
      if (!payload.accessToken || !payload.refreshToken || !payload.user) throw new Error('Máy chủ chưa xác nhận phiên đăng nhập.');
      localStorage.setItem('vocabflow_access_token', payload.accessToken);
      localStorage.setItem('vocabflow_refresh_token', payload.refreshToken);
      setUser(normalizeUser({ ...payload.user, isAnonymous: false }));
      setAuthState('AUTHENTICATED');
      await migrateGuestData(payload.user.id);
      refreshProfile().catch(() => {});
    } else {
      throw new Error('Máy chủ chưa xác nhận phiên đăng nhập.');
    }
  };

  const showNativeAuthError = (message: string) => {
    window.dispatchEvent(new CustomEvent('vocabflow:oauth-error', { detail: message }));
    window.dispatchEvent(new CustomEvent('VOCABFLOW_TOAST', {
      detail: { type: 'error', title: 'Đăng nhập', message },
    }));
  };

  // Handle both warm callbacks and links that launch the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      void fetchRemoteFirebaseConfig().catch(() => null).then(() => getRedirectAuthResult())
        .then((result) => result && handleOAuthUserSuccess(result))
        .catch((err) => showNativeAuthError(err?.message || 'Không thể hoàn tất đăng nhập.'));
      return;
    }

    const handleCallback = async (rawUrl: string) => {
      try {
        const pending = readMobileOAuthCallback(rawUrl, localStorage.getItem('vocabflow_native_oauth'));
        if (!pending) return;
        localStorage.removeItem('vocabflow_native_oauth');
        await Browser.close().catch(() => {});
        await handleOAuthUserSuccess({
          accessToken: pending.idToken, uid: '', email: null, displayName: null, photoURL: null,
          isAnonymous: false, providerId: pending.provider === 'facebook' ? 'facebook.com' : 'google.com',
        });
      } catch (err: any) {
        showNativeAuthError(err?.message || 'Không thể hoàn tất đăng nhập. Vui lòng thử lại.');
      }
    };

    let cancelNotice: ReturnType<typeof setTimeout> | undefined;
    const browserFinished = Browser.addListener('browserFinished', () => {
      clearTimeout(cancelNotice);
      cancelNotice = setTimeout(() => {
        if (!localStorage.getItem('vocabflow_native_oauth')) return;
        localStorage.removeItem('vocabflow_native_oauth');
        showNativeAuthError('Bạn đã đóng trang đăng nhập. Hãy chọn Google hoặc Facebook để thử lại.');
      }, 500);
    });
    const callback = App.addListener('appUrlOpen', ({ url }) => void handleCallback(url));
    void callback.then(() => App.getLaunchUrl()).then((launch) => {
      if (launch?.url) void handleCallback(launch.url);
    }).catch(() => {});
    return () => {
      clearTimeout(cancelNotice);
      void browserFinished.then((listener) => listener.remove()).catch(() => {});
      void callback.then((listener) => listener.remove()).catch(() => {});
    };
  }, []);

  const openNativeAuth = async (provider: 'google' | 'facebook') => {
    const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const origin = import.meta.env.VITE_MOBILE_AUTH_WEB_ORIGIN || 'https://app.vocalflow.site';
    const url = new URL('/login', origin);
    if (url.protocol !== 'https:') throw new Error('Trang xác thực di động phải sử dụng HTTPS.');
    url.search = new URLSearchParams({ mobile_auth: 'true', provider, state }).toString();
    localStorage.setItem('vocabflow_native_oauth', JSON.stringify({ state, provider, expiresAt: Date.now() + 10 * 60 * 1000 }));
    try {
      await Browser.open({ url: url.href, windowName: '_system' });
    } catch {
      localStorage.removeItem('vocabflow_native_oauth');
      throw new Error('Không mở được trình duyệt để đăng nhập. Vui lòng thử lại.');
    }
  };

  const loginWithGoogle = async () => {
    if (Capacitor.isNativePlatform()) return openNativeAuth('google');
    const firebaseUser = await signInWithGoogle(new URLSearchParams(window.location.search).get('mobile_auth') === 'true');
    if (firebaseUser) await handleOAuthUserSuccess(firebaseUser);
  };

  const loginWithFacebook = async () => {
    if (Capacitor.isNativePlatform()) return openNativeAuth('facebook');
    const firebaseUser = await signInWithFacebook(new URLSearchParams(window.location.search).get('mobile_auth') === 'true');
    if (firebaseUser) await handleOAuthUserSuccess(firebaseUser);
  };

  const logout: AuthContextType['logout'] = async ({ passwordChanged = false } = {}) => {
    try {
      if (!passwordChanged) {
        await api.post('/auth/logout');
      }
    } catch {
      // Ignored
    } finally {
      localStorage.removeItem('vocabflow_access_token');
      localStorage.removeItem('vocabflow_refresh_token');
      sessionStorage.clear();
      broadcastAuthChange({ type: 'LOGOUT' });

      // Purge IndexedDB offline cache so switching accounts never leaks previous user's data
      await idbClearAllUserData().catch(() => {});

      setUser(null);
      setAuthState('GUEST');

      if (typeof window !== 'undefined') {
        if (!passwordChanged) {
          window.dispatchEvent(
            new CustomEvent('VOCABFLOW_TOAST', {
              detail: {
                type: 'info',
                title: 'Đã đăng xuất',
                message: 'Bạn đã đăng xuất an toàn. Toàn bộ phiên và token đã được xóa sạch.',
              },
            }),
          );
        }
        window.location.href = passwordChanged ? '/login?passwordChanged=1' : '/login';
      }
    }
  };

  const contextValue = useMemo<AuthContextType>(
    () => ({
      user,
      loading: authState === 'AUTH_LOADING',
      authState,
      isGuest: authState === 'GUEST' || (user?.isAnonymous ?? false),
      theme,
      loginPromptOpen,
      loginPromptReason,
      firebaseConfigModalOpen,
      isFirebaseConfigured: isConfigured,
      openFirebaseConfigModal,
      closeFirebaseConfigModal,
      toggleTheme,
      promptLogin,
      closeLoginPrompt,
      login,
      register,
      loginWithGoogle,
      loginWithFacebook,
      logout,
      refreshProfile,
      migrateGuestData,
    }),
    [
      user,
      authState,
      theme,
      loginPromptOpen,
      loginPromptReason,
      firebaseConfigModalOpen,
      isConfigured,
    ],
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
      <FirebaseConfigModal
        isOpen={firebaseConfigModalOpen}
        onClose={closeFirebaseConfigModal}
        onSuccess={closeFirebaseConfigModal}
      />
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
