const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(
  path.join(__dirname, '../imports/ui/components/join-handler/custom-users-settings/retry.js'),
  'utf8',
);
const modulePromise = import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const clock = () => {
  let time = 0;
  return {
    now: () => time,
    sleep: (ms) => {
      time += ms;
      return Promise.resolve();
    },
  };
};

const responses = (...statuses) => {
  const calls = [];
  const request = () => {
    const status = statuses[Math.min(calls.length, statuses.length - 1)];
    calls.push(status);
    if (status instanceof Error) return Promise.reject(status);
    return Promise.resolve({ ok: status >= 200 && status < 300, status });
  };
  return { calls, request };
};

test('400 right after joining is retried until the core knows the user', async () => {
  const { fetchWithJoinRetry } = await modulePromise;
  const { calls, request } = responses(400, 400, 400, 200);
  const response = await fetchWithJoinRetry(request, clock());
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [400, 400, 400, 200]);
});

test('authorization failures are reported at once', async () => {
  const { fetchWithJoinRetry } = await modulePromise;
  const { calls, request } = responses(401);
  const response = await fetchWithJoinRetry(request, clock());
  assert.equal(response.status, 401);
  assert.equal(calls.length, 1);
});

test('the error page appears once the retry window is over', async () => {
  const { fetchWithJoinRetry, METADATA_RETRY_WINDOW_MS } = await modulePromise;
  const time = clock();
  const { calls, request } = responses(400);
  const response = await fetchWithJoinRetry(request, time);
  assert.equal(response.status, 400);
  assert.ok(calls.length > 5);
  assert.ok(time.now() <= METADATA_RETRY_WINDOW_MS);
});

test('network errors are retried too', async () => {
  const { fetchWithJoinRetry } = await modulePromise;
  const { calls, request } = responses(new TypeError('Failed to fetch'), 200);
  const response = await fetchWithJoinRetry(request, clock());
  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
});

test('an aborted connection stops retrying', async () => {
  const { fetchWithJoinRetry } = await modulePromise;
  const controller = new AbortController();
  const { calls, request } = responses(400);
  const pending = fetchWithJoinRetry(request, { signal: controller.signal });
  controller.abort(new Error('request_timeout'));
  await assert.rejects(pending, /request_timeout/);
  assert.equal(calls.length, 1);
});
