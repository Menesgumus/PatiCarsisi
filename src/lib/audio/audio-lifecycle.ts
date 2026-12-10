import { useSettingsStore } from '@/stores/use-settings-store';
import { AudioEngine } from './audio-engine';

export interface AudioLifecycleHooks {
  onGestureChange?: (active: boolean) => void;
}

/** One owner per app mount. An effect replay creates no browser audio resources. */
export function mountAudioLifecycle(
  engine = new AudioEngine(),
  hooks: AudioLifecycleHooks = {},
): () => void {
  if (typeof window === 'undefined') return () => engine.dispose();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let pageActive = true;
  let gesture = false;
  let active = true;
  let attempted = false;
  let gestureEnd: ReturnType<typeof setTimeout> | undefined;

  const setGesture = (next: boolean) => {
    gesture = next;
    hooks.onGestureChange?.(next);
  };

  const syncForeground = () => engine.setForeground(
    pageActive && document.visibilityState === 'visible' && document.hasFocus(),
  );
  const unlock = () => {
    if (!active || !useSettingsStore.getState().hydrated || attempted) return;
    const { musicEnabled, musicVolume, sfxEnabled, sfxVolume } = useSettingsStore.getState();
    if (!(musicEnabled && musicVolume > 0) && !(sfxEnabled && sfxVolume > 0)) return;
    attempted = true;
    syncForeground();
    void engine.unlock();
  };
  const activate = (event: Event) => {
    if (!event.isTrusted) return;
    setGesture(true);
    attempted = false;
    // A trusted click can enable the first channel or switch music scenes in React's commit.
    clearTimeout(gestureEnd);
    gestureEnd = setTimeout(() => { setGesture(false); }, 0);
    unlock();
  };
  const subscribe = useSettingsStore.subscribe((next, previous) => {
    if (!next.hydrated) return;
    if (!previous.hydrated || next.musicEnabled !== previous.musicEnabled) engine.setMusicEnabled(next.musicEnabled);
    if (!previous.hydrated || next.sfxEnabled !== previous.sfxEnabled) engine.setSfxEnabled(next.sfxEnabled);
    if (!previous.hydrated || next.musicVolume !== previous.musicVolume) engine.setMusicVolume(next.musicVolume);
    if (!previous.hydrated || next.sfxVolume !== previous.sfxVolume) engine.setSfxVolume(next.sfxVolume);
    if (gesture) unlock();
  });
  const initial = useSettingsStore.getState();
  engine.setMusicEnabled(initial.musicEnabled);
  engine.setSfxEnabled(initial.sfxEnabled);
  engine.setMusicVolume(initial.musicVolume);
  engine.setSfxVolume(initial.sfxVolume);
  syncForeground();

  document.addEventListener('click', activate, { ...options, capture: true });
  document.addEventListener('keydown', (event) => {
    if (!event.repeat && event.target instanceof HTMLInputElement && event.target.type === 'range' &&
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) activate(event);
  }, { ...options, capture: true });
  document.addEventListener('visibilitychange', syncForeground, options);
  window.addEventListener('blur', () => engine.setForeground(false), options);
  window.addEventListener('focus', syncForeground, options);
  window.addEventListener('pagehide', () => {
    pageActive = false;
    engine.setForeground(false);
  }, options);
  window.addEventListener('pageshow', () => {
    pageActive = true;
    syncForeground();
  }, options);

  return () => {
    if (!active) return;
    active = false;
    clearTimeout(gestureEnd);
    setGesture(false);
    listeners.abort();
    subscribe();
    engine.dispose();
  };
}
