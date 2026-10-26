const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const root = path.join(__dirname, '..');
function load(file, mocks) {
  const source = fs.readFileSync(path.join(root, 'imports/ui', file), 'utf8');
  const { code } = babel.transformSync(source, {
    configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => {
    assert.ok(name in mocks, `Unexpected import ${name}`);
    return mocks[name];
  }, ...mocks.globals });
  return exports;
}

function handler(file, mutation, method, context) {
  const source = fs.readFileSync(path.join(root, 'imports/ui', file), 'utf8');
  const ast = parser.parse(source, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  let callback;
  traverse(ast, { CallExpression(p) {
    const { callee } = p.node;
    if (callee.type === 'MemberExpression' && callee.property.name === method
      && source.slice(callee.object.start, callee.object.end).startsWith(`${mutation}(`)) {
      callback = source.slice(p.node.arguments[0].start, p.node.arguments[0].end);
    }
  } });
  assert.ok(callback, `Missing ${mutation}.${method}`);
  return vm.runInNewContext(`(${callback})`, context);
}

function declaration(file, name, context) {
  const source = fs.readFileSync(path.join(root, 'imports/ui', file), 'utf8');
  const ast = parser.parse(source, { sourceType: 'module' });
  let code;
  traverse(ast, { VariableDeclarator(p) {
    if (p.node.id.name === name) code = source.slice(p.node.init.start, p.node.init.end);
  } });
  assert.ok(code, `Missing declaration ${name}`);
  return vm.runInNewContext(`(${code})`, context);
}

test('error notifications use translations, stable IDs and never expose raw server details', () => {
  const toasts = [];
  const logs = [];
  let intl = { formatMessage: message => `translated:${message.id}` };
  const { notifyActionError } = load('services/notification/action-errors.js', {
    'react-intl': { defineMessages: value => value },
    '/imports/ui/core/singletons/intlHolder': { getIntl: () => intl },
    '/imports/startup/client/logger': { error: (...args) => logs.push(args) },
    './index': { notify: (...args) => toasts.push(args) },
  });
  const operations = ['fullscreen', 'screenshareView', 'screenshareAudio', 'notesLoad', 'notesPin', 'chatEdit', 'chatSend'];
  for (const operation of operations) {
    notifyActionError(operation, new Error('private server detail'));
    const [text, type, , options] = toasts.at(-1);
    assert.ok(text.startsWith('translated:'));
    assert.equal(type, 'error');
    assert.equal(options.toastId, `action-error-${operation}`);
    assert.equal(options.autoClose, 8000);
    assert.ok(!text.includes('private server detail'));
    for (const locale of ['en', 'ru']) {
      const messages = JSON.parse(fs.readFileSync(path.join(root, `public/locales/${locale}.json`), 'utf8'));
      assert.ok(messages[text.replace('translated:', '')], `${locale} translation missing`);
    }
  }
  notifyActionError('fullscreen', new Error('another error'));
  assert.equal(toasts[0][3].toastId, toasts.at(-1)[3].toastId);
  assert.equal(logs.length, operations.length + 1);
  intl = null;
  notifyActionError('notesLoad', null);
  assert.ok(toasts.at(-1)[0].startsWith('Could not open'));
  const count = toasts.length;
  notifyActionError('unknown', null);
  assert.equal(toasts.length, count);
});

function fullscreenSetup() {
  const notices = [];
  const doc = { documentElement: { focus() {} }, activeElement: { blur() {} } };
  const service = load('components/common/fullscreen-button/service.js', {
    '/imports/ui/services/notification/action-errors': { notifyActionError: op => notices.push(op) },
    globals: { document: doc },
  }).default;
  return { doc, service, notices };
}

test('fullscreen requests retain click activation and success does not notify', async () => {
  const s = fullscreenSetup();
  let requested = false;
  s.doc.documentElement.requestFullscreen = () => { requested = true; return Promise.resolve(); };
  const result = s.service.toggleFullScreen();
  assert.equal(requested, true, 'native request must happen before any await');
  assert.equal(await result, true);
  assert.equal(s.notices.length, 0);
});

test('fullscreen rejects and synchronous failures are handled with one error toast', async () => {
  for (const request of [() => Promise.reject(new Error('denied')), () => { throw new Error('denied'); }]) {
    const s = fullscreenSetup();
    s.doc.documentElement.requestFullscreen = request;
    assert.equal(await s.service.toggleFullScreen(), false);
    assert.deepEqual(s.notices, ['fullscreen']);
  }
});

test('fullscreen exit failures notify and legacy fullscreen success stays quiet', async () => {
  const s = fullscreenSetup();
  s.doc.fullscreenElement = s.doc.documentElement;
  s.doc.exitFullscreen = () => Promise.reject(new Error('exit failed'));
  assert.equal(await s.service.toggleFullScreen(), false);
  assert.deepEqual(s.notices, ['fullscreen']);
  s.doc.fullscreenElement = null;
  s.doc.documentElement.webkitRequestFullscreen = () => undefined;
  assert.equal(await s.service.toggleFullScreen(), true);
  assert.equal(s.notices.length, 1);
});

test('unsupported browser fullscreen gives feedback instead of throwing', async () => {
  const s = fullscreenSetup();
  assert.equal(await s.service.toggleFullScreen(), false);
  assert.deepEqual(s.notices, ['fullscreen']);
});

const mutationScenarios = [
  ['components/pads/pads-graphql/component.tsx', 'createSession', 'sharedNotesCreateSession', 'notesLoad'],
  ['components/notes/component.tsx', 'pinSharedNotes', 'sharedNotesSetPinned', 'notesPin'],
  ['components/chat/chat-graphql/chat-message-form/component.tsx', 'chatSendMessage', 'chatSendMessage', 'chatSend'],
  ['components/chat/chat-graphql/chat-message-form/component.tsx', 'chatEditMessage', 'chatEditMessage', 'chatEdit'],
];
for (const [file, mutation, field, operation] of mutationScenarios) {
  test(`${mutation}: rejected, false and partial GraphQL responses notify, success does not`, async () => {
    const notices = [];
    const context = {
      notifyActionError: op => notices.push(op), sendCancelEvents() {},
      logger: { error() {} },
    };
    const onSuccess = handler(file, mutation, 'then', context);
    const onError = handler(file, mutation, 'catch', context);
    await Promise.resolve({ data: { [field]: true } }).then(onSuccess).catch(onError);
    assert.equal(notices.length, 0);
    for (const result of [
      Promise.reject(new Error('network')),
      Promise.resolve({ data: { [field]: false } }),
      Promise.resolve({ data: null }),
      Promise.resolve({ data: { [field]: true }, errors: [{ message: 'partial error' }] }),
    ]) {
      await result.then(onSuccess).catch(onError);
    }
    assert.deepEqual(notices, [operation, operation, operation, operation]);
  });
}

test('failed live microphone change uses the existing audio error notification', async () => {
  const notices = [];
  const onError = handler('components/audio/audio-settings/component.jsx', 'liveChangeInputDevice', 'catch', {
    logger: { warn() {} }, intl: { formatMessage: message => message.id },
    intlMessages: { deviceChangeFailed: { id: 'device-change-failed' } },
    notify: (...args) => notices.push(args),
  });
  await Promise.reject(new Error('device removed')).catch(onError);
  assert.deepEqual(notices, [['device-change-failed', true]]);
});

test('screenshare output catches asynchronous setSinkId failure and only notifies on failure', async () => {
  const notices = [];
  const mediaElement = {
    sinkId: 'default', srcObject: { getAudioTracks: () => [{}] },
    setSinkId: () => Promise.reject(new Error('device removed')),
  };
  const changeOutput = declaration('components/screenshare/service.js', 'setOutputDeviceId', {
    document: { getElementById: () => mediaElement },
    SCREENSHARE_MEDIA_ELEMENT_NAME: 'screenshareVideo',
    logger: { error() {}, debug() {} },
    notifyActionError: op => notices.push(op),
  });
  await changeOutput('another-device');
  assert.deepEqual(notices, ['screenshareAudio']);
  mediaElement.setSinkId = () => Promise.resolve();
  await changeOutput('another-device');
  await changeOutput('default');
  mediaElement.srcObject = null;
  await changeOutput('another-device');
  assert.equal(notices.length, 1);
});

test('screenshare viewer rejection shows an error, successful view stays quiet', async () => {
  const notices = [];
  const bridge = { view: () => Promise.reject(new Error('connection failed')) };
  const view = declaration('components/screenshare/service.js', 'viewScreenshare', {
    screenShareBridge: bridge, logger: { error() {} },
    notifyActionError: op => notices.push(op),
  });
  await view('stream', true);
  assert.deepEqual(notices, ['screenshareView']);
  bridge.view = () => Promise.resolve();
  await view('stream', true);
  assert.equal(notices.length, 1);
});
