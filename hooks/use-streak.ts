"use client";

import { useCallback, useEffect, useRef } from "react";

import { useRecordStreakVisit } from "api/main";
import { toDayKey } from "lib/streak";
import useStore from "store/general";

export const useStreak = () => {
    const streak = useStore((state) => state.streak);
    const setStreak = useStore((state) => state.setStreak);

    const { mutateAsync: recordVisit, data: visit, reset } = useRecordStreakVisit();
    const reached = visit?.reached ?? null;
    const frozen = visit?.frozen ?? 0;

    const reportedDay = useRef<string | null>(null);

    const sync = useCallback(async () => {
        const day = toDayKey();
        if (reportedDay.current === day) return;
        reportedDay.current = day;

        try {
            const result = await recordVisit({ day });
            setStreak(result.streak);
        } catch {
            reportedDay.current = null;
        }
    }, [recordVisit, setStreak]);

    useEffect(() => {
        void sync();

        const onVisible = () => {
            if (document.visibilityState === "visible") void sync();
        };

        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
    }, [sync]);

    const clearMilestone = useCallback(() => reset(), [reset]);

    return { record: streak, reached, frozen, clearMilestone };
};
