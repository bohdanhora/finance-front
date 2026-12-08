"use client";

import { useSyncExternalStore } from "react";

import { useHydrated } from "hooks/use-hydrated";
import { MONOBANK_TOKEN_EVENT, readMonobankToken } from "lib/monobank";

const subscribe = (onChange: () => void) => {
    window.addEventListener(MONOBANK_TOKEN_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
        window.removeEventListener(MONOBANK_TOKEN_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
};

export const useMonobankToken = () => {
    const token = useSyncExternalStore(subscribe, readMonobankToken, () => null);
    const ready = useHydrated();

    return { token, ready, connected: Boolean(token) };
};
