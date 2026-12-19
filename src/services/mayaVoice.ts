import type { AppLanguage, AttitudePreset, DailyMood } from '../types/zoya';
import {
  DEFAULT_MAYA_VOICE_SETTINGS,
  clampMayaVoiceSettings,
  detectSpeechLocale,
  pitchMultiplierToDetuneCents,
  prepareTextForNaturalSpeech,
  resolveFemaleVoiceId,
  selectBestFemaleBrowserVoice,
  type MayaVoiceSettings,
} from '../utils/voice';

export interface SpeakWithMayaOptions {
  language?: AppLanguage;
  voiceName?: string;
  attitude?: AttitudePreset;
  mood?: DailyMood;
  settings?: Partial<MayaVoiceSettings>;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

class MayaVoiceEngine {
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private activeAbort: AbortController | null = null;
  private speaking = false;
  private currentId: string | null = null;
  private listeners = new Set<(speakingId: string | null) => void>();

  public subscribe(listener: (speakingId: string | null) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitState(speakingId: string | null): void {
    this.currentId = speakingId;
    this.speaking = Boolean(speakingId);
    for (const listener of this.listeners) {
      listener(speakingId);
    }
  }

  public isSpeaking(): boolean {
    return this.speaking;
  }

  public getCurrentSpeakingId(): string | null {
    return this.currentId;
  }

  private ensureAudioContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    return this.audioCtx;
  }

  /**
   * Adjusts volume live if a clip is currently playing.
   */
  public setLiveVolume(volume: number): void {
    const safeVol = Math.max(0, Math.min(1, volume));
    if (this.activeGain && this.audioCtx) {
      this.activeGain.gain.setTargetAtTime(safeVol, this.audioCtx.currentTime, 0.04);
    }
  }

  /**
   * Stops any in-flight Gemini TTS request, Web Audio playback, or fallback speechSynthesis.
   */
  public stop(): void {
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.activeSource = null;
    }
    if (this.activeGain) {
      try {
        this.activeGain.disconnect();
      } catch {
        // Ignore
      }
      this.activeGain = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.emitState(null);
  }

  private async playWavBase64(
    wavBase64: string,
    settings: MayaVoiceSettings,
    onDone: () => void
  ): Promise<void> {
    const ctx = this.ensureAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const binary = window.atob(wavBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }

    const decodedBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();

    source.buffer = decodedBuffer;
    source.playbackRate.value = settings.speed;
    // Apply subtle real pitch control via detune cents
    source.detune.value = pitchMultiplierToDetuneCents(settings.pitch);
    gain.gain.value = settings.volume;

    source.connect(gain);
    gain.connect(ctx.destination);

    this.activeSource = source;
    this.activeGain = gain;

    source.onended = () => {
      if (this.activeSource === source) {
        this.activeSource = null;
        this.activeGain = null;
        onDone();
      }
    };

    source.start(0);
  }

  private speakFallbackBrowser(
    text: string,
    locale: 'bn-IN' | 'hi-IN' | 'en-IN',
    settings: MayaVoiceSettings,
    onDone: () => void
  ): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onDone();
      return;
    }

    const synth = window.speechSynthesis;
    const startUtterance = () => {
      const voices = synth.getVoices();
      const femaleVoice = selectBestFemaleBrowserVoice(voices, locale);

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = locale;
      if (femaleVoice) {
        utter.voice = femaleVoice;
      }
      utter.rate = settings.speed;
      // Slightly soften pitch upwards if falling back on generic voice so it stays feminine
      utter.pitch = femaleVoice ? settings.pitch : Math.min(1.4, settings.pitch * 1.12);
      utter.volume = settings.volume;

      utter.onend = () => onDone();
      utter.onerror = () => onDone();
      synth.speak(utter);
    };

    if (synth.getVoices().length > 0) {
      startUtterance();
    } else {
      const once = () => {
        synth.removeEventListener('voiceschanged', once);
        startUtterance();
      };
      synth.addEventListener('voiceschanged', once);
      window.setTimeout(() => {
        synth.removeEventListener('voiceschanged', once);
        if (this.speaking) startUtterance();
      }, 350);
    }
  }

  /**
   * Speaks text using Maya's natural Indian female Gemini TTS voice,
   * respecting user speed, pitch, and volume sliders, with female-only browser fallback.
   */
  public async speak(
    rawText: string,
    id: string,
    options: SpeakWithMayaOptions = {}
  ): Promise<void> {
    const cleanText = prepareTextForNaturalSpeech(rawText);
    if (!cleanText) return;

    // Toggle off if the same message is already playing.
    if (this.currentId === id && this.speaking) {
      this.stop();
      return;
    }

    this.stop();
    const settings = clampMayaVoiceSettings({
      ...DEFAULT_MAYA_VOICE_SETTINGS,
      ...options.settings,
    });
    const locale = detectSpeechLocale(cleanText, options.language ?? 'auto');
    const voiceName = resolveFemaleVoiceId(options.voiceName);

    const controller = new AbortController();
    this.activeAbort = controller;
    this.emitState(id);
    options.onStart?.();

    const finish = () => {
      if (this.currentId === id) {
        this.activeAbort = null;
        this.emitState(null);
        options.onEnd?.();
      }
    };

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          text: cleanText,
          language: options.language ?? 'auto',
          locale,
          voiceName,
          attitude: options.attitude ?? 'sweet',
          mood: options.mood ?? 'calm',
        }),
      });

      if (controller.signal.aborted) return;

      if (!res.ok) {
        throw new Error('TTS service unavailable');
      }

      const data = (await res.json()) as { audioBase64?: string };
      if (!data.audioBase64 || controller.signal.aborted) {
        throw new Error('Empty audio payload');
      }

      this.activeAbort = null;
      await this.playWavBase64(data.audioBase64, settings, finish);
    } catch (err) {
      if (controller.signal.aborted) return;
      this.activeAbort = null;
      if (err instanceof Error && err.name === 'AbortError') return;
      // Seamless fallback to female-only Indian browser voice when offline or TTS unavailable
      this.speakFallbackBrowser(cleanText, locale, settings, finish);
    }
  }
}

export const mayaVoice = new MayaVoiceEngine();
