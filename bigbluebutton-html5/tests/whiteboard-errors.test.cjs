const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

function declaration(file, name) {
  const source = fs.readFileSync(path.join(__dirname, '../imports/ui/components', file), 'utf8');
  const ast = parser.parse(source, { sourceType: 'module', plugins: ['jsx'] });
  let code;
  traverse(ast, { VariableDeclarator(p) {
    if (p.node.id.name === name) code = source.slice(p.node.init.start, p.node.init.end);
  } });
  assert.ok(code, `Missing declaration ${name}`);
  return code;
}

function clearSetup(records, currentUser = { userId: 'me', presenter: true }) {
  const notices = [];
  const operations = [];
  const shapes = new Map(records.map(shape => [shape.id, shape]));
  const intlMessages = vm.runInNewContext(`(${declaration('whiteboard/service.js', 'intlMessages')})`, {
    defineMessages: messages => messages,
  });
  const clear = vm.runInNewContext(`(${declaration('whiteboard/service.js', 'clearAnnotations')})`, {
    intlMessages, notify: (...args) => notices.push(args),
    notifyWhiteboardError: (intl, operation) => notices.push([operation]),
  });
  const editor = {
    complete: () => operations.push('complete'),
    getCurrentPageShapes: () => [...shapes.values()],
    getInstanceState: () => ({ isReadonly: false }),
    getShape: id => shapes.get(id),
    isShapeOrAncestorLocked: shape => !!shape.isLocked,
    deleteShapes: ids => {
      operations.push('delete');
      ids.forEach(id => { if (!shapes.get(id).isLocked) shapes.delete(id); });
    },
  };
  const intl = { formatMessage: message => message.id };
  return { shapes, notices, operations, editor, run: () => clear(editor, currentUser, intl),
    withoutEditor: () => clear(null, currentUser, intl) };
}

const background = { id: 'shape:BG-1', isLocked: true };
const own = { id: 'shape:own', meta: { createdBy: 'me' } };
const other = { id: 'shape:other', meta: { createdBy: 'other' } };

test('clear completes an edit, deletes annotations, and preserves the slide background', () => {
  const s = clearSetup([background, own, other]);
  assert.equal(s.run(), true);
  assert.deepEqual(s.operations, ['complete', 'delete']);
  assert.deepEqual([...s.shapes.keys()], ['shape:BG-1']);
  assert.equal(s.notices.length, 0);
});

test('a whiteboard writer can clear their own annotations without deleting another user’s work', () => {
  const s = clearSetup([background, own, other], { userId: 'me' });
  assert.equal(s.run(), true);
  assert.deepEqual([...s.shapes.keys()], ['shape:BG-1', 'shape:other']);
});

test('locked annotations produce feedback instead of silently claiming a successful clear', () => {
  const s = clearSetup([background, { ...own, isLocked: true }]);
  assert.equal(s.run(), false);
  assert.equal(s.notices[0][0], 'app.whiteboard.annotations.locked');
  assert.ok(s.shapes.has(own.id));
});

test('a missing editor and a readonly editor give feedback without an uncaught exception', () => {
  const s = clearSetup([background, own]);
  assert.equal(s.withoutEditor(), false);
  assert.equal(s.notices[0][0], 'clear');
  s.editor.getInstanceState = () => ({ isReadonly: true });
  assert.equal(s.run(), false);
  assert.equal(s.notices[1][0], 'app.whiteboard.annotations.notAllowed');
});

function deletionSetup(mutate) {
  const notices = [];
  const restored = [];
  const pageRef = { current: 'pres/1' };
  const remove = vm.runInNewContext(`(${declaration('whiteboard/container.jsx', 'removeShapes')})`, {
    curPageIdRef: pageRef, presentationDeleteAnnotations: mutate,
    discardPendingAnnotations: () => {}, intl: {},
    notifyWhiteboardError: (intl, operation) => notices.push(operation),
    logger: { error: () => {} },
  });
  const editor = { getShape: () => null, store: {
    mergeRemoteChanges: fn => fn(), put: records => restored.push(...records),
  } };
  return { pageRef, notices, restored, editor, run: () => remove([own.id], [own], editor) };
}

for (const [label, mutate] of [
  ['rejected request', async () => { throw new Error('offline'); }],
  ['false response', async () => ({ data: { presAnnotationDelete: false } })],
  ['GraphQL errors', async () => ({ errors: [{ message: 'failure' }] })],
]) {
  test(`delete handles ${label}, restores removed shapes and shows a retryable error`, async () => {
    const s = deletionSetup(mutate);
    assert.equal(await s.run(), false);
    assert.deepEqual(s.notices, ['delete']);
    assert.deepEqual(s.restored, [own]);
  });
}

test('successful server deletion does not restore the shape or show an error', async () => {
  const s = deletionSetup(async () => ({ data: { presAnnotationDelete: true } }));
  assert.equal(await s.run(), true);
  assert.equal(s.restored.length, 0);
  assert.equal(s.notices.length, 0);
});

test('a late deletion failure does not restore shapes onto a different slide', async () => {
  let reject;
  const s = deletionSetup(() => new Promise((resolve, fail) => { reject = fail; }));
  const result = s.run();
  s.pageRef.current = 'pres/2';
  reject(new Error('offline'));
  assert.equal(await result, false);
  assert.equal(s.restored.length, 0);
});

test('failed saves remain retryable and notify only once until a successful save', async () => {
  const notices = [];
  let success = false;
  const submit = vm.runInNewContext(`(${declaration('whiteboard/container.jsx', 'submitAnnotations')})`, {
    curPageIdRef: { current: 'pres/1' }, saveErrorShownRef: { current: false }, intl: {},
    presentationSubmitAnnotations: async () => ({ data: { presAnnotationSubmit: success } }),
    notifyWhiteboardError: (intl, operation) => notices.push(operation),
  });
  assert.equal(await submit([]), false);
  assert.equal(await submit([]), false);
  assert.deepEqual(notices, ['save']);
  success = true;
  assert.equal(await submit([]), true);
  success = false;
  assert.equal(await submit([]), false);
  assert.deepEqual(notices, ['save', 'save']);
});

test('the existing toast host moves into and out of fullscreen without remounting Toastify', () => {
  const source = fs.readFileSync(path.join(__dirname, '../imports/ui/components/common/toast/container.jsx'), 'utf8');
  const { code } = babel.transformSync(source, {
    configFile: false, babelrc: false,
    presets: [require.resolve('@babel/preset-react')],
    plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
  });
  const events = new Map();
  let fullscreen = null;
  function element() {
    return { setAttribute() {}, appendChild(node) { node.parentNode = this; },
      remove() { this.parentNode = null; } };
  }
  const body = element();
  const document = { body, createElement: element,
    addEventListener: (name, fn) => events.set(name, fn),
    removeEventListener: (name) => events.delete(name),
  };
  const exports = {};
  vm.runInNewContext(code, { exports, document, require: name => {
    if (name === 'react') return { Component: class {}, createElement: (type, props) => ({ type, props }) };
    if (name === 'react-dom') return { createPortal: (children, root) => ({ children, root }) };
    if (name === './styles') return {};
    if (name.endsWith('/settings')) return { getSettingsSingletonInstance: () => ({ application: {} }) };
    if (name.endsWith('/fullscreen-button/service')) return { getFullscreenElement: () => fullscreen };
    throw new Error(`Unexpected import: ${name}`);
  } });
  const container = new exports.default({});
  container.componentDidMount();
  const host = container.render().root;
  assert.equal(host.parentNode, body);
  fullscreen = element();
  events.get('fullscreenchange')();
  assert.equal(host.parentNode, fullscreen);
  assert.equal(container.render().root, host);
  fullscreen = null;
  events.get('webkitfullscreenchange')();
  assert.equal(host.parentNode, body);
  container.componentWillUnmount();
  assert.equal(host.parentNode, null);
  assert.equal(events.size, 0);
});
