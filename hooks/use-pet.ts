"use client";

import { useEffect, useMemo, useRef } from "react";

import { usePetQuery, useSyncPet } from "api/pet";
import { getPetMood } from "lib/pet";
import { toDayKey } from "lib/streak";
import useStore from "store/general";
import { PetReward } from "types/pet";

const SYNC_DELAY = 700;

const transactionsFingerprint = (transactions: { id: string; date: string | Date; value: number }[]) => {
    let hash = 0;
    for (const tx of transactions) {
        const text = `${tx.id}|${new Date(tx.date).getTime()}|${tx.value}`;
        for (let index = 0; index < text.length; index += 1) {
            hash = (hash * 31 + text.charCodeAt(index)) | 0;
        }
    }
    return hash;
};

export const usePet = (onGranted?: (rewards: PetReward[]) => void, onRevoked?: (rewards: PetReward[]) => void) => {
    const streak = useStore((state) => state.streak);
    const transactions = useStore((state) => state.transactions);
    const savingsOperations = useStore((state) => state.savingsOperations);
    const essentialsArray = useStore((state) => state.essentialsArray);

    const enabled = Boolean(streak);
    const query = usePetQuery(enabled);
    const { mutateAsync: syncPet } = useSyncPet();

    const grantedRef = useRef(onGranted);
    const revokedRef = useRef(onRevoked);
    useEffect(() => {
        grantedRef.current = onGranted;
        revokedRef.current = onRevoked;
    }, [onGranted, onRevoked]);

    const fingerprint = useMemo(() => transactionsFingerprint(transactions), [transactions]);

    const checked = essentialsArray.filter((item) => item.checked).length;
    const signature = [
        streak?.lastVisit ?? "",
        streak?.current ?? 0,
        transactions.length,
        fingerprint,
        savingsOperations.length,
        `${checked}/${essentialsArray.length}`,
        toDayKey(),
    ].join("|");

    const lastSignature = useRef<string | null>(null);

    useEffect(() => {
        if (!enabled || lastSignature.current === signature) return;

        const timer = window.setTimeout(async () => {
            lastSignature.current = signature;
            try {
                const result = await syncPet({ day: toDayKey(), offset: new Date().getTimezoneOffset() });
                if (result.granted?.length) grantedRef.current?.(result.granted);
                if (result.revoked?.length) revokedRef.current?.(result.revoked);
            } catch {
                lastSignature.current = null;
            }
        }, SYNC_DELAY);

        return () => window.clearTimeout(timer);
    }, [enabled, signature, syncPet]);

    const mood = useMemo(() => getPetMood(transactions), [transactions]);

    return {
        pet: query.data?.pet ?? null,
        catalog: query.data?.catalog ?? [],
        freeze: query.data?.freeze ?? { price: 60, limit: 2 },
        achievements: query.data?.achievements ?? [],
        achievementRewards: query.data?.achievementRewards ?? [20, 50, 100],
        mood,
        loading: query.isLoading,
    };
};
