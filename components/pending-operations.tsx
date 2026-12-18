"use client";

import { useTranslations } from "next-intl";
import { Clock } from "lucide-react";

import { CategoryBadge } from "components/categories/category-icon";
import { getCategoryLabel } from "constants/categories";
import { TransactionEnum } from "constants/index";
import { useMounted } from "hooks/use-online";
import { getCurrencySymbol } from "lib/currency";
import { createTimeString, formatCurrency } from "lib/utils";
import { twMerge } from "lib/tw";
import useStore from "store/general";
import { useOwnQueue } from "store/offline";

export const PendingOperations = ({ className }: { className?: string }) => {
    const t = useTranslations("offline");
    const tCategory = useTranslations("categories");
    const mounted = useMounted();
    const queue = useOwnQueue();
    const symbol = getCurrencySymbol(useStore((state) => state.userCurrency));

    if (!mounted || !queue.length) return null;

    return (
        <ul className={twMerge("border-warn/40 mt-4 grid gap-1 rounded-xl border border-dashed p-2", className)}>
            {queue.map(({ id, payload, error }) => {
                const income = payload.transactionType === TransactionEnum.INCOME;
                return (
                    <li key={id} className="flex items-center gap-3 px-2 py-1.5 opacity-75">
                        <CategoryBadge category={payload.categorie} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                                {payload.description || getCategoryLabel(payload.categorie, tCategory)}
                            </span>
                            <span className="text-warn mt-0.5 flex items-center gap-1 text-xs">
                                <Clock className="size-3 shrink-0" />
                                <span className="truncate">
                                    {[error || t("pendingMark"), createTimeString(String(payload.date))]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </span>
                            </span>
                        </span>
                        <span className={income ? "figure text-good text-sm" : "figure text-sm"}>
                            {income ? "+" : "-"}
                            {formatCurrency(payload.value)} <span className="text-ink-faint">{symbol}</span>
                        </span>
                    </li>
                );
            })}
        </ul>
    );
};
