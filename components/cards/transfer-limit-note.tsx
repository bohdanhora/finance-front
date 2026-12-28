"use client";

import { useTranslations } from "next-intl";

import { findCardById } from "lib/cards";
import { getCurrencySymbol } from "lib/currency";
import { roundMoney } from "lib/money";
import { twMerge } from "lib/tw";
import { isSameBank, transferLimitStatus } from "lib/transfer-limit";
import { formatCurrency } from "lib/utils";
import useStore from "store/general";

export const TransferLimitNote = ({
    cardId,
    toCardId,
    amount,
    date,
    excludeId,
}: {
    cardId: string;
    toCardId?: string;
    amount: number;
    date?: Date;
    excludeId?: string;
}) => {
    const t = useTranslations("cards");
    const cards = useStore((state) => state.cards);
    const transactions = useStore((state) => state.transactions);
    const symbol = getCurrencySymbol(useStore((state) => state.userCurrency));

    const card = findCardById(cards, cardId) ?? cards[0];
    if (!card || isSameBank(card, findCardById(cards, toCardId) ?? undefined)) return null;

    const status = transferLimitStatus(
        card,
        excludeId ? transactions.filter((item) => item.id !== excludeId) : transactions,
        cards,
        date,
    );
    if (!status) return null;

    const over = roundMoney(status.used + amount - status.limit);

    return (
        <p aria-live="polite" className={twMerge("text-xs", over > 0 ? "text-signal" : "text-ink-muted")}>
            {over > 0
                ? t("transferLimitOver", { amount: `${formatCurrency(over)} ${symbol}` })
                : t("transferLimitNote", {
                      left: `${formatCurrency(status.left)} ${symbol}`,
                      limit: `${formatCurrency(status.limit)} ${symbol}`,
                  })}
        </p>
    );
};
