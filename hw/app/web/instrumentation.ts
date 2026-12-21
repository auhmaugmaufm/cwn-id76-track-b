export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { getSessionSecret } = await import('@/lib/session-secret');
    if (!getSessionSecret()) console.error('[auth] SESSION_SECRET is not set: login is disabled (503) and no session will be issued or accepted');
    const { startDispatcher } = await import('@/lib/dispatcher');
    startDispatcher();
  }
}
