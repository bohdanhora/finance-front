"use client";

import { useSyncExternalStore } from "react";

import { useHydrated } from "hooks/use-hydrated";

import { type AssistantProvider, DEFAULT_PROVIDER_ID, getProvider } from "lib/assistant/providers";
import {
    ASSISTANT_KEY_EVENT,
    readBaseUrl,
    readKey,
    readModel,
    readModelList,
    readProviderId,
} from "lib/assistant/storage";

export type AssistantSettings = {
    provider: AssistantProvider;
    apiKey: string | null;
    model: string;
    baseURL: string;
    models: string[];
    connected: boolean;
    ready: boolean;
};

const read = (): Omit<AssistantSettings, "ready"> => {
    const providerId = readProviderId();
    const provider = getProvider(providerId);
    const baseURL = provider.id === "custom" ? readBaseUrl() : provider.baseURL || "";

    return {
        provider,
        apiKey: readKey(providerId),
        model: readModel(providerId),
        baseURL,
        models: readModelList(providerId),
        connected: Boolean(readKey(providerId)),
    };
};

type Snapshot = Omit<AssistantSettings, "ready">;

const SERVER_SNAPSHOT: Snapshot = {
    provider: getProvider(DEFAULT_PROVIDER_ID),
    apiKey: null,
    model: getProvider(DEFAULT_PROVIDER_ID).defaultModel,
    baseURL: "",
    models: [],
    connected: false,
};

let cached: { key: string; value: Snapshot } | null = null;

const snapshot = (): Snapshot => {
    const value = read();
    const key = JSON.stringify([value.provider.id, value.apiKey, value.model, value.baseURL, value.models]);
    if (cached?.key !== key) cached = { key, value };
    return cached.value;
};

const subscribe = (onChange: () => void) => {
    window.addEventListener(ASSISTANT_KEY_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
        window.removeEventListener(ASSISTANT_KEY_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
};

export const useAssistantSettings = (): AssistantSettings => {
    const state = useSyncExternalStore(subscribe, snapshot, () => SERVER_SNAPSHOT);
    const ready = useHydrated();

    return { ...state, ready };
};
