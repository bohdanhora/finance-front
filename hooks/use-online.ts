"use client";

import { useSyncExternalStore } from "react";

const subscribeNothing = () => () => {};
const yes = () => true;
const no = () => false;
const readOnline = () => navigator.onLine;
const subscribeOnline = (notify: () => void) => {
    window.addEventListener("online", notify);
    window.addEventListener("offline", notify);
    return () => {
        window.removeEventListener("online", notify);
        window.removeEventListener("offline", notify);
    };
};

export const useMounted = () => useSyncExternalStore(subscribeNothing, yes, no);

export const useOnline = () => useSyncExternalStore(subscribeOnline, readOnline, yes);
