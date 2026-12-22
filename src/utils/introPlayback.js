const INTRO_PLAYED_STORAGE_KEY = 'reelist_intro_played_user';

export function consumeLoginIntro(userId) {
  if (!userId) return false;
  try {
    if (typeof localStorage !== 'undefined') {
      const alreadyPlayedFor = localStorage.getItem(INTRO_PLAYED_STORAGE_KEY);
      if (alreadyPlayedFor === String(userId)) {
        return false;
      }
      localStorage.setItem(INTRO_PLAYED_STORAGE_KEY, String(userId));
    }
  } catch {
    // Ignore storage errors cleanly
  }
  return true;
}

export function clearLoginIntroPlayed() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(INTRO_PLAYED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors cleanly
  }
}
