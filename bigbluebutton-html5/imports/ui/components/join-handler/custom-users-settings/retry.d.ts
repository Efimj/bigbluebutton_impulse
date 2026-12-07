export declare const METADATA_RETRY_WINDOW_MS: number;

export declare const isRetryableStatus: (status: number | string) => boolean;

export declare const retryDelay: (attempt: number) => number;

export declare const fetchWithJoinRetry: (
  request: () => Promise<Response>,
  options?: {
    signal?: AbortSignal;
    windowMs?: number;
    now?: () => number;
    sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  },
) => Promise<Response>;
