"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Loader2, ShieldAlert, Tag } from "lucide-react";
import { Routes } from "constants/routes";
import { twMerge } from "lib/tw";

import { useSavingsGoalPrice } from "api/main";
import { convertSavingsCurrency } from "lib/savings";
import { getCurrencySymbol } from "lib/currency";
import { formatCurrency } from "lib/utils";
import { SavingsGoal } from "types/transactions";
import { MEANINGFUL_PRICE_DIFFERENCE, formatSitePrice, parseSiteCurrency } from "./site-price";

type Props = {
    goal: SavingsGoal;
    url: string;
    rates: { usdToUah: number; eurToUah: number };
    className?: string;
};

export const SavingsPriceNote = ({ goal, url, rates, className }: Props) => {
    const t = useTranslations("savings");
    const { data, isFetching, isError } = useSavingsGoalPrice(url);

    if (isFetching && !data) {
        return (
            <p className={twMerge("text-ink-faint mt-1.5 flex items-center gap-1.5 text-xs", className)}>
                <Loader2 className="size-3 animate-spin" />
                {t("priceChecking")}
            </p>
        );
    }

    if (data && data.price === null && (data.blocked || (!data.title && !data.image))) {
        return (
            <p className={twMerge("text-ink-muted mt-1.5 flex items-start gap-1.5 text-xs", className)}>
                <ShieldAlert className="text-signal mt-0.5 size-3.5 shrink-0" />
                <span>
                    {t("linkBlocked")}{" "}
                    <Link
                        href={`${Routes.SETTINGS}#shop-button`}
                        className="text-accent underline-offset-2 hover:underline"
                    >
                        {t("linkBlockedAction")}
                    </Link>
                </span>
            </p>
        );
    }

    if (isError || !data || data.price === null) {
        return <p className={twMerge("text-ink-faint mt-1.5 text-xs", className)}>{t("priceUnavailable")}</p>;
    }

    const siteCurrency = parseSiteCurrency(data.currency);
    const sitePrice = formatSitePrice(data.price, data.currency);
    const comparable = siteCurrency ? convertSavingsCurrency(data.price, siteCurrency, goal.currency, rates) : null;
    const difference = comparable === null ? null : comparable - goal.targetAmount;
    const isCheaper = difference !== null && difference < -MEANINGFUL_PRICE_DIFFERENCE;
    const isPricier = difference !== null && difference > MEANINGFUL_PRICE_DIFFERENCE;
    const gap =
        difference === null ? "" : `${formatCurrency(Math.abs(difference))} ${getCurrencySymbol(goal.currency)}`;

    return (
        <p
            className={twMerge(
                "mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs",
                isCheaper ? "text-good " : isPricier ? "text-signal " : "text-ink-faint",
                className,
            )}
        >
            <span className="flex items-center gap-1.5 tabular-nums">
                {isCheaper ? (
                    <ArrowDownRight className="size-3.5" />
                ) : isPricier ? (
                    <ArrowUpRight className="size-3.5" />
                ) : (
                    <Tag className="size-3.5" />
                )}
                {t("priceOnSite", { amount: sitePrice })}
            </span>
            {difference !== null && (
                <span>
                    {isCheaper
                        ? t("priceCheaper", { amount: gap })
                        : isPricier
                          ? t("pricePricier", { amount: gap })
                          : t("priceMatches")}
                </span>
            )}
        </p>
    );
};
