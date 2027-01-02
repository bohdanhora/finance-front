"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import dayjs from "dayjs";
import { Link2, Loader2, Plus, X } from "lucide-react";
import { toast } from "react-toastify";

import {
    bankItemPayload,
    sendBankDetails,
    useDismissBankOperations,
    useImportMonobankOperations,
    useMatchBankOperation,
    useMonobankLinks,
} from "api/monobank-sync";
import { useCardName } from "components/cards/card-face";
import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import { UndoToast } from "components/undo-toast";
import { getCategoryLabel } from "constants/categories";
import { currencySymbolByCode } from "lib/monobank";
import { itemsWithoutDetails, MISSED_DAYS, missedOperations, MissedOperation } from "lib/monobank-sync";
import { twMerge } from "lib/tw";
import { formatCurrency } from "lib/utils";
import useStore from "store/general";
import { MonobankAccount, MonobankStatementItem } from "types/monobank";

export const MissedOperations = ({ account, items }: { account: MonobankAccount; items: MonobankStatementItem[] }) => {
    const t = useTranslations("monobankSync");
    const tCategory = useTranslations("categories");
    const cards = useStore((state) => state.cards);
    const transactions = useStore((state) => state.transactions);
    const essentials = useStore((state) => state.essentialsArray);
    const cardName = useCardName();
    const { data } = useMonobankLinks(true);
    const importOperations = useImportMonobankOperations();
    const dismissOperations = useDismissBankOperations();
    const matchOperation = useMatchBankOperation();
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

    const busy = importOperations.isPending || dismissOperations.isPending || matchOperation.isPending;

    const hide = async (ids: string[]) => {
        await dismissOperations.mutateAsync({ ids });
        toast(
            ({ closeToast }) => (
                <UndoToast
                    message={t("missedHidden", { count: ids.length })}
                    action={t("missedRestore")}
                    onUndo={() => dismissOperations.mutate({ ids, restore: true })}
                    closeToast={closeToast}
                />
            ),
            { autoClose: 8000 },
        );
    };

    const join = async ({ item, match, group }: MissedOperation) => {
        const ids = group?.map((stored) => stored.id) ?? (match ? [match.id] : []);
        const onThisCard = ids.every((id) => {
            const stored = transactions.find((entry) => entry.id === id);
            if (!stored) return false;
            if (stored.transactionType === "transfer") {
                return (item.amount < 0 ? stored.cardId : stored.toCardId) === card.id;
            }
            return (stored.cardId ?? cards[0]?.id) === card.id;
        });
        const statement = items.find((entry) => entry.id === item.id);
        if (!onThisCard || !statement) {
            await hide([item.id]);
            return;
        }
        await matchOperation.mutateAsync({
            accountId: account.id,
            item: bankItemPayload(statement),
            transactionIds: ids,
        });
        toast.success(t("missedJoined"));
    };

    return (
        <div className="border-warn/40 bg-warn/5 mb-6 grid gap-3 rounded-2xl border border-dashed p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-medium">
                        {t("missedTitle", { count: rows.length, card: cardName(card) })}
                    </p>
                    <p className="text-ink-muted mt-1 text-xs leading-relaxed">
                        {t("missedBody", { days: MISSED_DAYS })}
                    </p>
                </div>
                <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0"
                    disabled={busy}
                    onClick={() => void hide(rows.map(({ item }) => item.id)).catch(() => undefined)}
                >
                    <X />
                    <span className="max-sm:sr-only">{t("missedHideAll")}</span>
                </Button>
            </div>
            <ul className="grid gap-1">
                {rows.map((row) => {
                    const { item, match, bills } = row;
                    const checked = !isChosen(item.id, match?.kind === "maybe");
                    return (
                        <li
                            key={item.id}
                            className="hover:bg-wash flex flex-wrap items-center gap-x-2 rounded-xl px-2 py-1 transition-colors"
                        >
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-1">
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
                                                name: match.description || getCategoryLabel(match.categorie, tCategory),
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
                                    {item.amount > 0 ? "+" : "-"}
                                    {formatCurrency(Math.abs(item.amount) / 100)}{" "}
                                    {currencySymbolByCode(account.currencyCode)}
                                </span>
                            </label>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-9 shrink-0"
                                disabled={busy}
                                aria-label={t("missedHide")}
                                title={t("missedHide")}
                                onClick={() => void hide([item.id]).catch(() => undefined)}
                            >
                                <X className="size-4" />
                            </Button>
                            {match && (
                                <span className="basis-full pb-1 pl-7">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() => void join(row).catch(() => undefined)}
                                    >
                                        <Link2 />
                                        {t("missedSame")}
                                    </Button>
                                </span>
                            )}
                        </li>
                    );
                })}
            </ul>
            {chosen.length > 0 && (
                <Button
                    size="sm"
                    variant="accent"
                    className="justify-self-start"
                    disabled={busy}
                    onClick={() => void add()}
                >
                    {importOperations.isPending ? <Loader2 className="animate-spin" /> : <Plus />}
                    {t("missedAdd", { count: chosen.length })}
                </Button>
            )}
        </div>
    );
};
