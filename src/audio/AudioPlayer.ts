const FADE_SECONDS = 0.7;
/** Seconds the bed takes to dip under a dialogue, and to come back. */
const DUCK_SECONDS = 0.45;
const MAX_QUEUED_SOUNDS = 8;

interface Cue {
  url: string;
  volume: number;
  fadeInSeconds?: number;
}

interface PlayingBed {
  url: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/**
 * Two buses that outlive a scene.
 * Ambience is one looping bed with a crossfade. Effects overlap and finish on their own.
 * A browser stays silent until unlock() runs inside a click or a key press.
 */
export class AudioPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Between the bed and the master: dips the music under a dialogue. Effects skip it. */
  private bedBus: GainNode | null = null;
  private duckLevel = 1;
  private masterVolume = 1;
  private held = false;
  private pendingAmbience: Cue | null = null;
  private readonly pendingSounds: Cue[] = [];
  private ambience: PlayingBed | null = null;
  private ambienceToken = 0;
  /** Effects still sounding, so a level change can cut them. */
  private readonly sounds = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>();

  /**
   * Opens the audio device. Call this from a click or a key press.
   * Safari ignores pointerdown, and it drops a sound started before the device is running.
   */
  unlock(): void {
    const context = this.ensureContext();
    if (this.held) {
      return;
    }
    if (context.state === 'running') {
      this.flushPending();
      return;
    }
    void context.resume().then(() => {
      if (this.held) {
        void context.suspend();
        return;
      }
      if (context.state === 'running') {
        this.flushPending();
      }
    });
  }

  /** Freezes the bed and effects on the same frame as the pause menu. */
  setPaused(paused: boolean): void {
    this.held = paused;
    const context = this.context;
    if (!context) {
      return;
    }
    if (paused) {
      void context.suspend();
      return;
    }
    void context.resume().then(() => {
      if (this.held) {
        return;
      }
      if (context.state === 'running') {
        this.flushPending();
      }
    });
  }

  /** Scales ambience and effects together. Settings can call this later. */
  get volume(): number {
    return this.masterVolume;
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = clamp01(volume);
    if (this.master) {
      this.master.gain.value = this.masterVolume;
    }
  }

  /**
   * Fades to a looping bed. The same file keeps playing.
   * Pass null to fade the bed out. Before unlock(), the request waits.
   */
  playAmbience(url: string | null, volume: number, fadeInSeconds = FADE_SECONDS): void {
    const level = clamp01(volume);
    const fadeIn = Math.max(0.05, fadeInSeconds);
    if (!this.isRunning()) {
      this.pendingAmbience = url === null ? null : { url, volume: level, fadeInSeconds: fadeIn };
      return;
    }
    if (url === null) {
      this.ambienceToken += 1;
      this.fadeOut(this.ambience);
      this.ambience = null;
      return;
    }
    if (this.ambience?.url === url) {
      this.ambienceToken += 1;
      this.ramp(this.ambience.gain, level, fadeIn);
      return;
    }
    void this.crossfade(url, level, fadeIn);
  }

  /**
   * Decodes a file before it is played. Playback still waits for a click:
   * Safari will not start audio until then.
   */
  preload(url: string): Promise<void> {
    this.ensureContext();
    return this.buffer(url).then(() => undefined);
  }

  /**
   * Dips the bed to level (1 is full) and keeps it there until called again, such as under a dialogue.
   * Effects are not touched. A bed that starts meanwhile starts dipped.
   */
  duck(level: number): void {
    this.duckLevel = clamp01(level);
    if (this.bedBus) {
      this.ramp(this.bedBus, this.duckLevel, DUCK_SECONDS);
    }
  }

  /** Plays a short sound over the bed. Before unlock(), it waits for the gesture. */
  playSound(url: string, volume: number): void {
    const cue = { url, volume: clamp01(volume) };
    if (!this.isRunning()) {
      this.pendingSounds.push(cue);
      if (this.pendingSounds.length > MAX_QUEUED_SOUNDS) {
        this.pendingSounds.shift();
      }
      return;
    }
    void this.startSound(cue);
  }

  /** Fades out every effect still sounding. Queued ones are dropped. Called when the level changes. */
  stopSounds(): void {
    this.pendingSounds.length = 0;
    const context = this.context;
    if (!context) {
      return;
    }
    for (const sound of this.sounds) {
      this.ramp(sound.gain, 0, 0.25);
      sound.source.stop(context.currentTime + 0.3);
    }
    this.sounds.clear();
  }

  private async crossfade(url: string, volume: number, fadeInSeconds: number): Promise<void> {
    const token = ++this.ambienceToken;
    this.fadeOut(this.ambience);
    this.ambience = null;
    const buffer = await this.buffer(url);
    if (token !== this.ambienceToken || !this.context || !this.master) {
      return;
    }
    if (!buffer || this.context.state !== 'running') {
      this.pendingAmbience = { url, volume, fadeInSeconds };
      return;
    }

    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + fadeInSeconds);
    source.connect(gain);
    gain.connect(this.bedBus ?? this.master);
    source.start(now);
    this.ambience = { url, source, gain };
  }

  private fadeOut(bed: PlayingBed | null): void {
    if (!bed || !this.context) {
      return;
    }
    const now = this.context.currentTime;
    this.ramp(bed.gain, 0, FADE_SECONDS);
    const source = bed.source;
    source.stop(now + FADE_SECONDS + 0.05);
    source.onended = () => {
      source.disconnect();
      bed.gain.disconnect();
    };
  }

  private ramp(gain: GainNode, value: number, seconds: number): void {
    if (!this.context) {
      return;
    }
    const now = this.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(value, now + seconds);
  }

  private async startSound(cue: Cue): Promise<void> {
    const context = this.context;
    const master = this.master;
    if (!context || !master) {
      return;
    }
    const buffer = await this.buffer(cue.url);
    if (!buffer || context.state !== 'running') {
      this.pendingSounds.push(cue);
      return;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = cue.volume;
    source.connect(gain);
    gain.connect(master);
    source.start();
    const sound = { source, gain };
    this.sounds.add(sound);
    source.onended = () => {
      this.sounds.delete(sound);
      source.disconnect();
      gain.disconnect();
    };
  }

  private buffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(url);
    if (cached) {
      return cached;
    }

    const loading = this.loadBuffer(url).then((buffer) => {
      if (!buffer) {
        this.buffers.delete(url);
      }
      return buffer;
    });
    this.buffers.set(url, loading);
    return loading;
  }

  private ensureContext(): AudioContext {
    if (this.context && this.master) {
      return this.context;
    }
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = this.masterVolume;
    master.connect(context.destination);
    const bedBus = context.createGain();
    bedBus.gain.value = this.duckLevel;
    bedBus.connect(master);
    this.context = context;
    this.master = master;
    this.bedBus = bedBus;
    context.addEventListener('statechange', () => {
      if (this.held && context.state === 'running') {
        void context.suspend();
        return;
      }
      if (context.state === 'running') {
        this.flushPending();
      }
    });
    return context;
  }

  /** Starts sounds that were asked for before Safari allowed audio. */
  private flushPending(): void {
    if (!this.isRunning()) {
      return;
    }
    const ambience = this.pendingAmbience;
    this.pendingAmbience = null;
    if (ambience) {
      this.playAmbience(ambience.url, ambience.volume, ambience.fadeInSeconds);
    }
    const sounds = this.pendingSounds.splice(0);
    for (const sound of sounds) {
      this.playSound(sound.url, sound.volume);
    }
  }

  private isRunning(): boolean {
    return this.context?.state === 'running' && this.master !== null;
  }

  private async loadBuffer(url: string): Promise<AudioBuffer | null> {
    const context = this.context;
    if (!context) {
      return null;
    }
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`${response.status}`);
      }
      const encoded = await response.arrayBuffer();
      return await this.decode(context, encoded);
    } catch (error) {
      console.warn(`Could not load sound ${url}`, error);
      return null;
    }
  }

  /** Safari drops the original bytes, and its promise form of decode often never finishes. */
  private decode(context: AudioContext, encoded: ArrayBuffer): Promise<AudioBuffer> {
    const copy = encoded.slice(0);
    return new Promise((resolve, reject) => {
      context.decodeAudioData(copy, resolve, reject);
    });
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
