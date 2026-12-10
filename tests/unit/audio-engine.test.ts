import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUDIO_ASSETS, MUSIC_IDS, SFX_IDS, type AudioCatalog } from '@/game-data/audio-assets';
import { AUDIO_LIMITS, AudioEngine, type AudioPlatform } from '@/lib/audio/audio-engine';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((accept) => { resolve = accept; });
  return { promise, resolve };
}

const wav = (bytes = 4) => new Response(new ArrayBuffer(bytes));
const pcm = (length = 7200, numberOfChannels = 1) => ({ length, numberOfChannels }) as AudioBuffer;
const catalog = {
  ...AUDIO_ASSETS,
  'coin-gain': { kind: 'sfx', status: 'planned' },
  'fixture-sfx': { kind: 'sfx', status: 'test-fixture', url: '/fx.wav' },
  'fixture-music': { kind: 'music', status: 'test-fixture', url: '/music.wav' },
  'ui-select': { kind: 'sfx', status: 'available', url: '/select.wav' },
  'dice-roll': { kind: 'sfx', status: 'available', url: '/dice.wav' },
  m01: { kind: 'music', status: 'available', url: '/menu.wav' },
  m02: { kind: 'music', status: 'available', url: '/board.wav' },
} as const satisfies AudioCatalog;

function setup() {
  class Param {
    value = 1;
    cancelScheduledValues = vi.fn();
    cancelAndHoldAtTime = vi.fn();
    setValueAtTime = vi.fn((value: number) => { this.value = value; });
    linearRampToValueAtTime = vi.fn((value: number) => { this.value = value; });
  }
  const gains: { gain: Param; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  const createGain = vi.fn(() => {
    const node = { gain: new Param(), connect: vi.fn(), disconnect: vi.fn() };
    gains.push(node);
    return node;
  });
  const createSource = vi.fn(() => ({
    buffer: null, onended: null, start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn(),
  }));
  const createMediaSource = vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn() }));
  class Context extends EventTarget {
    state = 'suspended';
    currentTime = 1;
    destination = {};
    createGain = createGain;
    createBufferSource = createSource;
    createMediaElementSource = createMediaSource;
    decodeAudioData = vi.fn(async () => pcm());
    resume = vi.fn(async () => { this.state = 'running'; });
    close = vi.fn(async () => { this.state = 'closed'; });
    override removeEventListener = vi.fn(super.removeEventListener);
  }
  class Media extends EventTarget {
    paused = true;
    ended = false;
    src = '';
    loop = false;
    preload = '';
    error: MediaError | null = null;
    play = vi.fn(async () => { this.paused = false; });
    pause = vi.fn(() => { this.paused = true; });
    load = vi.fn();
    hasAttribute = (name: string) => name === 'src' && this.src !== '';
    removeAttribute = () => { this.src = ''; };
    override removeEventListener = vi.fn(super.removeEventListener);
  }
  const context = new Context();
  const media = new Media();
  const io = {
    createContext: vi.fn((): AudioContext | undefined => context as unknown as AudioContext),
    createMedia: vi.fn(() => media as unknown as HTMLAudioElement),
    fetch: vi.fn<AudioPlatform['fetch']>(async () => wav()),
    now: vi.fn(() => 0),
  };
  const engine = new AudioEngine(catalog, io);
  return { engine, io, context, media, gains, createSource, createMediaSource };
}

afterEach(() => vi.useRealTimers());

describe('audio foundation', () => {
  it('imports on Node, skips planned assets and tolerates missing browser APIs', async () => {
    expect(typeof window).toBe('undefined');
    expect(SFX_IDS).toHaveLength(30);
    expect(MUSIC_IDS).toHaveLength(6);
    const engine = new AudioEngine({
      ...AUDIO_ASSETS,
      m01: { kind: 'music', status: 'planned' },
      'ui-click': { kind: 'sfx', status: 'planned' },
    });
    await expect(engine.unlock()).resolves.toBeUndefined();
    expect(engine.playMusic('m01')).toBe(false);
    await expect(engine.playSfx('ui-click')).resolves.toBe(false);
    expect(() => engine.dispose()).not.toThrow();
  });

  it('defers all resources until activation, then synchronously starts resume and media play once', async () => {
    const { engine, io, context, media, createMediaSource } = setup();
    engine.playMusic('fixture-music');
    expect(await engine.playSfx('fixture-sfx')).toBe(false);
    expect(io.createContext).not.toHaveBeenCalled();
    expect(io.createMedia).not.toHaveBeenCalled();
    expect(io.fetch).not.toHaveBeenCalled();
    const unlock = engine.unlock();
    const duplicate = engine.unlock();
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(media.play).toHaveBeenCalledTimes(1);
    expect(media.preload).toBe('none');
    await Promise.all([unlock, duplicate]);
    expect(createMediaSource).toHaveBeenCalledTimes(1);
    expect(io.fetch).not.toHaveBeenCalled();
    expect(await engine.playSfx('coin-gain')).toBe(false);
    expect(io.fetch).not.toHaveBeenCalled();
    engine.dispose();
    engine.dispose();
    expect(context.close).toHaveBeenCalledTimes(1);
    expect(context.removeEventListener).toHaveBeenCalledWith('statechange', expect.any(Function));
    expect(media.removeEventListener).toHaveBeenCalledWith('error', expect.any(Function));
  });

  it('does not allocate a context with both channels silent and retries a rejected resume only on unlock', async () => {
    const { engine, io, context } = setup();
    engine.setMusicEnabled(false);
    engine.setSfxVolume(0);
    await engine.unlock();
    expect(io.createContext).not.toHaveBeenCalled();
    engine.setSfxVolume(65);
    context.resume.mockRejectedValueOnce(new Error('Permission denied'));
    await engine.unlock();
    expect(await engine.playSfx('fixture-sfx')).toBe(false);
    expect(context.resume).toHaveBeenCalledTimes(1);
    await engine.unlock();
    expect(await engine.playSfx('fixture-sfx')).toBe(true);
    expect(io.createContext).toHaveBeenCalledTimes(1);
    expect(context.resume).toHaveBeenCalledTimes(2);
    engine.dispose();
  });

  it('clears a denied media request and supports trusted retry on the same media element', async () => {
    const { engine, media, createMediaSource } = setup();
    media.play.mockRejectedValueOnce(new Error('NotAllowedError'));
    engine.playMusic('fixture-music');
    await engine.unlock();
    expect(media.src).toBe('');
    engine.setMusicVolume(51);
    expect(media.play).toHaveBeenCalledTimes(1);
    await engine.unlock();
    expect(media.play).toHaveBeenCalledTimes(2);
    expect(media.src).toBe('/music.wav');
    expect(createMediaSource).toHaveBeenCalledTimes(1);
    engine.dispose();
  });

  it('preserves independent channel gains, clears media on music mute and stops voices on SFX zero', async () => {
    const { engine, media, gains, createSource } = setup();
    engine.playMusic('fixture-music', { loop: false });
    await engine.unlock();
    expect(media.loop).toBe(false);
    engine.playMusic('fixture-music', { loop: true });
    expect(media.play).toHaveBeenCalledTimes(1);
    expect(media.loop).toBe(true);
    engine.setMusicVolume(32);
    engine.setSfxVolume(71);
    expect(gains[2]!.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.32, 1.05);
    expect(gains[1]!.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.71, 1.05);
    engine.setMusicEnabled(false);
    expect(media.src).toBe('');
    expect(media.load).toHaveBeenCalled();
    expect(gains[2]!.gain.value).toBe(0);
    expect(await engine.playSfx('fixture-sfx')).toBe(true);
    engine.setMusicEnabled(true);
    expect(gains[2]!.gain.value).toBe(0.32);
    engine.setSfxVolume(0);
    expect(createSource.mock.results[0]!.value.stop).toHaveBeenCalledOnce();
    expect(gains[1]!.gain.value).toBe(0);
    expect(media.paused).toBe(false);
    expect(await engine.playSfx('fixture-sfx')).toBe(false);
    engine.setMusicVolume(0);
    expect(media.src).toBe('');
    engine.dispose();
  });

  it('shares same-file loads, drops a third cold load and enforces cooldown and expiry', async () => {
    const { engine, io, context } = setup();
    const fetch = deferred<Response>();
    io.fetch.mockReturnValue(fetch.promise);
    await engine.unlock();
    const first = engine.playSfx('fixture-sfx');
    const duplicate = engine.playSfx('fixture-sfx', { cooldownMs: 0 });
    const select = engine.playSfx('ui-select', { maxDelayMs: 20 });
    expect(await engine.playSfx('dice-roll')).toBe(false);
    expect(await engine.playSfx('fixture-sfx')).toBe(false);
    expect(io.fetch).toHaveBeenCalledTimes(2);
    io.now.mockReturnValue(21);
    // The shared response is separately supplied for each distinct URL in this test.
    const data = new ArrayBuffer(4);
    fetch.resolve({ ok: true, arrayBuffer: async () => data.slice(0) } as Response);
    expect(await Promise.all([first, duplicate, select])).toEqual([true, true, false]);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(2);
    engine.dispose();
  });

  it('treats HTTP and decode errors as silence', async () => {
    const { engine, io, context } = setup();
    await engine.unlock();
    io.fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(await engine.playSfx('fixture-sfx')).toBe(false);
    expect(context.decodeAudioData).not.toHaveBeenCalled();
    context.decodeAudioData.mockRejectedValueOnce(new Error('Invalid audio'));
    expect(await engine.playSfx('fixture-sfx', { cooldownMs: 0 })).toBe(false);
    engine.dispose();
  });

  it('evicts idle PCM buffers by byte size and rejects oversized decodes', async () => {
    const { engine, context, io } = setup();
    await engine.unlock();
    context.decodeAudioData.mockImplementation(async () => pcm(AUDIO_LIMITS.bufferBytes / 8 + 1));
    expect(await engine.playSfx('fixture-sfx')).toBe(true);
    engine.stopAllSfx();
    expect(await engine.playSfx('ui-select')).toBe(true);
    engine.stopAllSfx();
    expect(await engine.playSfx('fixture-sfx')).toBe(true);
    expect(io.fetch.mock.calls.map(([url]) => url)).toEqual(['/fx.wav', '/select.wav', '/fx.wav']);
    context.decodeAudioData.mockResolvedValueOnce(pcm(AUDIO_LIMITS.bufferBytes / 4 + 1));
    expect(await engine.playSfx('dice-roll')).toBe(false);
    engine.dispose();
  });

  it('limits voices to four and one low-priority effect, with priority preemption', async () => {
    const { engine, createSource } = setup();
    await engine.unlock();
    expect(await engine.playSfx('fixture-sfx', { priority: 'low', cooldownMs: 0 })).toBe(true);
    expect(await engine.playSfx('fixture-sfx', { priority: 'low', cooldownMs: 0 })).toBe(false);
    for (let i = 0; i < 3; i++) {
      expect(await engine.playSfx('fixture-sfx', { cooldownMs: 0 })).toBe(true);
    }
    expect(await engine.playSfx('fixture-sfx', { priority: 'low', cooldownMs: 0 })).toBe(false);
    expect(createSource).toHaveBeenCalledTimes(4);
    expect(await engine.playSfx('fixture-sfx', { priority: 'high', cooldownMs: 0 })).toBe(true);
    expect(createSource.mock.results[0]!.value.stop).toHaveBeenCalledOnce();
    expect(createSource.mock.results.slice(1).every(({ value }) => value.stop.mock.calls.length === 0)).toBe(true);
    engine.dispose();
  });

  it('ignores late decodes after mute/unmute or disposal', async () => {
    const { engine, context, createSource } = setup();
    const decoding = deferred<AudioBuffer>();
    context.decodeAudioData.mockReturnValue(decoding.promise);
    await engine.unlock();
    const cue = engine.playSfx('fixture-sfx');
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledOnce());
    engine.setSfxEnabled(false);
    engine.setSfxEnabled(true);
    decoding.resolve(pcm());
    expect(await cue).toBe(false);
    const another = deferred<AudioBuffer>();
    context.decodeAudioData.mockReturnValue(another.promise);
    const pending = engine.playSfx('fixture-sfx');
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledTimes(2));
    engine.dispose();
    another.resolve(pcm());
    expect(await pending).toBe(false);
    expect(createSource).not.toHaveBeenCalled();
  });

  it('fades to the last requested track and suspends both channels when hidden', async () => {
    vi.useFakeTimers();
    const { engine, media, createSource, createMediaSource } = setup();
    engine.playMusic('fixture-music');
    await engine.unlock();
    engine.playMusic('m01');
    engine.playMusic('m02');
    expect(media.src).toBe('/music.wav');
    await vi.advanceTimersByTimeAsync(80);
    expect(media.src).toBe('/board.wav');
    expect(media.play).toHaveBeenCalledTimes(2);
    expect(createMediaSource).toHaveBeenCalledTimes(1);
    expect(await engine.playSfx('fixture-sfx')).toBe(true);
    engine.setForeground(false);
    expect(media.paused).toBe(true);
    expect(createSource.mock.results[0]!.value.stop).toHaveBeenCalledOnce();
    expect(await engine.playSfx('fixture-sfx')).toBe(false);
    engine.setForeground(true);
    expect(media.play).toHaveBeenCalledTimes(3);
    expect(createSource).toHaveBeenCalledOnce();
    engine.stopMusic();
    expect(media.src).toBe('');
    engine.dispose();
  });

  it('leaves a finished one-shot track silent on foreground return and repeated activation', async () => {
    const { engine, media } = setup();
    engine.playMusic('fixture-music', { loop: false });
    await engine.unlock();
    media.ended = true;
    media.paused = true;
    engine.setForeground(false);
    engine.setForeground(true);
    engine.playMusic('fixture-music', { loop: false });
    await engine.unlock();
    expect(media.play).toHaveBeenCalledOnce();
    engine.dispose();
  });

  it('ignores an older pending media result after a new track has been requested', async () => {
    const { engine, media, gains } = setup();
    const first = deferred<void>();
    media.play.mockReturnValueOnce(first.promise);
    engine.playMusic('fixture-music');
    await engine.unlock();
    engine.playMusic('m01');
    expect(media.src).toBe('');
    await engine.unlock();
    expect(media.src).toBe('/menu.wav');
    const fades = gains[3]!.gain.linearRampToValueAtTime.mock.calls.length;
    first.resolve();
    await Promise.resolve();
    expect(media.src).toBe('/menu.wav');
    expect(gains[3]!.gain.linearRampToValueAtTime).toHaveBeenCalledTimes(fades);
    engine.dispose();
  });

  it('cleans up a Strict Mode-style abandoned mount before another owner unlocks', async () => {
    const first = setup();
    first.engine.dispose();
    await first.engine.unlock();
    expect(first.io.createContext).not.toHaveBeenCalled();
    const second = setup();
    await Promise.all([second.engine.unlock(), second.engine.unlock()]);
    expect(second.io.createContext).toHaveBeenCalledTimes(1);
    second.context.state = 'interrupted';
    second.context.dispatchEvent(new Event('statechange'));
    expect(await second.engine.playSfx('fixture-sfx')).toBe(false);
    second.engine.dispose();
  });

  it('plays an SFX triggered synchronously in the first trusted gesture after pending unlock settles', async () => {
    const { engine, context, io } = setup();
    const resumeGate = deferred<void>();
    context.resume.mockImplementationOnce(async () => {
      await resumeGate.promise;
      context.state = 'running';
    });

    const unlockPromise = engine.unlock();
    // Simulates React onClick firing synchronously in the same gesture as capture-phase unlock.
    const firstClickSfx = engine.playSfx('fixture-sfx');
    expect(io.fetch).not.toHaveBeenCalled();

    resumeGate.resolve();
    await unlockPromise;
    expect(await firstClickSfx).toBe(true);
    expect(io.createContext).toHaveBeenCalledTimes(1);
    expect(io.fetch).toHaveBeenCalledTimes(1);
    engine.dispose();
  });

  it('synchronously marks unlocked when AudioContext starts in running state during activation', async () => {
    const { engine, context } = setup();
    context.state = 'running';
    void engine.unlock();
    expect(context.resume).not.toHaveBeenCalled();
    expect(await engine.playSfx('fixture-sfx')).toBe(true);
    engine.dispose();
  });

  it('drops an SFX waiting on pendingUnlock if muted, expired, or rejected before unlock finishes', async () => {
    const { engine, context, io } = setup();

    // Case 1: muted while waiting for pendingUnlock
    const muteGate = deferred<void>();
    context.resume.mockImplementationOnce(async () => {
      await muteGate.promise;
      context.state = 'running';
    });
    const u1 = engine.unlock();
    const sfxMuted = engine.playSfx('fixture-sfx');
    engine.setSfxEnabled(false);
    engine.setSfxEnabled(true);
    muteGate.resolve();
    await u1;
    expect(await sfxMuted).toBe(false);
    expect(io.fetch).not.toHaveBeenCalled();

    // Case 2: unlock fails (autoplay denied) -> silent false, no fetch
    const second = setup();
    second.context.resume.mockRejectedValueOnce(new Error('NotAllowedError'));
    const u2 = second.engine.unlock();
    const sfxDenied = second.engine.playSfx('fixture-sfx');
    await u2;
    expect(await sfxDenied).toBe(false);
    expect(second.io.fetch).not.toHaveBeenCalled();

    // Case 3: unlock takes longer than maxDelayMs -> stale cue dropped
    const third = setup();
    const slowGate = deferred<void>();
    third.context.resume.mockImplementationOnce(async () => {
      await slowGate.promise;
      third.context.state = 'running';
    });
    const u3 = third.engine.unlock();
    const sfxExpired = third.engine.playSfx('fixture-sfx', { maxDelayMs: 50 });
    third.io.now.mockReturnValue(80);
    slowGate.resolve();
    await u3;
    expect(await sfxExpired).toBe(false);
    expect(third.io.fetch).not.toHaveBeenCalled();

    engine.dispose();
    second.engine.dispose();
    third.engine.dispose();
  });
});
