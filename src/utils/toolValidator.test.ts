import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeMessageAction,
  buildSafeSearchUrl,
  validateMood,
  validatePhoneCall,
  validateWebsiteUrl,
} from './toolValidator';

test('validateWebsiteUrl normalizes known shortcuts and bare domains', () => {
  const yt = validateWebsiteUrl('youtube', 'YouTube');
  assert.equal(yt.ok, true);
  if (yt.ok) {
    assert.equal(yt.url, 'https://www.youtube.com/');
    assert.equal(yt.hostname, 'youtube.com');
    assert.equal(yt.label, 'YouTube');
  }

  const gh = validateWebsiteUrl('github.com/google');
  assert.equal(gh.ok, true);
  if (gh.ok) {
    assert.equal(gh.url, 'https://github.com/google');
    assert.equal(gh.hostname, 'github.com');
  }

  const wa = validateWebsiteUrl('whatsapp', 'WhatsApp');
  assert.equal(wa.ok, true);
  if (wa.ok) {
    assert.equal(wa.url, 'https://web.whatsapp.com/');
    assert.equal(wa.label, 'WhatsApp');
  }
});

test('validateWebsiteUrl blocks unsafe URI schemes', () => {
  assert.equal(validateWebsiteUrl('javascript:alert(1)').ok, false);
  assert.equal(validateWebsiteUrl('JAVASCRIPT:void(0)').ok, false);
  assert.equal(validateWebsiteUrl('data:text/html,<script>alert(1)</script>').ok, false);
  assert.equal(validateWebsiteUrl('file:///etc/passwd').ok, false);
  assert.equal(validateWebsiteUrl('vbscript:msgbox(1)').ok, false);
  assert.equal(validateWebsiteUrl('blob:https://example.com/123').ok, false);
  assert.equal(validateWebsiteUrl('').ok, false);
  assert.equal(validateWebsiteUrl(123).ok, false);
});

test('buildSafeSearchUrl encodes query safely', () => {
  const result = buildSafeSearchUrl('best indie songs 2026 & chill');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(
      result.url,
      'https://www.google.com/search?q=best%20indie%20songs%202026%20%26%20chill'
    );
  }
  assert.equal(buildSafeSearchUrl('   ').ok, false);
});

test('validatePhoneCall validates safe phone numbers and blocks invalid chars', () => {
  const valid = validatePhoneCall('+91 98765-43210', 'Mom');
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.url, 'tel:+919876543210');
    assert.equal(valid.label, 'Call Mom');
  }
  assert.equal(validatePhoneCall('123').ok, false);
  assert.equal(validatePhoneCall('9876543210;drop').ok, false);
  assert.equal(validatePhoneCall('javascript:alert(1)').ok, false);
});

test('buildSafeMessageAction builds safe encoded sms and whatsapp confirmation links', () => {
  const sms = buildSafeMessageAction('+919876543210', 'On my way!', 'sms');
  assert.equal(sms.ok, true);
  if (sms.ok) {
    assert.equal(sms.url, 'sms:+919876543210?body=On%20my%20way!');
    assert.equal(sms.hasDirectNumber, true);
  }

  const wa = buildSafeMessageAction('Mom', 'Good morning!', 'whatsapp');
  assert.equal(wa.ok, true);
  if (wa.ok) {
    assert.equal(wa.url, 'https://wa.me/?text=Good%20morning!');
    assert.equal(wa.hasDirectNumber, false);
  }

  assert.equal(buildSafeMessageAction('+919876543210', '   ', 'sms').ok, false);
});

test('validateMood accepts valid moods and rejects unknown values', () => {
  assert.equal(validateMood('SASSY'), 'sassy');
  assert.equal(validateMood(' chill '), 'chill');
  assert.equal(validateMood('angry'), null);
  assert.equal(validateMood(null), null);
});
