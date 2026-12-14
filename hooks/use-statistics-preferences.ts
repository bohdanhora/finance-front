"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { CONNECTIONS_QUERY_KEY, putStatisticsPreferences, useConnections } from "api/connections";
import { ConnectionsResponse, StatisticsPreferences } from "types/transactions";

const STORAGE_KEY = "finance:statistics-preferences";

const EMPTY: StatisticsPreferences = {
    hiddenCategories: [],
    hiddenTransactions: [],
    categoryLimits: {},
    dailyLimits: {},
};

const uniqueStrings = (value: unknown) =>
    Array.isArray(value)
        ? [...new Set(value.filter((item): item is string => typeof item === "string" && item.length > 0))]
        : [];

const positiveLimits = (value: unknown) =>
    Object.fromEntries(
        Object.entries(value && typeof value === "object" ? value : {})
            .map(([key, limit]): [string, number] => [key, Number(limit)])
            .filter(([, limit]) => Number.isFinite(limit) && limit > 0),
    );

const sanitize = (value: unknown): StatisticsPreferences => {
    const source = (value && typeof value === "object" ? value : {}) as Partial<StatisticsPreferences>;
    return {
        hiddenCategories: uniqueStrings(source.hiddenCategories),
        hiddenTransactions: uniqueStrings(source.hiddenTransactions),
        categoryLimits: positiveLimits(source.categoryLimits),
        dailyLimits: positiveLimits(source.dailyLimits),
    };
};

const isEmpty = (preferences: StatisticsPreferences) =>
    !preferences.hiddenCategories.length &&
    !preferences.hiddenTransactions.length &&
    !Object.keys(preferences.categoryLimits).length &&
    !Object.keys(preferences.dailyLimits).length;

const readCache = (): StatisticsPreferences => {
    try {
        return sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"));
    } catch {
        return EMPTY;
    }
};

const writeCache = (preferences: StatisticsPreferences) => {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {}
};

export const useStatisticsPreferences = () => {
    const queryClient = useQueryClient();
    const { data } = useConnections();
    const [preferences, setPreferences] = useState<StatisticsPreferences>(() =>
        data?.statistics ? sanitize(data.statistics) : readCache(),
    );
    const uploaded = useRef(false);

    const [syncedData, setSyncedData] = useState(data);
    if (syncedData !== data) {
        setSyncedData(data);
        if (data?.statistics) setPreferences(sanitize(data.statistics));
    }

    useEffect(() => {
        if (!data) return;

        if (data.statistics) {
            writeCache(sanitize(data.statistics));
            return;
        }

        const local = readCache();
        if (data.statistics === null && !isEmpty(local) && !uploaded.current) {
            uploaded.current = true;
            putStatisticsPreferences(local).catch(() => undefined);
        }
    }, [data]);

    const latest = useRef(preferences);
    useLayoutEffect(() => {
        latest.current = preferences;
    });

    const save = useCallback(
        (next: StatisticsPreferences) => {
            const clean = sanitize(next);
            latest.current = clean;
            setPreferences(clean);
            writeCache(clean);
            queryClient.setQueryData<ConnectionsResponse>(CONNECTIONS_QUERY_KEY, (current) =>
                current && current.statistics !== undefined ? { ...current, statistics: clean } : current,
            );
            putStatisticsPreferences(clean).catch(() => undefined);
        },
        [queryClient],
    );

    const update = useCallback(
        (change: (current: StatisticsPreferences) => Partial<StatisticsPreferences>) =>
            save({ ...latest.current, ...change(latest.current) }),
        [save],
    );

    const hidden = useMemo(() => new Set(preferences.hiddenCategories), [preferences.hiddenCategories]);

    const hiddenTransactions = useMemo(() => new Set(preferences.hiddenTransactions), [preferences.hiddenTransactions]);

    const toggleTransaction = useCallback(
        (id: string) =>
            update((current) => ({
                hiddenTransactions: current.hiddenTransactions.includes(id)
                    ? current.hiddenTransactions.filter((item) => item !== id)
                    : [...current.hiddenTransactions, id],
            })),
        [update],
    );

    const hideTransactions = useCallback(
        (ids: string[]) => update((current) => ({ hiddenTransactions: [...current.hiddenTransactions, ...ids] })),
        [update],
    );

    const setHidden = useCallback((hiddenCategories: string[]) => update(() => ({ hiddenCategories })), [update]);

    const toggle = useCallback(
        (category: string) =>
            update((current) => ({
                hiddenCategories: current.hiddenCategories.includes(category)
                    ? current.hiddenCategories.filter((item) => item !== category)
                    : [...current.hiddenCategories, category],
            })),
        [update],
    );

    const showOnly = useCallback(
        (category: string, all: string[]) => setHidden(all.filter((item) => item !== category)),
        [setHidden],
    );

    const setLimit = useCallback(
        (category: string, limit: number | null) =>
            update((current) => {
                const categoryLimits = { ...current.categoryLimits };
                if (limit && limit > 0) categoryLimits[category] = Math.round(limit * 100) / 100;
                else delete categoryLimits[category];
                return { categoryLimits };
            }),
        [update],
    );

    const setDailyLimit = useCallback(
        (scope: string, limit: number | null) =>
            update((current) => {
                const dailyLimits = { ...current.dailyLimits };
                if (limit && limit > 0) dailyLimits[scope] = Math.round(limit * 100) / 100;
                else delete dailyLimits[scope];
                return { dailyLimits };
            }),
        [update],
    );

    return {
        hidden,
        hiddenTransactions,
        toggleTransaction,
        hideTransactions,
        showAllTransactions: () => update(() => ({ hiddenTransactions: [] })),
        showEverything: () => update(() => ({ hiddenCategories: [], hiddenTransactions: [] })),
        limits: preferences.categoryLimits,
        toggle,
        showOnly,
        showAll: () => setHidden([]),
        setHidden,
        setLimit,
        dailyLimits: preferences.dailyLimits,
        setDailyLimit,
    };
};
