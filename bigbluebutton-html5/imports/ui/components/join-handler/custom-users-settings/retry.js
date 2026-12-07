// Сразу после входа ядро BBB (akka) может ещё не знать пользователя: в часы пик регистрация
// из bbb-web запаздывает на секунды, иногда до минуты, и /api/rest/userMetadata отвечает 400.
// Обновление страницы через несколько секунд помогает, поэтому клиент повторяет запрос сам,
// пока не выйдет окно ожидания, и только потом показывает страницу ошибки.
export const METADATA_RETRY_WINDOW_MS = 75000;

const RETRYABLE_STATUSES = new Set([400, 408, 425, 429, 500, 502, 503, 504]);

export const isRetryableStatus = (status) => RETRYABLE_STATUSES.has(Number(status));

export const retryDelay = (attempt) => Math.min(1000 * (2 ** attempt), 5000);

const abortError = (signal) => signal.reason || new Error('aborted');

const wait = (ms, signal) => new Promise((resolve, reject) => {
  if (signal && signal.aborted) {
    reject(abortError(signal));
    return;
  }
  let timer;
  const onAbort = () => {
    clearTimeout(timer);
    reject(abortError(signal));
  };
  timer = setTimeout(() => {
    if (signal) signal.removeEventListener('abort', onAbort);
    resolve();
  }, ms);
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
});

/**
 * Calls request() until it returns a non-retryable response or the retry window ends.
 * Resolves with the last response (the caller decides how to report a failure); rejects with
 * the last network error or with the abort reason.
 */
export const fetchWithJoinRetry = (request, options = {}) => {
  const {
    signal,
    windowMs = METADATA_RETRY_WINDOW_MS,
    now = Date.now,
    sleep = wait,
  } = options;
  const deadline = now() + windowMs;
  const canRetry = (attempt) => !(signal && signal.aborted)
    && now() + retryDelay(attempt) <= deadline;

  const attemptRequest = (attempt) => request().then(
    (response) => {
      if (signal && signal.aborted && !response.ok) throw abortError(signal);
      if (response.ok || !isRetryableStatus(response.status) || !canRetry(attempt)) {
        return response;
      }
      return sleep(retryDelay(attempt), signal).then(() => attemptRequest(attempt + 1));
    },
    (error) => {
      if (!canRetry(attempt)) throw error;
      return sleep(retryDelay(attempt), signal).then(() => attemptRequest(attempt + 1));
    },
  );

  return attemptRequest(0);
};
