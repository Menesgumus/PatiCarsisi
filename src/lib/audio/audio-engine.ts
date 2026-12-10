import { AUDIO_ASSETS, type AudioCatalog, type MusicAssetId, type SfxAssetId } from '@/game-data/audio-assets';
import type { AudioAsset, AudioPriority, MusicOptions, SfxOptions } from '@/types/audio';

export const AUDIO_LIMITS = { bufferBytes: 3 * 1024 * 1024, voices: 4, lowVoices: 1, loads: 2 } as const;
const fadeMs = 80;
const priorities: Record<AudioPriority, number> = { low: 0, normal: 1, high: 2 };

export interface AudioPlatform {
  createContext(): AudioContext | undefined;
  createMedia(): HTMLAudioElement;
  fetch(url: string, signal: AbortSignal): Promise<Response>;
  now(): number;
}

const browserPlatform: AudioPlatform = {
  createContext: () => typeof window !== 'undefined' && typeof window.AudioContext === 'function'
    ? new window.AudioContext()
    : undefined,
  createMedia: () => document.createElement('audio'),
  fetch: (url, signal) => fetch(url, { signal }),
  now: () => performance.now(),
};

type Graph = {
  context: AudioContext;
  master: GainNode;
  sfx: GainNode;
  music: GainNode;
  fade: GainNode;
};
type Voice = { source: AudioBufferSourceNode; priority: AudioPriority; url: string };
type BufferEntry = { buffer: AudioBuffer; bytes: number };
type Load = { controller: AbortController; promise: Promise<AudioBuffer | undefined> };
type Track = { id: MusicAssetId; url: string; loop: boolean };

export class AudioEngine {
  private graph?: Graph;
  private media?: HTMLAudioElement;
  private mediaSource?: MediaElementAudioSourceNode;
  private disposed = false;
  private foreground = true;
  private unlocked = false;
  private pendingUnlock?: Promise<void>;
  private musicGranted = false;
  private musicEnabled = true;
  private sfxEnabled = true;
  private musicVolume = 45;
  private sfxVolume = 65;
  private target?: Track;
  private current?: Track;
  private musicRequest = 0;
  private musicPending = false;
  private switching?: ReturnType<typeof setTimeout>;
  private sfxGeneration = 0;
  private readonly voices = new Set<Voice>();
  private readonly buffers = new Map<string, BufferEntry>();
  private bufferBytes = 0;
  private readonly loads = new Map<string, Load>();
  private activeLoads = 0;
  private readonly lastCue = new Map<SfxAssetId, number>();

  constructor(
    private readonly assets: AudioCatalog = AUDIO_ASSETS,
    private readonly platform: AudioPlatform = browserPlatform,
  ) {}

  /** Call in the stack of a trusted activation. Both browser permission calls are synchronous to it. */
  unlock(): Promise<void> {
    if (this.disposed || !this.foreground || (!this.sfxAudible && !this.musicAudible)) {
      return Promise.resolve();
    }
    const graph = this.graph ?? this.initialize();
    if (!graph) return Promise.resolve();

    if (graph.context.state === 'running') {
      this.unlocked = true;
    } else if (!this.pendingUnlock) {
      try {
        const resumed = graph.context.resume();
        this.pendingUnlock = resumed.then(() => {
          if (!this.disposed) this.unlocked = graph.context.state === 'running';
        }, () => {
          this.unlocked = false;
        }).finally(() => { this.pendingUnlock = undefined; });
      } catch {
        this.unlocked = false;
      }
    }
    this.startMusic(true);
    return this.pendingUnlock ?? Promise.resolve();
  }

  async playSfx(id: SfxAssetId, options: SfxOptions = {}): Promise<boolean> {
    const asset = this.source(id, 'sfx');
    const graph = this.graph;
    if (!asset || !graph || this.disposed || !this.foreground || !this.sfxAudible) return false;

    const started = this.platform.now();
    const maxDelayMs = options.maxDelayMs ?? 350;
    const generation = this.sfxGeneration;

    if (!this.canPlaySfx()) {
      const pending = this.pendingUnlock;
      if (!pending) return false;
      await pending.catch(() => {});
      if (
        generation !== this.sfxGeneration ||
        !this.canPlaySfx() ||
        this.platform.now() - started > maxDelayMs
      ) {
        return false;
      }
    }

    const cueNow = this.platform.now();
    if (cueNow - (this.lastCue.get(id) ?? -Infinity) < (options.cooldownMs ?? 120)) return false;
    this.lastCue.set(id, cueNow);

    const buffer = await this.loadBuffer(asset.url, graph.context);
    if (!buffer || generation !== this.sfxGeneration || !this.canPlaySfx() ||
      this.platform.now() - started > maxDelayMs) return false;

    const priority = options.priority ?? 'normal';
    if (priority === 'low' && [...this.voices].some((voice) => voice.priority === 'low')) return false;
    if (this.voices.size >= AUDIO_LIMITS.voices) {
      const candidate = [...this.voices].reduce((lowest, voice) =>
        priorities[voice.priority] < priorities[lowest.priority] ? voice : lowest);
      if (priorities[candidate.priority] >= priorities[priority]) return false;
      this.releaseVoice(candidate, true);
    }

    let voice: Voice | undefined;
    try {
      const source = graph.context.createBufferSource();
      voice = { source, priority, url: asset.url };
      source.buffer = buffer;
      source.connect(graph.sfx);
      const liveVoice = voice;
      source.onended = () => this.releaseVoice(liveVoice, false);
      this.voices.add(voice);
      source.start();
      return true;
    } catch {
      if (voice) this.releaseVoice(voice, true);
      return false;
    }
  }

  playMusic(id: MusicAssetId, options: MusicOptions = {}): boolean {
    const asset = this.source(id, 'music');
    if (!asset || this.disposed) return false;
    this.target = { id, url: asset.url, loop: options.loop ?? true };
    if (this.current?.id === id) {
      this.cancelSwitch();
      this.current = this.target;
      if (this.media) this.media.loop = this.target.loop;
      this.rampFade(this.media?.paused ? 0 : 1);
    } else if (this.current && !this.musicPending && !this.media?.paused && this.musicAudible) {
      this.cancelSwitch();
      this.rampFade(0);
      this.switching = setTimeout(() => {
        this.switching = undefined;
        this.clearMedia();
        this.startMusic();
      }, fadeMs);
      return true;
    } else if (this.current) {
      this.cancelSwitch();
      this.clearMedia();
    }
    this.startMusic();
    return true;
  }

  stopMusic(): void {
    this.target = undefined;
    this.cancelSwitch();
    this.clearMedia();
  }

  setMusicEnabled(enabled: boolean): void {
    if (this.musicEnabled === enabled) return;
    this.musicEnabled = enabled;
    this.updateMusic();
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = this.clampVolume(volume);
    this.updateMusic();
  }

  setSfxEnabled(enabled: boolean): void {
    if (this.sfxEnabled === enabled) return;
    this.sfxEnabled = enabled;
    this.updateSfx();
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = this.clampVolume(volume);
    this.updateSfx();
  }

  stopAllSfx(): void {
    this.sfxGeneration++;
    for (const load of this.loads.values()) load.controller.abort();
    this.loads.clear();
    this.lastCue.clear();
    for (const voice of this.voices) this.releaseVoice(voice, true);
  }

  setForeground(foreground: boolean): void {
    if (this.disposed || this.foreground === foreground) return;
    this.foreground = foreground;
    if (!foreground) {
      this.stopAllSfx();
      this.cancelSwitch();
      if (this.current?.id !== this.target?.id) this.clearMedia();
      else this.pauseMusic();
    } else if (this.graph?.context.state === 'running') {
      this.startMusic();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopMusic();
    this.stopAllSfx();
    this.buffers.clear();
    this.bufferBytes = 0;
    this.mediaSource?.disconnect();
    this.media?.removeEventListener('error', this.onMediaError);
    this.media = undefined;
    this.mediaSource = undefined;
    const graph = this.graph;
    this.graph = undefined;
    if (graph) {
      graph.context.removeEventListener('statechange', this.onContextState);
      for (const node of [graph.fade, graph.music, graph.sfx, graph.master]) node.disconnect();
      if (graph.context.state !== 'closed') void graph.context.close().catch(() => {});
    }
  }

  private initialize(): Graph | undefined {
    let context: AudioContext | undefined;
    try {
      context = this.platform.createContext();
      if (!context) return undefined;
      const master = context.createGain();
      const sfx = context.createGain();
      const music = context.createGain();
      const fade = context.createGain();
      master.gain.value = 0.75;
      sfx.gain.value = this.sfxAudible ? this.sfxVolume / 100 : 0;
      music.gain.value = this.musicAudible ? this.musicVolume / 100 : 0;
      fade.gain.value = 0;
      sfx.connect(master);
      fade.connect(music);
      music.connect(master);
      master.connect(context.destination);
      context.addEventListener('statechange', this.onContextState);
      return this.graph = { context, master, sfx, music, fade };
    } catch {
      if (context && context.state !== 'closed') void context.close().catch(() => {});
      return undefined;
    }
  }

  private readonly onContextState = () => {
    if (this.graph?.context.state !== 'running') {
      this.unlocked = false;
      this.stopAllSfx();
      this.pauseMusic();
    } else if (!this.disposed) {
      this.unlocked = true;
      this.startMusic();
    }
  };

  private readonly onMediaError = () => {
    if (this.media?.error) this.musicFailed(this.musicRequest);
  };

  private source(id: keyof AudioCatalog, kind: AudioAsset['kind']) {
    const asset = this.assets[id];
    return asset?.kind === kind && asset.status !== 'planned' ? asset : undefined;
  }

  private get sfxAudible() { return this.sfxEnabled && this.sfxVolume > 0; }
  private get musicAudible() { return this.musicEnabled && this.musicVolume > 0; }

  private canPlaySfx(): boolean {
    return !this.disposed && this.unlocked && this.foreground && this.sfxAudible &&
      this.graph?.context.state === 'running';
  }

  private clampVolume(volume: number) {
    return Number.isFinite(volume) ? Math.max(0, Math.min(100, volume)) : 0;
  }

  private updateSfx(): void {
    this.setGain(this.graph?.sfx, this.sfxAudible ? this.sfxVolume / 100 : 0, this.sfxAudible ? 50 : 0);
    if (!this.sfxAudible) this.stopAllSfx();
  }

  private updateMusic(): void {
    this.setGain(this.graph?.music, this.musicAudible ? this.musicVolume / 100 : 0, this.musicAudible ? 50 : 0);
    if (!this.musicAudible) {
      this.cancelSwitch();
      this.clearMedia();
    } else {
      this.startMusic();
    }
  }

  private setGain(node: GainNode | undefined, value: number, duration: number): void {
    const context = this.graph?.context;
    if (!node || !context || context.state === 'closed') return;
    const now = context.currentTime;
    const gain = node.gain;
    if (duration && typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(now);
    } else {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(duration ? gain.value : value, now);
    }
    if (duration) gain.linearRampToValueAtTime(value, now + duration / 1000);
  }

  private rampFade(value: number, duration = fadeMs): void {
    this.setGain(this.graph?.fade, value, duration);
  }

  private startMusic(inGesture = false): void {
    const graph = this.graph;
    if (!graph || this.disposed || !this.foreground || !this.musicAudible || !this.target ||
      this.musicPending || this.switching !== undefined ||
      (!inGesture && (!this.musicGranted || graph.context.state !== 'running'))) return;

    const track = this.target;
    if (this.current?.id === track.id && this.media?.ended && !track.loop) return;
    const request = ++this.musicRequest;
    try {
      if (!this.media) {
        const media = this.platform.createMedia();
        const source = graph.context.createMediaElementSource(media);
        source.connect(graph.fade);
        media.preload = 'none';
        media.addEventListener('error', this.onMediaError);
        this.media = media;
        this.mediaSource = source;
      }
      const media = this.media;
      if (this.current?.id !== track.id) {
        this.rampFade(0, 0);
        media.src = track.url;
      }
      this.current = track;
      media.loop = track.loop;
      if (!media.paused) return;
      this.musicPending = true;
      void media.play().then(() => {
        if (request !== this.musicRequest || this.disposed) return;
        this.musicPending = false;
        this.musicGranted = true;
        this.rampFade(1);
      }, () => this.musicFailed(request));
    } catch {
      this.musicFailed(request);
    }
  }

  private musicFailed(request: number): void {
    if (request !== this.musicRequest) return;
    this.musicGranted = false;
    this.clearMedia();
  }

  private cancelSwitch(): void {
    if (this.switching === undefined) return;
    clearTimeout(this.switching);
    this.switching = undefined;
  }

  private pauseMusic(): void {
    this.musicRequest++;
    this.musicPending = false;
    this.rampFade(0, 0);
    this.media?.pause();
  }

  private clearMedia(): void {
    this.pauseMusic();
    this.current = undefined;
    if (this.media?.hasAttribute('src')) {
      this.media.removeAttribute('src');
      this.media.load();
    }
  }

  private releaseVoice(voice: Voice, stop: boolean): void {
    this.voices.delete(voice);
    voice.source.onended = null;
    if (stop) {
      try { voice.source.stop(); } catch { /* A finished or unstarted node is already silent. */ }
    }
    voice.source.disconnect();
  }

  private loadBuffer(url: string, context: AudioContext): Promise<AudioBuffer | undefined> {
    const cached = this.buffers.get(url);
    if (cached) {
      this.buffers.delete(url);
      this.buffers.set(url, cached);
      return Promise.resolve(cached.buffer);
    }
    const existing = this.loads.get(url);
    if (existing) return existing.promise;
    if (this.activeLoads >= AUDIO_LIMITS.loads) return Promise.resolve(undefined);

    const controller = new AbortController();
    const { signal } = controller;
    this.activeLoads++;
    const promise = Promise.resolve().then(async () => {
      if (signal.aborted) return undefined;
      const response = await this.platform.fetch(url, signal);
      if (!response.ok || signal.aborted) return undefined;
      const bytes = await response.arrayBuffer();
      if (signal.aborted) return undefined;
      const buffer = await context.decodeAudioData(bytes);
      if (signal.aborted || this.disposed) return undefined;
      return this.cacheBuffer(url, buffer) ? buffer : undefined;
    }).catch(() => undefined).finally(() => {
      this.activeLoads--;
      if (this.loads.get(url)?.controller === controller) this.loads.delete(url);
    });
    this.loads.set(url, { controller, promise });
    return promise;
  }

  private cacheBuffer(url: string, buffer: AudioBuffer): boolean {
    const bytes = buffer.length * buffer.numberOfChannels * 4;
    if (bytes > AUDIO_LIMITS.bufferBytes) return false;
    for (const [oldUrl, entry] of this.buffers) {
      if (this.bufferBytes + bytes <= AUDIO_LIMITS.bufferBytes) break;
      if ([...this.voices].some((voice) => voice.url === oldUrl)) continue;
      this.buffers.delete(oldUrl);
      this.bufferBytes -= entry.bytes;
    }
    if (this.bufferBytes + bytes > AUDIO_LIMITS.bufferBytes) return false;
    this.buffers.set(url, { buffer, bytes });
    this.bufferBytes += bytes;
    return true;
  }
}
