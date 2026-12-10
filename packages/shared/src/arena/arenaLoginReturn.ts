// Arena sign-in links can only return to the lobby or a room in this app.
export function arenaLoginReturn(path: string | null): string | undefined {
  if (!path || !/^\/games(?:\/room\/[a-z\d_-]+)?(?:[?#]|$)/i.test(path) || /[\\\r\n]/.test(path)) return;
  const { pathname, search, hash } = new URL(path, 'https://vocabflow.local');
  return pathname + search + hash;
}
