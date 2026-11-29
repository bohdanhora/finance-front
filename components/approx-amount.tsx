"use client";

import { useCallback } from "react";

import useBankStore from "store/bank";
import useStore from "store/general";
import { CURRENCY } from "constants/index";
import { getCurrencySymbol } from "lib/currency";
import { formatCurrency } from "lib/utils";
import { twMerge } from "lib/tw";

export const useApproxAmount = () => {
    const userCurrency = useStore((state) => state.userCurrency);
    const currency = useBankStore((state) => state.currency) as CURRENCY;
    const rate = useBankStore((state) =>
        currency === CURRENCY.EUR ? (state.eur?.rateBuy ?? 0) : (state.usd?.rateBuy ?? 0),
    );
    const active = userCurrency === CURRENCY.UAH && currency !== CURRENCY.UAH && rate > 0;
    const symbol = getCurrencySymbol(currency);

    return useCallback(
        (value: number) => {
            if (!active || !Number.isFinite(value)) return null;
            const converted = Math.abs(value) / rate;
            return `≈ ${value < 0 ? "-" : ""}${formatCurrency(converted)} ${symbol}`;
        },
        [active, rate, symbol],
    );
};

export const ApproxAmount = ({ value, className }: { value: number; className?: string }) => {
    const approx = useApproxAmount();
    const text = approx(value);
    if (!text) return null;
    return <span className={twMerge("text-ink-faint font-mono text-2xs tabular-nums", className)}>{text}</span>;
};
