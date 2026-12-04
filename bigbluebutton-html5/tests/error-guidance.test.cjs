const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../imports/ui/components/error-screen/guidance.js'), 'utf8');
const modulePromise = import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('HTTP/ACL denial is not described as an action by the teacher', async () => {
  const { getErrorGuidance } = await modulePromise;
  for (const code of ['403', '4403', 'acl-not-allowed']) {
    const result = getErrorGuidance(code);
    assert.equal(result.category, 'access');
    assert.equal(result.support, true);
    assert.doesNotMatch(result.title, /исключ|удалил|заблок/);
    assert.match(result.action, /личного кабинета/);
  }
});

test('server faults provide support without blaming the connection or the user', async () => {
  const { getErrorGuidance, SUPPORT_URL } = await modulePromise;
  for (const code of ['500', '502', '503', '504', 'internal_error', 'ENDED_DUE_TO_SERVICE_INTERRUPTION']) {
    const result = getErrorGuidance(code, 'ru', true);
    assert.equal(result.category, 'server');
    assert.equal(result.support, true);
    assert.match(result.action, /техническую поддержку/);
  }
  assert.equal(SUPPORT_URL, 'https://impulse-lms.com/');
});

test('actual removal and expired authentication have different explanations', async () => {
  const { getErrorGuidance } = await modulePromise;
  const expired = getErrorGuidance('validate_token_failed_eject_reason');
  const removed = getErrorGuidance('user_requested_eject_reason');
  assert.equal(expired.category, 'session');
  assert.doesNotMatch(expired.title, /удалил/);
  assert.equal(removed.category, 'removed');
  assert.match(removed.title, /Ведущий удалил/);
  assert.equal(removed.support, false);
});

test('duplicate sessions and room capacity have specific recovery instructions', async () => {
  const { getErrorGuidance } = await modulePromise;
  const duplicate = getErrorGuidance('duplicate_user_in_meeting_eject_reason');
  assert.match(duplicate.action, /последней открытой вкладке/);
  assert.equal(duplicate.support, false);
  const full = getErrorGuidance('max_participants_reason');
  assert.match(full.action, /администратору школы/);
  assert.equal(full.support, false);
});

test('an offline report is used only when the error does not establish a different cause', async () => {
  const { getErrorGuidance } = await modulePromise;
  assert.equal(getErrorGuidance('request_timeout', 'ru', true).category, 'offline');
  assert.equal(getErrorGuidance('request_timeout', 'ru', false).category, 'network');
  assert.equal(getErrorGuidance('403', 'ru', true).category, 'access');
});

test('unknown errors cannot expose raw server messages, credentials or URLs', async () => {
  const { getErrorGuidance, connectionErrorCode } = await modulePromise;
  const privateMessage = 'password=secret https://example.test/?sessionToken=private';
  const error = new Error(privateMessage, { cause: privateMessage });
  const result = getErrorGuidance(connectionErrorCode(error));
  assert.equal(result.code, 'unknown');
  assert.equal(result.support, true);
  assert.doesNotMatch(JSON.stringify(result), /secret|sessionToken|example.test/);
  assert.match(result.description, /определить.*не удалось/);
});

test('failed settings requests preserve HTTP status and do not imply a completed lesson', async () => {
  const { connectionErrorCode, getErrorGuidance } = await modulePromise;
  assert.equal(connectionErrorCode(new Error('Invalid JSON', { cause: '503' }), 'client_settings_failed'), '503');
  assert.equal(connectionErrorCode({ response: { status: 401 } }, 'connection_settings_failed'), '401');
  assert.equal(connectionErrorCode({ name: 'AbortError' }), 'request_timeout');
  const result = getErrorGuidance(connectionErrorCode(new SyntaxError('Unexpected token'), 'client_settings_failed'));
  assert.equal(result.category, 'settings');
  assert.doesNotMatch(result.title, /завершено/);
});

test('Russian is available before localization initializes, with an English equivalent', async () => {
  const { getErrorGuidance } = await modulePromise;
  assert.match(getErrorGuidance('503', undefined).title, /Сбой/);
  assert.match(getErrorGuidance('503', 'ru-RU').title, /Сбой/);
  assert.equal(getErrorGuidance('503', 'en-US').title, 'Video service error');
});

test('a rejected rejoin cannot replace the original duplicate-session reason', async () => {
  const { sessionEndReason, getErrorGuidance } = await modulePromise;
  const code = sessionEndReason({ loggedOut: false, joinErrorCode: 'user_requested_eject_reason', ejectReasonCode: 'duplicate_user_in_meeting_eject_reason' });
  assert.equal(getErrorGuidance(code).category, 'replaced');
  const unknownActor = sessionEndReason({ joinErrorCode: 'user_requested_eject_reason', ejectReasonCode: '' });
  assert.equal(getErrorGuidance(unknownActor).category, 'session');
  assert.doesNotMatch(getErrorGuidance(unknownActor).title, /удалил/);
  assert.equal(sessionEndReason({ ejectReasonCode: 'user_requested_eject_reason' }), 'user_requested_eject_reason');
  assert.equal(sessionEndReason({ loggedOut: true, ejectReasonCode: 'duplicate_user_in_meeting_eject_reason' }), 'user_logged_out_reason');
  assert.equal(sessionEndReason({ joinErrorCode: '', ejectReasonCode: 'not_eject_reason' }), '');
});
