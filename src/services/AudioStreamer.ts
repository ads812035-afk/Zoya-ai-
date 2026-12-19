import {
  INPUT_SAMPLE_RATE,
  OUTPUT_SAMPLE_RATE,
  base64ToBytes,
  computeRmsLevel,
  encodeMicChunkToBase64,
  pcm16BytesToFloat32,
} from '../utils/pcm';

export interface AudioStreamerCallbacks {
  onMicAudioChunk: (base64Pcm16: string) => void;
  onPlaybackActivityChange?: (isPlaying: boolean) => void;
  onError?: (message: string) => void;
}

const WORKLET_PROCESSOR_CODE = `
class ZoyaMicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = new Float32Array(2048);
    this._offset = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    let i = 0;
    while (i < channel.length) {
      const space = this._buffer.length - this._offset;
      const toCopy = Math.min(space, channel.length - i);
      this._buffer.set(channel.subarray(i, i + toCopy), this._offset);
      this._offset += toCopy;
      i += toCopy;
      if (this._offset >= this._buffer.length) {
        const chunk = this._buffer.slice();
        this.port.postMessage(chunk, [chunk.buffer]);
        this._offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('zoya-mic-processor', ZoyaMicProcessor);
`;

/**
 * Handles bidirectional Web Audio streaming for Gemini Live:
 * - Captures mic input as 16kHz PCM16 little-endian base64 chunks.
 * - Plays model output audio as gapless scheduled 24kHz PCM16 chunks.
 * - Supports instant interruption flushing and zero-setState RMS/FFT reads.
 */
export class AudioStreamer {
  private callbacks: AudioStreamerCallbacks;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private outputGain: GainNode | null = null;
  private outputAnalyser: AnalyserNode | null = null;
  private inputAnalyser: AnalyserNode | null = null;

  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private workletBlobUrl: string | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;

  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private isMuted = false;
  private isCapturing = false;
  private isPlayingAudio = false;
  private turnCompletePending = false;
  private playbackVolume = 0.95;

  private inputRms = 0;
  private outputRms = 0;
  private freqBins = new Uint8Array(64);

  constructor(callbacks: AudioStreamerCallbacks) {
    this.callbacks = callbacks;
  }

  /**
   * Unlocks/initializes the 24kHz output AudioContext on a user gesture
   * so Zoya's voice plays immediately with zero browser autoplay block.
   */
  public async ensureOutputContext(): Promise<void> {
    if (!this.outputCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.outputCtx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });
      this.outputGain = this.outputCtx.createGain();
      this.outputGain.gain.value = this.playbackVolume;

      this.outputAnalyser = this.outputCtx.createAnalyser();
      this.outputAnalyser.fftSize = 128;
      this.outputAnalyser.smoothingTimeConstant = 0.78;

      this.outputGain.connect(this.outputAnalyser);
      this.outputAnalyser.connect(this.outputCtx.destination);
    }

    if (this.outputCtx.state === 'suspended') {
      await this.outputCtx.resume();
    }
  }

  /**
   * Plays a subtle tactile acoustic cue when connecting or disconnecting.
   */
  public async playCue(kind: 'connect' | 'disconnect'): Promise<void> {
    try {
      await this.ensureOutputContext();
      if (!this.outputCtx || !this.outputGain) return;

      const now = this.outputCtx.currentTime;
      const osc = this.outputCtx.createOscillator();
      const gain = this.outputCtx.createGain();

      osc.type = 'sine';
      if (kind === 'connect') {
        osc.frequency.setValueAtTime(392, now);
        osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.14);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      } else {
        osc.frequency.setValueAtTime(493.88, now);
        osc.frequency.exponentialRampToValueAtTime(329.63, now + 0.16);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      }

      osc.connect(gain);
      gain.connect(this.outputCtx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch {
      // Non-critical cosmetic cue
    }
  }

  /**
   * Starts microphone capture and streams PCM16 16kHz chunks.
   */
  public async startCapture(): Promise<void> {
    if (this.isCapturing) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }

    await this.ensureOutputContext();

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: { ideal: INPUT_SAMPLE_RATE },
        },
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        throw new Error(
          'Microphone permission is blocked. Allow mic access and tap again.'
        );
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        throw new Error('No microphone detected on this device.');
      }
      throw new Error('Could not open the microphone. Please check your audio device.');
    }

    this.mediaStream = stream;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    this.inputCtx = new AudioCtx({ sampleRate: INPUT_SAMPLE_RATE });
    if (this.inputCtx.state === 'suspended') {
      await this.inputCtx.resume();
    }

    this.sourceNode = this.inputCtx.createMediaStreamSource(stream);
    this.inputAnalyser = this.inputCtx.createAnalyser();
    this.inputAnalyser.fftSize = 128;
    this.inputAnalyser.smoothingTimeConstant = 0.72;
    this.sourceNode.connect(this.inputAnalyser);

    const handleSamples = (samples: Float32Array) => {
      if (!this.isCapturing) return;
      if (this.isMuted) {
        this.inputRms *= 0.7;
        return;
      }
      const rms = computeRmsLevel(samples, 3.2);
      this.inputRms = this.inputRms * 0.45 + rms * 0.55;

      const sourceRate = this.inputCtx?.sampleRate ?? INPUT_SAMPLE_RATE;
      const base64 = encodeMicChunkToBase64(samples, sourceRate);
      this.callbacks.onMicAudioChunk(base64);
    };

    this.isCapturing = true;

    // Prefer off-main-thread AudioWorklet when available
    if (this.inputCtx.audioWorklet) {
      try {
        const blob = new Blob([WORKLET_PROCESSOR_CODE], {
          type: 'application/javascript',
        });
        this.workletBlobUrl = URL.createObjectURL(blob);
        await this.inputCtx.audioWorklet.addModule(this.workletBlobUrl);
        this.workletNode = new AudioWorkletNode(this.inputCtx, 'zoya-mic-processor');
        this.workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
          handleSamples(event.data);
        };
        this.sourceNode.connect(this.workletNode);
        // Connect to a silent gain node so graph stays alive without feedback
        const silent = this.inputCtx.createGain();
        silent.gain.value = 0;
        this.workletNode.connect(silent);
        silent.connect(this.inputCtx.destination);
        return;
      } catch {
        // Fall through cleanly to ScriptProcessorNode
      }
    }

    const processor = this.inputCtx.createScriptProcessor(2048, 1, 1);
    const silent = this.inputCtx.createGain();
    silent.gain.value = 0;
    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      const channelData = event.inputBuffer.getChannelData(0);
      handleSamples(new Float32Array(channelData));
    };
    this.sourceNode.connect(processor);
    processor.connect(silent);
    silent.connect(this.inputCtx.destination);
    this.scriptProcessor = processor;
  }

  /**
   * Schedules a Base64 PCM16 24kHz audio chunk for gapless playback.
   */
  public enqueueOutputAudio(base64Pcm16: string): void {
    if (!this.outputCtx || !this.outputGain) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }

    const bytes = base64ToBytes(base64Pcm16);
    if (bytes.byteLength < 2) return;

    const floatSamples = pcm16BytesToFloat32(bytes);
    const rms = computeRmsLevel(floatSamples, 2.8);
    this.outputRms = Math.max(this.outputRms * 0.5, rms);

    const buffer = this.outputCtx.createBuffer(
      1,
      floatSamples.length,
      OUTPUT_SAMPLE_RATE
    );
    buffer.copyToChannel(floatSamples, 0);

    const source = this.outputCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.outputGain);

    const now = this.outputCtx.currentTime;
    const minStart = now + 0.015;
    if (this.nextStartTime < minStart) {
      this.nextStartTime = minStart;
    }

    const startTime = this.nextStartTime;
    this.nextStartTime += buffer.duration;
    this.activeSources.add(source);

    if (!this.isPlayingAudio) {
      this.isPlayingAudio = true;
      this.turnCompletePending = false;
      this.callbacks.onPlaybackActivityChange?.(true);
    }

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.outputRms = 0;
        if (this.turnCompletePending || this.nextStartTime <= (this.outputCtx?.currentTime ?? 0) + 0.05) {
          this.isPlayingAudio = false;
          this.turnCompletePending = false;
          this.callbacks.onPlaybackActivityChange?.(false);
        }
      }
    };

    try {
      source.start(startTime);
    } catch {
      this.activeSources.delete(source);
    }
  }

  /**
   * Marks that the model finished streaming audio for the current turn.
   * Waits for already-scheduled buffers to finish playing naturally.
   */
  public markTurnComplete(): void {
    if (this.activeSources.size === 0) {
      this.isPlayingAudio = false;
      this.turnCompletePending = false;
      this.outputRms = 0;
      this.callbacks.onPlaybackActivityChange?.(false);
    } else {
      this.turnCompletePending = true;
    }
  }

  /**
   * Immediately halts all queued playback (barge-in / user interruption).
   */
  public interruptPlayback(): void {
    for (const source of this.activeSources) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        // Ignore nodes that already stopped
      }
    }
    this.activeSources.clear();
    this.nextStartTime = this.outputCtx ? this.outputCtx.currentTime : 0;
    this.outputRms = 0;
    this.turnCompletePending = false;
    if (this.isPlayingAudio) {
      this.isPlayingAudio = false;
      this.callbacks.onPlaybackActivityChange?.(false);
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.inputRms = 0;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
  }

  public getInputLevel(): number {
    return this.isMuted ? 0 : this.inputRms;
  }

  public getOutputLevel(): number {
    return this.outputRms;
  }

  /**
   * Returns live frequency bins for smooth canvas harmonic rendering.
   * Reads directly from Web Audio AnalyserNode without React state overhead.
   */
  public getFrequencyBins(mode: 'input' | 'output'): Uint8Array {
    const analyser = mode === 'output' ? this.outputAnalyser : this.inputAnalyser;
    if (!analyser) {
      this.freqBins.fill(0);
      return this.freqBins;
    }
    analyser.getByteFrequencyData(this.freqBins);
    return this.freqBins;
  }

  /**
   * Updates output playback volume (0.0 to 1.0) immediately for live voice audio.
   */
  public setOutputVolume(volume: number): void {
    const safeVol = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.95));
    this.playbackVolume = safeVol;
    if (this.outputGain && this.outputCtx) {
      this.outputGain.gain.setTargetAtTime(safeVol, this.outputCtx.currentTime, 0.04);
    }
  }

  /**
   * Cleanly stops mic capture, releases hardware tracks, and flushes playback.
   */
  public stopAll(): void {
    this.isCapturing = false;
    this.interruptPlayback();
    this.inputRms = 0;
    this.outputRms = 0;

    if (this.workletNode) {
      try {
        this.workletNode.port.onmessage = null;
        this.workletNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.workletNode = null;
    }

    if (this.workletBlobUrl) {
      URL.revokeObjectURL(this.workletBlobUrl);
      this.workletBlobUrl = null;
    }

    if (this.scriptProcessor) {
      try {
        this.scriptProcessor.onaudioprocess = null;
        this.scriptProcessor.disconnect();
      } catch {
        // Ignore
      }
      this.scriptProcessor = null;
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore
      }
      this.sourceNode = null;
    }

    if (this.inputAnalyser) {
      try {
        this.inputAnalyser.disconnect();
      } catch {
        // Ignore
      }
      this.inputAnalyser = null;
    }

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }

    if (this.inputCtx) {
      void this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }
  }

  public dispose(): void {
    this.stopAll();
    if (this.outputCtx) {
      void this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
      this.outputGain = null;
      this.outputAnalyser = null;
    }
  }
}
