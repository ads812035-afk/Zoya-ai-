import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FEMALE_VOICE_ID,
  buildMayaSpeechStyle,
  clampMayaVoiceSettings,
  detectSpeechLocale,
  getMayaPreviewText,
  pitchMultiplierToDetuneCents,
  prepareTextForNaturalSpeech,
  resolveFemaleVoiceId,
  selectBestFemaleBrowserVoice,
} from './voice.ts';

test('detectSpeechLocale detects Bengali, Devanagari Hindi, Hinglish, and English IN', () => {
  assert.equal(detectSpeechLocale('নমস্কার, কেমন আছেন?', 'auto'), 'bn-IN');
  assert.equal(detectSpeechLocale('नमस्ते, आप कैसे हैं?', 'auto'), 'hi-IN');
  assert.equal(detectSpeechLocale('Aaj mera mood bahut accha hai yaar', 'auto'), 'hi-IN');
  assert.equal(detectSpeechLocale('Plan my morning routine', 'auto'), 'en-IN');
  assert.equal(detectSpeechLocale('Hello! I am Maya.', 'auto'), 'en-IN');
  assert.equal(detectSpeechLocale('Hello friend', 'bn'), 'bn-IN');
  assert.equal(detectSpeechLocale('Hello friend', 'hi'), 'hi-IN');
  assert.equal(detectSpeechLocale('Hello friend', 'en'), 'en-IN');
});

test('prepareTextForNaturalSpeech strips markdown, emojis, and raw links cleanly', () => {
  const cleaned = prepareTextForNaturalSpeech(
    '**Hello!** Visit https://example.com/path 😊\n- First item\n- Second item'
  );
  assert.equal(cleaned.includes('**'), false);
  assert.equal(cleaned.includes('https://'), false);
  assert.equal(cleaned.includes('😊'), false);
  assert.match(cleaned, /Hello!/);
  assert.match(cleaned, /this link/);
});

test('clampMayaVoiceSettings keeps speed, pitch, and volume inside safe bounds', () => {
  const clamped = clampMayaVoiceSettings({
    speed: 99,
    pitch: 0.1,
    volume: 5,
    autoSpeak: false,
  });
  assert.equal(clamped.speed, 1.5);
  assert.equal(clamped.pitch, 0.7);
  assert.equal(clamped.volume, 1);
  assert.equal(clamped.autoSpeak, false);
});

test('pitchMultiplierToDetuneCents maps 1.0 to 0 cents and upward pitch positive', () => {
  assert.equal(pitchMultiplierToDetuneCents(1.0), 0);
  assert.ok(pitchMultiplierToDetuneCents(1.2) > 0);
  assert.ok(pitchMultiplierToDetuneCents(0.85) < 0);
});

test('resolveFemaleVoiceId always falls back to female Maya default Aoede', () => {
  assert.equal(resolveFemaleVoiceId('Puck'), DEFAULT_FEMALE_VOICE_ID);
  assert.equal(resolveFemaleVoiceId('Fenrir'), 'Aoede');
  assert.equal(resolveFemaleVoiceId('Leda'), 'Leda');
  assert.equal(resolveFemaleVoiceId('Kore'), 'Kore');
});

test('selectBestFemaleBrowserVoice prioritizes Indian female voices and rejects male voices', () => {
  const voices = [
    { name: 'Microsoft Ravi - English (India)', lang: 'en-IN' },
    { name: 'Microsoft David Desktop - English (US)', lang: 'en-US' },
    { name: 'Microsoft Heera - English (India)', lang: 'en-IN' },
    { name: 'Google हिन्दी Female', lang: 'hi-IN' },
    { name: 'Tanishaa Bengali Female', lang: 'bn-IN' },
  ];
  assert.equal(selectBestFemaleBrowserVoice(voices, 'en-IN')?.name, 'Microsoft Heera - English (India)');
  assert.equal(selectBestFemaleBrowserVoice(voices, 'hi-IN')?.name, 'Google हिन्दी Female');
  assert.equal(selectBestFemaleBrowserVoice(voices, 'bn-IN')?.name, 'Tanishaa Bengali Female');

  const onlyMale = [{ name: 'Microsoft David Male', lang: 'en-US' }];
  assert.equal(selectBestFemaleBrowserVoice(onlyMale, 'en-IN'), null);
});

test('buildMayaSpeechStyle and preview text cover all three Indian languages', () => {
  assert.match(buildMayaSpeechStyle('bn-IN', 'sweet', 'calm'), /Bengali female/);
  assert.match(buildMayaSpeechStyle('hi-IN', 'sweet', 'tired'), /Hindi female/);
  assert.match(buildMayaSpeechStyle('en-IN', 'balanced', 'energized'), /Indian female/);
  assert.match(getMayaPreviewText('bn'), /মায়া/);
  assert.match(getMayaPreviewText('hi'), /माया/);
  assert.match(getMayaPreviewText('en'), /Maya/);
});
