// @vitest-environment happy-dom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContextualLoginModal } from '../components/auth/ContextualLoginModal';

const auth = vi.hoisted(() => ({
  authState: 'GUEST',
  loginPromptOpen: true,
  closeLoginPrompt: vi.fn(),
  loginWithGoogle: vi.fn(),
  loginWithFacebook: vi.fn(),
}));

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));

afterEach(() => {
  cleanup();
  auth.authState = 'GUEST';
  vi.resetAllMocks();
});

describe('Contextual social sign-in', () => {
  const modal = <MemoryRouter><ContextualLoginModal /></MemoryRouter>;

  it('shows a failed Google exchange inside the modal and allows retrying', async () => {
    auth.loginWithGoogle.mockRejectedValueOnce({ isOffline: true });
    render(modal);

    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục với Google' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ');
    expect(screen.getByRole('button', { name: 'Tiếp tục với Google' })).toBeEnabled();
    expect(auth.closeLoginPrompt).not.toHaveBeenCalled();
  });

  it('keeps Facebook open until the app session is authenticated', async () => {
    auth.loginWithFacebook.mockResolvedValueOnce(undefined);
    const { rerender } = render(modal);

    const facebook = screen.getByRole('button', { name: /Tiếp tục với Facebook/ });
    fireEvent.click(facebook);
    await vi.waitFor(() => expect(facebook).toBeEnabled());
    expect(auth.closeLoginPrompt).not.toHaveBeenCalled();

    auth.authState = 'AUTHENTICATED';
    rerender(<MemoryRouter><ContextualLoginModal /></MemoryRouter>);
    expect(auth.closeLoginPrompt).toHaveBeenCalledOnce();
  });
});
