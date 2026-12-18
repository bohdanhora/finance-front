import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import Cookies from "js-cookie";

import { enqueue, OFFLINE_QUEUE_KEY, ownedBy, parseQueue, QueuedOperation } from "lib/offline-queue";
import { NewTransactionPaymentsPayload } from "types/transactions";

type OfflineState = {
    queue: QueuedOperation<NewTransactionPaymentsPayload>[];
    add: (payload: NewTransactionPaymentsPayload) => void;
    remove: (id: string) => void;
    fail: (id: string, error: string) => void;
};

const read = () => {
    try {
        return typeof window === "undefined"
            ? []
            : parseQueue<NewTransactionPaymentsPayload>(window.localStorage.getItem(OFFLINE_QUEUE_KEY));
    } catch {
        return [];
    }
};

const write = (queue: QueuedOperation<NewTransactionPaymentsPayload>[]) => {
    try {
        if (queue.length) window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
        else window.localStorage.removeItem(OFFLINE_QUEUE_KEY);
    } catch {}
    return { queue };
};

export const currentOwner = () => Cookies.get("userId") || undefined;

const useOfflineStore = create<OfflineState>((set) => ({
    queue: read(),
    add: (payload) => set((state) => write(enqueue(state.queue, payload, new Date(), currentOwner()))),
    remove: (id) => set((state) => write(state.queue.filter((item) => item.id !== id))),
    fail: (id, error) => set((state) => write(state.queue.map((item) => (item.id === id ? { ...item, error } : item)))),
}));

export const useOwnQueue = () => useOfflineStore(useShallow((state) => ownedBy(state.queue, currentOwner())));

export const ownQueueNow = () => ownedBy(useOfflineStore.getState().queue, currentOwner());

export default useOfflineStore;
