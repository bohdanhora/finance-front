"use client";

import { useState } from "react";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { twMerge } from "lib/tw";

import { CategoryBadge } from "components/categories/category-icon";
import { StatementItemDialog } from "components/monobank/statement-item-dialog";
import { Button } from "components/ui/button";
import { getCategoryLabel } from "constants/categories";
import { categoryByMcc, currencySymbolByCode, fromMinorUnits, operationConversion } from "lib/monobank";
import { formatCurrency } from "lib/utils";
import { MonobankStatementItem } from "types/monobank";

const PAGE_SIZE = 100;

export const StatementList = ({
    items,
    accountCurrency,
}: {
    items: MonobankStatementItem[];
    accountCurrency: number;
}) => {
    const t = useTranslations("monobank");
    const tCat = useTranslations("categories");
    const [visible, setVisible] = useState(PAGE_SIZE);
    const [selected, setSelected] = useState<MonobankStatementItem | null>(null);
    const [open, setOpen] = useState(false);

    const symbol = currencySymbolByCode(accountCurrency);
    const hidden = items.length - visible;

    return (
        <div className="flex flex-col gap-3">
            <ul className="border-rule border-t">
                {items.slice(0, visible).map((item) => {
                    const category = categoryByMcc(item.mcc);
                    const income = item.amount >= 0;
                    const cashback = fromMinorUnits(item.cashbackAmount || 0);
                    const conversion = operationConversion(item, accountCurrency);
                    const operationSymbol = conversion ? currencySymbolByCode(conversion.currencyCode) : "";

                    return (
                        <li key={item.id} className="border-rule border-b">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelected(item);
                                    setOpen(true);
                                }}
                                className="hover:bg-surface flex w-full cursor-pointer items-center gap-3 rounded-xl px-1 py-3 text-left transition-colors"
                            >
                                <CategoryBadge category={income ? "income" : category} />

                                <span className="block min-w-0 flex-1">
                                    <span className="block text-sm break-words">{item.description}</span>
                                    <span className="text-ink-faint block mt-0.5 text-xs">
                                        {getCategoryLabel(income ? "income" : category, tCat)} ·{" "}
                                        {dayjs.unix(item.time).format("DD/MM/YY HH:mm")}
                                        {item.hold ? ` · ${t("hold")}` : ""}
                                    </span>
                                    {item.comment && (
                                        <span className="text-ink-faint block mt-0.5 text-xs break-words">
                                            {item.comment}
                                        </span>
                                    )}
                                </span>

                                <span className="block shrink-0 text-right">
                                    <span
                                        className={twMerge(
                                            "block font-mono text-sm tabular-nums",
                                            income && "text-good",
                                        )}
                                    >
                                        {income ? "+" : "-"}
                                        {formatCurrency(fromMinorUnits(Math.abs(item.amount)))} {symbol}
                                    </span>
                                    {conversion && (
                                        <span className="text-ink-faint block font-mono text-3xs tabular-nums">
                                            {t("converted", {
                                                amount: `${formatCurrency(conversion.amount)} ${operationSymbol}`,
                                                rate:
                                                    conversion.unit === "account"
                                                        ? `1 ${symbol} = ${formatCurrency(conversion.rate)} ${operationSymbol}`
                                                        : `1 ${operationSymbol} = ${formatCurrency(conversion.rate)} ${symbol}`,
                                            })}
                                        </span>
                                    )}
                                    {cashback > 0 && (
                                        <span className="text-good block font-mono text-3xs tabular-nums">
                                            {t("cashbackEarned", { amount: `${formatCurrency(cashback)} ${symbol}` })}
                                        </span>
                                    )}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            <StatementItemDialog
                item={selected}
                accountCurrency={accountCurrency}
                open={open}
                onClose={() => setOpen(false)}
            />

            {hidden > 0 && (
                <Button
                    variant="outline"
                    className="self-center"
                    onClick={() => setVisible((count) => count + PAGE_SIZE)}
                >
                    {t("showMore", { count: Math.min(hidden, PAGE_SIZE) })}
                </Button>
            )}
        </div>
    );
};
