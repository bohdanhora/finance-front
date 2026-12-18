export const OFFLINE_QUEUE_KEY = "finance:offline-queue";

export type QueuedOperation<T> = {
    id: string;
    payload: T;
    queuedAt: string;
    owner?: string;
    error?: string;
};

export const isNetworkError = (error: unknown, online = typeof navigator === "undefined" ? true : navigator.onLine) => {
    if (!online) return true;
    const candidate = error as { response?: unknown; code?: string; isAxiosError?: boolean } | null;
    if (!candidate || typeof candidate !== "object") return false;
    if (candidate.response) return false;
    return (
        candidate.isAxiosError === true ||
        candidate.code === "ERR_NETWORK" ||
        candidate.code === "ECONNABORTED" ||
        candidate.code === "ETIMEDOUT"
    );
};

export const enqueue = <T extends { id: string }>(
    queue: QueuedOperation<T>[],
    payload: T,
    now = new Date(),
    owner?: string,
): QueuedOperation<T>[] =>
    queue.some((item) => item.id === payload.id)
        ? queue
        : [...queue, { id: payload.id, payload, queuedAt: now.toISOString(), ...(owner ? { owner } : {}) }];

export const ownedBy = <T>(queue: QueuedOperation<T>[], owner: string | undefined) =>
    queue.filter((item) => !item.owner || item.owner === owner);

export const parseQueue = <T>(raw: string | null): QueuedOperation<T>[] => {
    if (!raw) return [];
    try {
        const value = JSON.parse(raw) as unknown;
        return Array.isArray(value)
            ? value.filter(
                  (item): item is QueuedOperation<T> =>
                      !!item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string",
              )
            : [];
    } catch {
        return [];
    }
};
