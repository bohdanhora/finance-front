"use client";

import { useMemo, useSyncExternalStore } from "react";

import { useHydrated } from "hooks/use-hydrated";
import {
    MONOBANK_TOKEN_EVENT,
    monobankTokenList,
    parseMonobankExtras,
    readMonobankExtrasRaw,
    readMonobankToken,
} from "lib/monobank";

const subscribe = (onChange: () => void) => {
    window.addEventListener(MONOBANK_TOKEN_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
        window.removeEventListener(MONOBANK_TOKEN_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
};

export const useMonobankTokens = () => {
    const main = useSyncExternalStore(subscribe, readMonobankToken, () => null);
    const extras = useSyncExternalStore(subscribe, readMonobankExtrasRaw, () => "[]");
    const tokens = useMemo(() => monobankTokenList(main, parseMonobankExtras(extras)), [extras, main]);
    const ready = useHydrated();

    return { tokens, ready, connected: tokens.length > 0 };
};
