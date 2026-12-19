import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSessionDuration,
  getStateDisplayCopy,
  reduceSessionState,
} from './sessionState';

test('session state transitions cleanly through normal voice lifecycle', () => {
  let state = reduceSessionState('disconnected', { type: 'CONNECT' });
  assert.equal(state, 'connecting');

  state = reduceSessionState(state, { type: 'CONNECTED' });
  assert.equal(state, 'listening');

  state = reduceSessionState(state, { type: 'MODEL_AUDIO_START' });
  assert.equal(state, 'speaking');

  state = reduceSessionState(state, { type: 'MODEL_AUDIO_END' });
  assert.equal(state, 'listening');

  state = reduceSessionState(state, { type: 'MODEL_AUDIO_START' });
  assert.equal(state, 'speaking');

  state = reduceSessionState(state, { type: 'INTERRUPTED' });
  assert.equal(state, 'listening');

  state = reduceSessionState(state, { type: 'DISCONNECT' });
  assert.equal(state, 'disconnected');
});

test('ERROR always resets state to disconnected', () => {
  assert.equal(reduceSessionState('connecting', { type: 'ERROR' }), 'disconnected');
  assert.equal(reduceSessionState('listening', { type: 'ERROR' }), 'disconnected');
  assert.equal(reduceSessionState('speaking', { type: 'ERROR' }), 'disconnected');
});

test('getStateDisplayCopy reflects muted state only when listening', () => {
  assert.equal(getStateDisplayCopy('listening', true).label, 'Muted');
  assert.equal(getStateDisplayCopy('listening', false).label, 'Listening');
  assert.equal(getStateDisplayCopy('speaking', true).label, 'Speaking');
  assert.equal(getStateDisplayCopy('disconnected', false).label, 'Ready');
});

test('formatSessionDuration formats mm:ss with tabular padding', () => {
  assert.equal(formatSessionDuration(0), '00:00');
  assert.equal(formatSessionDuration(9), '00:09');
  assert.equal(formatSessionDuration(75), '01:15');
  assert.equal(formatSessionDuration(-5), '00:00');
});
