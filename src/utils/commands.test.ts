import test from 'node:test';
import assert from 'node:assert/strict';
import { detectWakePhrase, parseSmartCommand } from './commands';

test('detectWakePhrase matches supported Zoya wake phrases', () => {
  assert.equal(detectWakePhrase('Hey Zoya, how are you?'), 'hey_zoya');
  assert.equal(detectWakePhrase('Hello Zoya!'), 'hello_zoya');
  assert.equal(detectWakePhrase('Good morning Zoya'), 'good_morning_zoya');
  assert.equal(detectWakePhrase('Good night, Zoya.'), 'good_night_zoya');
  assert.equal(detectWakePhrase('Explain closures in JS'), null);
});

test('parseSmartCommand parses tasks, reminders, and alarms', () => {
  const task = parseSmartCommand('Hey Zoya, add task Buy groceries');
  assert.deepEqual(task, {
    kind: 'createTask',
    title: 'Buy groceries',
    priority: 'medium',
    dueDate: '',
  });

  const rem = parseSmartCommand('Remind me to drink water at 6:00 PM');
  assert.equal(rem?.kind, 'createReminder');
  if (rem?.kind === 'createReminder') {
    assert.equal(rem.title, 'drink water');
    assert.equal(rem.remindAt, '6:00 PM');
    assert.equal(rem.isAlarm, false);
  }

  const alarm = parseSmartCommand('Set alarm for 7:00 AM to go for a run');
  assert.equal(alarm?.kind, 'createReminder');
  if (alarm?.kind === 'createReminder') {
    assert.equal(alarm.remindAt, '7:00 AM');
    assert.equal(alarm.title, 'go for a run');
    assert.equal(alarm.isAlarm, true);
  }
});

test('parseSmartCommand builds safe call, message, and openWebsite confirmation actions', () => {
  const call = parseSmartCommand('Call +91 98765 43210');
  assert.equal(call?.kind, 'makePhoneCall');
  if (call?.kind === 'makePhoneCall') {
    assert.equal(call.url, 'tel:+919876543210');
    assert.equal(call.needsNumber, false);
  }

  const callName = parseSmartCommand('Call Mom');
  assert.equal(callName?.kind, 'makePhoneCall');
  if (callName?.kind === 'makePhoneCall') {
    assert.equal(callName.needsNumber, true);
    assert.equal(callName.contactName, 'Mom');
  }

  const wa = parseSmartCommand('WhatsApp +919876543210: Reach home safely');
  assert.equal(wa?.kind, 'sendMessage');
  if (wa?.kind === 'sendMessage') {
    assert.equal(wa.channel, 'whatsapp');
    assert.equal(wa.url, 'https://wa.me/919876543210?text=Reach%20home%20safely');
  }

  const yt = parseSmartCommand('Open YouTube');
  assert.equal(yt?.kind, 'openWebsite');
  if (yt?.kind === 'openWebsite') {
    assert.equal(yt.url, 'https://www.youtube.com/');
    assert.equal(yt.label, 'YouTube');
  }
});

test('parseSmartCommand detects weather and honest hardware browser limits', () => {
  assert.equal(parseSmartCommand("What's the weather today?")?.kind, 'checkWeather');
  assert.equal(parseSmartCommand('আজকের আবহাওয়া কেমন?')?.kind, 'checkWeather');
  assert.equal(parseSmartCommand('Turn on the flashlight')?.kind, 'unsupportedHardware');
  assert.equal(parseSmartCommand('Open Android settings')?.kind, 'unsupportedHardware');
  assert.equal(parseSmartCommand('Take a screenshot')?.kind, 'unsupportedHardware');
  assert.equal(parseSmartCommand('Explain recursion with a simple example'), null);
});
