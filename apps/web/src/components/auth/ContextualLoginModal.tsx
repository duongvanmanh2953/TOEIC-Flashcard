import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ModalPortal } from '../common/ModalPortal';
import { arenaLoginReturn } from '@vocabflow/shared/src/arena/arenaLoginReturn';
import { VocabFlowLogo } from '@vocabflow/shared';
import { X } from 'lucide-react';

export const ContextualLoginModal: React.FC = () => {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const { authState, loginPromptOpen, loginPromptReason, promptLogin, closeLoginPrompt, loginWithGoogle, loginWithFacebook } = useAuth();
  const [loadingProvider, setLoadingProvider] = useState<'google' | 'facebook' | null>(null);
  const [error, setError] = useState('');
  const [awaitingCallback, setAwaitingCallback] = useState(false);

  useEffect(() => {
    if (loginPromptOpen && authState === 'AUTHENTICATED') {
      setError('');
      setAwaitingCallback(false);
      closeLoginPrompt();
    }
  }, [authState, closeLoginPrompt, loginPromptOpen]);

  useEffect(() => {
    const onOAuthError = (event: Event) => {
      setAwaitingCallback(false);
      setError((event as CustomEvent<string>).detail || 'Không thể hoàn tất đăng nhập.');
      if (!loginPromptOpen && authState !== 'AUTHENTICATED' && arenaLoginReturn(pathname + search)) {
        promptLogin('Tiếp tục đăng nhập vào Đấu trường');
      }
    };
    window.addEventListener('vocabflow:oauth-error', onOAuthError);
    return () => window.removeEventListener('vocabflow:oauth-error', onOAuthError);
  }, [authState, loginPromptOpen, pathname, promptLogin, search]);

  if (!loginPromptOpen || authState === 'AUTHENTICATED') return null;

  const resetPrompt = () => {
    setError('');
    setAwaitingCallback(false);
    closeLoginPrompt();
  };

  const dismiss = () => {
    resetPrompt();
    if (pathname !== '/games') return;
    const query = new URLSearchParams(search);
    if (!query.has('arenaAction')) return;
    query.delete('arenaAction');
    navigate({ pathname, search: query.toString(), hash }, { replace: true });
  };

  const openAccountPage = (path: '/login' | '/register') => {
    const redirect = arenaLoginReturn(pathname + search + hash);
    resetPrompt();
    navigate(redirect ? path + '?' + new URLSearchParams({ redirect }) : path);
  };

  const signIn = async (provider: 'google' | 'facebook') => {
    setError('');
    setAwaitingCallback(false);
    setLoadingProvider(provider);
    try {
      await (provider === 'google' ? loginWithGoogle() : loginWithFacebook());
      setAwaitingCallback(true);
    } catch (error) {
      const failure = error as { isOffline?: boolean; message?: string } | null;
      setError(failure?.isOffline
        ? 'Không kết nối được máy chủ. Vui lòng thử lại.'
        : failure?.message || 'Không thể hoàn tất đăng nhập. Vui lòng thử lại.');
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <ModalPortal isOpen={loginPromptOpen} onClose={dismiss} ariaLabelledBy="contextual-login-title">
      <div
        className="m-auto relative w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          aria-label="Đóng đăng nhập"
          onClick={dismiss}
          className="absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Icon & Heading */}
        <div className="text-center space-y-3 pt-2">
          <div className="mx-auto flex items-center justify-center">
            <VocabFlowLogo size="xl" className="w-14 h-14 shadow-lg shadow-indigo-500/20" />
          </div>

          <div>
            <h3 id="contextual-login-title" className="text-xl font-bold text-slate-900 dark:text-white leading-snug">
              {loginPromptReason || 'Lưu Tiến Trình Học Của Bạn'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              Chọn cách đăng nhập để tiếp tục và lưu tiến độ vào tài khoản VocabFlow.
            </p>
          </div>
        </div>

        {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-100">{error}</p>}
        {!error && (loadingProvider || awaitingCallback) && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{loadingProvider ? 'Đang chờ xác nhận đăng nhập…' : 'Hoàn tất đăng nhập trong cửa sổ Google hoặc Facebook.'}</p>}

        {/* OAuth Buttons */}
        <div className="space-y-3 pt-2">
          {/* Google Button */}
          <button
            onClick={() => void signIn('google')}
            disabled={loadingProvider !== null}
            className="w-full min-h-11 py-3 px-4 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm border border-slate-300 dark:border-slate-700 shadow-xs flex items-center justify-center gap-3 transition disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            <span>
              {loadingProvider === 'google' ? 'Đang kết nối Google...' : 'Tiếp tục với Google'}
            </span>
          </button>

          {/* Facebook Button */}
          <button
            onClick={() => void signIn('facebook')}
            disabled={loadingProvider !== null}
            className="w-full min-h-11 py-3 px-4 rounded-2xl bg-[#1464cc] hover:bg-[#1055b2] text-white font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-3 transition disabled:opacity-50"
          >
            <img src="/facebook-logo.png" alt="" className="w-4 h-4 object-contain shrink-0" />
            <span>
              {loadingProvider === 'facebook' ? 'Đang kết nối Facebook...' : 'Tiếp tục với Facebook'}
            </span>
          </button>

          {/* Email / Password Options */}
          <div className="pt-2 flex items-center justify-center gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <button
              onClick={() => openAccountPage('/login')}
              className="min-h-11 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline transition"
            >
              Đăng nhập với Email
            </button>
            <span>•</span>
            <button
              onClick={() => openAccountPage('/register')}
              className="min-h-11 text-indigo-600 dark:text-indigo-400 hover:underline transition font-bold"
            >
              Tạo tài khoản mới
            </button>
          </div>

          {/* Maybe Later Button (Dismiss without friction) */}
          <div className="pt-1 text-center">
            <button
              onClick={dismiss}
              className="min-h-11 px-4 text-xs font-medium text-slate-500 dark:text-slate-300 hover:text-slate-600 dark:hover:text-slate-200 transition"
            >
              Để sau
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
