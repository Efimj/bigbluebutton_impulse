const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const babel = require('@babel/core');

function sourceFile(relativePath) {
  const source = fs.readFileSync(path.join(__dirname, '../imports/ui/components', relativePath), 'utf8');
  return { source, ast: parser.parse(source, { sourceType: 'module', plugins: ['jsx'] }) };
}

test('modal parent selectors retain the old parent so ReactModal can reparent on fullscreen entry', () => {
  const { source } = sourceFile('common/modal/base/component.jsx');
  const { code } = babel.transformSync(source, {
    configFile: false, babelrc: false,
    presets: [require.resolve('@babel/preset-react')],
    plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
  });
  const outside = { id: 'modals-container' };
  const fullscreen = { id: 'presentation' };
  let currentFullscreen = null;
  const exports = {};
  vm.runInNewContext(code, {
    exports, document: { querySelector: () => outside },
    require: (name) => {
      if (name === 'react') return {
        createElement: (type, props) => ({ type, props }),
        useCallback: (fn) => fn, useEffect: () => {},
      };
      if (name === './styles') return { BaseModal: 'modal' };
      if (name.endsWith('/fullscreen-button/service')) return { getFullscreenElement: () => currentFullscreen };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const BaseModal = exports.default.BaseModal;
  const previous = BaseModal({ isOpen: false });
  currentFullscreen = fullscreen;
  const next = BaseModal({ isOpen: true });
  assert.equal(previous.props.parentSelector(), outside);
  assert.equal(next.props.parentSelector(), fullscreen);
  assert.equal(next.props.ariaHideApp, false);
});

test('ending a pinch before React flushes the queued update keeps its starting transform', () => {
  const { source, ast } = sourceFile('screenshare/component.jsx');
  const methods = [];
  traverse(ast, { ClassMethod(p) {
    if (['handleScreenshareTouchMove', 'handleScreenshareZoomUpdate'].includes(p.node.key.name)) {
      methods.push(source.slice(p.node.start, p.node.end));
    }
  } });
  const context = vm.createContext({
    MIN_SCREENSHARE_ZOOM: 1,
    MAX_SCREENSHARE_ZOOM: 4,
    getScreensharePoint: () => ({ x: 120, y: 100, width: 390, height: 300 }),
    constrainScreenshareOffsets: (zoom, x, y, width, height) => ({
      offsetX: Math.min(0, Math.max(width * (1 - zoom), x)),
      offsetY: Math.min(0, Math.max(height * (1 - zoom), y)),
    }),
  });
  const Component = vm.runInContext(`(class { ${methods.join('\n')} })`, context);
  const component = new Component();
  component.state = { screenshareZoom: 1, screenshareOffsetX: 0, screenshareOffsetY: 0 };
  component.pinchGesture = { distance: 100, center: { x: 100, y: 100 }, transform: { zoom: 1, offsetX: 0, offsetY: 0 } };
  const updates = [];
  component.setState = (update) => updates.push(update);
  component.handleScreenshareTouchMove({
    touches: [{ clientX: 20, clientY: 100 }, { clientX: 220, clientY: 100 }],
    preventDefault() {}, stopPropagation() {},
  });
  component.pinchGesture = null;
  assert.equal(updates.length, 1);
  const nextState = updates[0](component.state);
  assert.equal(nextState.screenshareZoom, 2);
  assert.equal(nextState.screenshareOffsetX, -80);
  assert.equal(nextState.screenshareOffsetY, -100);
});

test('eraser removes an older pending shape update before the next stroke is persisted', () => {
  const { source, ast } = sourceFile('whiteboard/component.jsx');
  let callback;
  traverse(ast, { CallExpression(p) {
    const { callee, arguments: args } = p.node;
    if (callee.type === 'MemberExpression' && callee.property.name === 'listen'
      && args[1]?.properties?.some((prop) => prop.key.name === 'scope' && prop.value.value === 'document')) {
      callback = source.slice(args[0].start, args[0].end);
    }
  } });
  assert.ok(callback);
  const shape = { id: 'shape:erased', type: 'draw', meta: { createdBy: 'user' } };
  const shapeBatchRef = { current: {} };
  const removed = [];
  const listener = vm.runInNewContext(`(${callback})`, {
    shapeBatchRef, currentUser: { userId: 'user' }, presentationIdRef: { current: 'pres' },
    maxNumberOfAnnotations: 1000, editor: { getCurrentPageShapes: () => [shape] },
    createLookup: () => ({ [shape.id]: shape }), prevShapesRef: { current: {} },
    getDifferences: () => null, isValidShapeType: () => true,
    removeShapes: (ids) => removed.push(...ids),
  });
  listener({ changes: { added: {}, updated: { [shape.id]: [shape, shape] }, removed: {} } });
  assert.ok(shapeBatchRef.current[shape.id]);
  listener({ changes: { added: {}, updated: {}, removed: { [shape.id]: shape } } });
  assert.equal(shapeBatchRef.current[shape.id], undefined);
  assert.deepEqual(removed, [shape.id]);
});

test('erasing cancels buffered upserts without preventing later undo from restoring a shape', async () => {
  const { source, ast } = sourceFile('whiteboard/service.js');
  const names = new Set([
    'annotationsQueue', 'annotationsMaxDelayQueueSize', 'annotationsBufferTimeMin',
    'annotationsBufferTimeMax', 'annotationsRetryDelay', 'annotationsSenderIsRunning',
    'proccessAnnotationsQueue', 'sendAnnotation', 'discardPendingAnnotations',
  ]);
  const declarations = ast.program.body.filter((node) => node.type === 'VariableDeclaration'
    && node.declarations.some((decl) => names.has(decl.id.name)));
  const scheduled = [];
  const api = vm.runInNewContext(`${declarations.map((node) => source.slice(node.start, node.end)).join('\n')}
    ;({sendAnnotation, discardPendingAnnotations})`, { setTimeout: (fn) => scheduled.push(fn) });
  const submitted = [];
  const submit = async (annotations) => { submitted.push(...annotations.map((a) => a.id)); return true; };
  api.sendAnnotation({ id: 'erased' }, submit);
  api.sendAnnotation({ id: 'kept' }, submit);
  api.discardPendingAnnotations(['erased']);
  await scheduled.shift()();
  assert.deepEqual(submitted, ['kept']);
  api.sendAnnotation({ id: 'erased' }, submit);
  await scheduled.shift()();
  assert.deepEqual(submitted, ['kept', 'erased']);
});
