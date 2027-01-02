"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { Loader2, Plus } from "lucide-react";
import { toast } from "react-toastify";

import { bankItemPayload, sendBankDetails, useImportMonobankOperations, useMonobankLinks } from "api/monobank-sync";
import { useCardName } from "components/cards/card-face";
import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import { currencySymbolByCode } from "lib/monobank";
import { itemsWithoutDetails, MISSED_DAYS, missedOperations } from "lib/monobank-sync";
import { twMerge } from "lib/tw";
import { formatCurrency } from "lib/utils";
import useStore from "store/general";
import { MonobankAccount, MonobankStatementItem } from "types/monobank";

export const MissedOperations = ({ account, items }: { account: MonobankAccount; items: MonobankStatementItem[] }) => {
    const t = useTranslations("monobankSync");
    const cards = useStore((state) => state.cards);
    const transactions = useStore((state) => state.transactions);
    const essentials = useStore((state) => state.essentialsArray);
    const cardName = useCardName();
    const { data } = useMonobankLinks(true);
    const importOperations = useImportMonobankOperations();
    const [skipped, setSkipped] = useState<Record<string, boolean>>({});

    const sent = useRef(new Set<string>());
    useEffect(() => {
        const waiting = itemsWithoutDetails(items, transactions)
            .filter((item) => !sent.current.has(item.id))
            .slice(0, 500);
        if (!waiting.length) return;
        waiting.forEach((item) => sent.current.add(item.id));
        sendBankDetails(waiting.map(bankItemPayload)).then(
            ({ updated, updatedTransactions }) => {
                if (updated) useStore.getState().setTransactions(updatedTransactions);
            },
            () => undefined,
        );
    }, [items, transactions]);

    const link = data?.links.find((item) => item.accountId === account.id);
    const card = link ? cards.find((item) => item.id === link.cardId) : undefined;
    if (!link || !card) return null;

    const monthStart = dayjs().startOf("month").unix();
    const dismissed = new Set(data?.dismissed ?? []);
    const offered = items.filter((item) => !dismissed.has(item.id));
    const rows = missedOperations(offered, transactions, card.id, cards[0]?.id, new Date(), essentials).map((row) =>
        row.item.time >= monthStart ? row : { ...row, bills: [] },
    );
    if (!rows.length) return null;

    const isChosen = (id: string, maybe: boolean) => skipped[id] ?? maybe;
    const chosen = rows.filter((row) => !isChosen(row.item.id, row.match?.kind === "maybe"));
    const newest = [...items].sort((a, b) => b.time - a.time)[0];

    const add = async () => {
        const result = await importOperations.mutateAsync({
            accountId: account.id,
            balance: newest?.balance ?? account.balance,
            items: items.filter((item) => chosen.some((row) => row.item.id === item.id)).map(bankItemPayload),
        });
        setSkipped({});
        toast.success(t("missedAdded", { count: result.added + result.linked }));
    };

    return (
        <div className="border-warn/40 bg-warn/5 mb-6 grid gap-3 rounded-2xl border border-dashed p-4">
            <div>
                <p className="text-sm font-medium">{t("missedTitle", { count: rows.length, card: cardName(card) })}</p>
                <p className="text-ink-muted mt-1 text-xs leading-relaxed">{t("missedBody", { days: MISSED_DAYS })}</p>
            </div>
            <ul className="grid gap-1">
                {rows.map(({ item, match, bills }) => {
                    const checked = !isChosen(item.id, match?.kind === "maybe");
                    return (
                        <li key={item.id}>
                            <label className="hover:bg-wash flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2">
                                <Checkbox
                                    checked={checked}
                                    onCheckedChange={(value) =>
                                        setSkipped((current) => ({ ...current, [item.id]: value !== true }))
                                    }
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm">{item.description}</span>
                                    <span className={twMerge("text-ink-faint block text-xs", match && "text-warn")}>
                                        {dayjs.unix(item.time).format("DD.MM HH:mm")}
                                        {match &&
                                            ` · ${t("missedMaybe", {
                                                name: match.description || "",
                                                date: dayjs(match.date).format("DD.MM"),
                                            })}`}
                                    </span>
                                    {bills.length > 0 && (
                                        <span className="text-good block text-xs">
                                            {t("missedBills", { bills: bills.join(", ") })}
                                        </span>
                                    )}
                                </span>
                                <span
                                    className={twMerge(
                                        "figure text-sm whitespace-nowrap",
                                        item.amount > 0 && "text-good",
                                    )}
                                >
                                    {item.amount > 0 ? "+" : "−"}
                                    {formatCurrency(Math.abs(item.amount) / 100)}{" "}
                                    {currencySymbolByCode(account.currencyCode)}
                                </span>
                            </label>
                        </li>
                    );
                })}
            </ul>
            <Button
                size="sm"
                variant="accent"
                className="justify-self-start"
                disabled={!chosen.length || importOperations.isPending}
                onClick={() => void add()}
            >
                {importOperations.isPending ? <Loader2 className="animate-spin" /> : <Plus />}
                {t("missedAdd", { count: chosen.length })}
            </Button>
        </div>
    );
};
