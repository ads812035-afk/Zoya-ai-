import { AudioStreamer } from './AudioStreamer';
import { reduceSessionState } from '../utils/sessionState';
import {
  buildSafeMessageAction,
  buildSafeSearchUrl,
  validateMood,
  validatePhoneCall,
  validateWebsiteUrl,
} from '../utils/toolValidator';
import type {
  AppLanguage,
  AttitudePreset,
  ClientToServerMessage,
  ServerToClientMessage,
  TaskItem,
  ToolActionRecord,
  VoiceSessionState,
  WeatherInfo,
  ZoyaMood,
} from '../types/zoya';

export interface LiveSessionCallbacks {
  onStateChange: (state: VoiceSessionState) => void;
  onError: (message: string | null) => void;
  onToolAction: (action: ToolActionRecord) => void;
  onMoodChange: (mood: ZoyaMood) => void;
  onCreateTask?: (title: string, priority: TaskItem['priority'], dueDate: string) => void;
  onCreateReminder?: (title: string, remindAt: string, note: string) => void;
  onGetWeather?: () => WeatherInfo | null;
}

export interface LiveSessionConnectOptions {
  voiceName: string;
  attitude: AttitudePreset;
  language?: AppLanguage;
}

/**
 * Manages the full-duplex WebSocket session to the server's Gemini Live bridge,
 * orchestrates AudioStreamer, executes validated browser tool calls, and
 * emits deterministic state transitions.
 */
export class LiveSession {
  private ws: WebSocket | null = null;
  private audio: AudioStreamer;
  private state: VoiceSessionState = 'disconnected';
  private callbacks: LiveSessionCallbacks;
  private isMuted = false;
  private pendingDisconnect = false;

  constructor(callbacks: LiveSessionCallbacks) {
    this.callbacks = callbacks;
    this.audio = new AudioStreamer({
      onMicAudioChunk: (base64Pcm16) => {
        this.send({ type: 'audio', data: base64Pcm16 });
      },
      onPlaybackActivityChange: (isPlaying) => {
        if (this.state === 'disconnected' || this.state === 'connecting') return;
        this.setState(
          reduceSessionState(this.state, {
            type: isPlaying ? 'MODEL_AUDIO_START' : 'MODEL_AUDIO_END',
          })
        );
        if (!isPlaying && this.pendingDisconnect) {
          this.pendingDisconnect = false;
          this.disconnect();
        }
      },
    });
  }

  public getState(): VoiceSessionState {
    return this.state;
  }

  public getAudioStreamer(): AudioStreamer {
    return this.audio;
  }

  private setState(next: VoiceSessionState): void {
    if (this.state === next) return;
    this.state = next;
    this.callbacks.onStateChange(next);
  }

  private send(payload: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private getWebSocketUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/live`;
  }

  public async connect(options: LiveSessionConnectOptions): Promise<void> {
    if (this.state !== 'disconnected') return;

    this.pendingDisconnect = false;
    this.callbacks.onError(null);
    this.setState(reduceSessionState(this.state, { type: 'CONNECT' }));

    try {
      // Unlock audio output on user tap and capture microphone first so permission
      // errors fail cleanly before opening an idle Gemini Live session.
      await this.audio.ensureOutputContext();
      await this.audio.startCapture();
      this.audio.setMuted(this.isMuted);
    } catch (err) {
      this.audio.stopAll();
      this.setState(reduceSessionState(this.state, { type: 'ERROR' }));
      this.callbacks.onError(
        err instanceof Error ? err.message : 'Unable to access microphone.'
      );
      return;
    }

    const ws = new WebSocket(this.getWebSocketUrl());
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.send({
        type: 'start',
        voiceName: options.voiceName,
        attitude: options.attitude,
        language: options.language ?? 'auto',
      });
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      if (this.ws !== ws) return;
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(event.data) as ServerToClientMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      this.teardown('Connection lost. Tap to reconnect.');
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.audio.stopAll();
      if (this.state !== 'disconnected') {
        this.setState('disconnected');
      }
    };
  }

  private handleServerMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'ready': {
        this.setState(reduceSessionState(this.state, { type: 'CONNECTED' }));
        void this.audio.playCue('connect');
        break;
      }
      case 'audio': {
        if (msg.data) {
          this.audio.enqueueOutputAudio(msg.data);
        }
        break;
      }
      case 'interrupted': {
        this.audio.interruptPlayback();
        this.setState(reduceSessionState(this.state, { type: 'INTERRUPTED' }));
        break;
      }
      case 'turnComplete': {
        this.audio.markTurnComplete();
        break;
      }
      case 'toolCall': {
        if (msg.callId && msg.name) {
          this.handleToolCall(msg.callId, msg.name, msg.args ?? {});
        }
        break;
      }
      case 'error': {
        this.teardown(msg.message || 'Zoya ran into a voice connection issue.');
        break;
      }
      case 'closed': {
        this.teardown(null);
        break;
      }
      default:
        break;
    }
  }

  private handleToolCall(
    callId: string,
    name: string,
    args: Record<string, unknown>
  ): void {
    if (name === 'openWebsite') {
      const validated = validateWebsiteUrl(args.url, args.label);
      if (!validated.ok) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: validated.error },
        });
        return;
      }

      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'openWebsite',
        kind: 'link',
        label: validated.label,
        url: validated.url,
        hostname: validated.hostname,
        detail: `Ready to open ${validated.hostname}`,
        timestamp: Date.now(),
      });

      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: {
          ok: true,
          status: 'ready_to_open',
          url: validated.url,
          label: validated.label,
          note: 'Link card is displayed on screen for the user to tap open.',
        },
      });
      return;
    }

    if (name === 'searchWeb') {
      const validated = buildSafeSearchUrl(args.query);
      if (!validated.ok) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: validated.error },
        });
        return;
      }

      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'searchWeb',
        kind: 'link',
        label: validated.label,
        url: validated.url,
        hostname: validated.hostname,
        detail: 'Tap to open web results',
        timestamp: Date.now(),
      });

      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: {
          ok: true,
          status: 'search_ready',
          query: String(args.query ?? ''),
          url: validated.url,
        },
      });
      return;
    }

    if (name === 'makePhoneCall') {
      const validated = validatePhoneCall(args.phoneNumber, args.contactName);
      if (!validated.ok) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: validated.error },
        });
        return;
      }

      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'makePhoneCall',
        kind: 'call',
        label: validated.label,
        url: validated.url,
        detail: `Tap Confirm Call to dial ${validated.displayNumber}`,
        requiresConfirmation: true,
        timestamp: Date.now(),
      });

      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: {
          ok: true,
          status: 'awaiting_user_confirmation',
          note: 'A tap-to-confirm Call card is shown on screen. Ask the user to tap Confirm Call; the call has not been placed yet.',
        },
      });
      return;
    }

    if (name === 'sendMessage') {
      const validated = buildSafeMessageAction(args.recipient, args.message, args.channel);
      if (!validated.ok) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: validated.error },
        });
        return;
      }

      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'sendMessage',
        kind: 'message',
        label: validated.label,
        url: validated.url,
        detail: `${validated.displayRecipient} · "${validated.message.slice(0, 80)}"`,
        requiresConfirmation: true,
        timestamp: Date.now(),
      });

      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: {
          ok: true,
          status: 'awaiting_user_confirmation',
          channel: validated.channel,
          note: 'A tap-to-confirm draft card is displayed. Ask the user to tap Review & Send; the message has not been sent yet.',
        },
      });
      return;
    }

    if (name === 'createTask') {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 120) : '';
      if (!title) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: 'Task title is required.' },
        });
        return;
      }
      const rawPriority = String(args.priority ?? 'medium').toLowerCase();
      const priority: TaskItem['priority'] =
        rawPriority === 'high' || rawPriority === 'low' ? rawPriority : 'medium';
      const dueDate = typeof args.dueDate === 'string' ? args.dueDate.trim().slice(0, 40) : '';

      this.callbacks.onCreateTask?.(title, priority, dueDate);
      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'createTask',
        kind: 'task',
        label: 'Task added',
        detail: title,
        timestamp: Date.now(),
      });

      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: { ok: true, status: 'task_created', title, priority },
      });
      return;
    }

    if (name === 'createReminder') {
      const title = typeof args.title === 'string' ? args.title.trim().slice(0, 120) : '';
      if (!title) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: 'Reminder title is required.' },
        });
        return;
      }
      const remindAt =
        typeof args.remindAt === 'string' ? args.remindAt.trim().slice(0, 40) : '';
      const note = typeof args.note === 'string' ? args.note.trim().slice(0, 200) : '';

      this.callbacks.onCreateReminder?.(title, remindAt, note);
      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'createReminder',
        kind: 'reminder',
        label: 'Reminder saved',
        detail: remindAt ? `${title} · ${remindAt}` : title,
        timestamp: Date.now(),
      });

      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: {
          ok: true,
          status: 'reminder_saved',
          title,
          remindAt: remindAt || 'Anytime',
          note: 'Saved inside the app Reminders list.',
        },
      });
      return;
    }

    if (name === 'checkWeather') {
      const weather = this.callbacks.onGetWeather?.() ?? null;
      if (!weather) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: 'Live weather is still loading or unavailable offline.' },
        });
        return;
      }
      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'checkWeather',
        kind: 'weather',
        label: `${weather.temperatureC}°C · ${weather.condition}`,
        detail: `${weather.locationLabel} · ${weather.humidity}% humidity`,
        timestamp: Date.now(),
      });
      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: {
          ok: true,
          location: weather.locationLabel,
          temperatureC: weather.temperatureC,
          condition: weather.condition,
          humidity: weather.humidity,
        },
      });
      return;
    }

    if (name === 'getCurrentTime') {
      const now = new Date();
      const formatted = now.toLocaleString([], {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'getCurrentTime',
        label: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        detail: now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }),
        timestamp: Date.now(),
      });
      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: { ok: true, localTime: formatted },
      });
      return;
    }

    if (name === 'setAssistantMood') {
      const mood = validateMood(args.mood);
      if (!mood) {
        this.send({
          type: 'toolResponse',
          callId,
          name,
          response: { ok: false, error: 'Unsupported mood.' },
        });
        return;
      }
      this.callbacks.onMoodChange(mood);
      this.callbacks.onToolAction({
        id: `${callId}-${Date.now()}`,
        name: 'setAssistantMood',
        label: `Mood shifted`,
        mood,
        detail: `Aura set to ${mood}`,
        timestamp: Date.now(),
      });
      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: { ok: true, mood },
      });
      return;
    }

    if (name === 'endConversation') {
      this.pendingDisconnect = true;
      this.send({
        type: 'toolResponse',
        callId,
        name,
        response: { ok: true, status: 'ending_after_goodbye' },
      });
      // Safety fallback in case model sends no trailing audio
      window.setTimeout(() => {
        if (this.pendingDisconnect && this.state === 'listening') {
          this.pendingDisconnect = false;
          this.disconnect();
        }
      }, 1500);
      return;
    }

    this.send({
      type: 'toolResponse',
      callId,
      name,
      response: { ok: false, error: `Unknown tool: ${name}` },
    });
  }

  public interrupt(): void {
    this.audio.interruptPlayback();
    this.setState(reduceSessionState(this.state, { type: 'INTERRUPTED' }));
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.audio.setMuted(muted);
  }

  public setOutputVolume(volume: number): void {
    this.audio.setOutputVolume(volume);
  }

  public disconnect(): void {
    void this.audio.playCue('disconnect');
    this.send({ type: 'stop' });
    this.teardown(null);
  }

  private teardown(errorMessage: string | null): void {
    this.pendingDisconnect = false;
    const oldWs = this.ws;
    this.ws = null;
    if (oldWs) {
      oldWs.onopen = null;
      oldWs.onmessage = null;
      oldWs.onerror = null;
      oldWs.onclose = null;
      try {
        oldWs.close();
      } catch {
        // Ignore
      }
    }
    this.audio.stopAll();
    this.setState(reduceSessionState(this.state, { type: 'DISCONNECT' }));
    if (errorMessage) {
      this.callbacks.onError(errorMessage);
    }
  }

  public dispose(): void {
    this.teardown(null);
    this.audio.dispose();
  }
}
