import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUsageTimer,
  getGreeting,
  getTodayDateKey,
  mapWmoWeatherCode,
} from './dashboard';

test('getGreeting picks right time-of-day greeting', () => {
  assert.equal(getGreeting(7), 'Good morning');
  assert.equal(getGreeting(14), 'Good afternoon');
  assert.equal(getGreeting(20), 'Good evening');
  assert.equal(getGreeting(2), 'Good evening');
});

test('formatUsageTimer formats seconds and unlimited correctly', () => {
  assert.equal(formatUsageTimer(0), '00:00');
  assert.equal(formatUsageTimer(1800), '30:00');
  assert.equal(formatUsageTimer(65), '01:05');
  assert.equal(formatUsageTimer(Infinity), 'Unlimited');
});

test('getTodayDateKey returns YYYY-MM-DD', () => {
  const key = getTodayDateKey(new Date(2026, 11, 18));
  assert.equal(key, '2026-12-18');
});

test('mapWmoWeatherCode maps standard weather codes to friendly labels', () => {
  assert.equal(mapWmoWeatherCode(0), 'Clear sky');
  assert.equal(mapWmoWeatherCode(2), 'Partly cloudy');
  assert.equal(mapWmoWeatherCode(63), 'Rain');
  assert.equal(mapWmoWeatherCode(95), 'Thunderstorm');
});
