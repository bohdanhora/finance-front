import { TransactionEnum } from "../constants/index";
import { Card, CardSkin, TransactionType } from "../types/transactions";
import { roundMoney } from "./money";
import { toMonthKey } from "./statistics";

export type TransferLimitCard = Pick<Card, "id"> & Partial<Pick<Card, "skin" | "transferLimit">>;

export type TransferLimitStatus = {
    limit: number;
    used: number;
    left: number;
};

export const transferLimitOf = (card: Pick<Card, "transferLimit">) => roundMoney(Math.max(0, card.transferLimit ?? 0));

export const isSameBank = (from?: Pick<TransferLimitCard, "skin">, to?: Pick<TransferLimitCard, "skin">) =>
    Boolean(from?.skin && from.skin !== CardSkin.DEFAULT && from.skin === to?.skin);

export const expenseCountsTowardsLimit = (category: string, choice?: boolean | null) =>
    choice ?? category === "transfers";

const countsTowardsLimit = (transaction: TransactionType, card: TransferLimitCard, cards: TransferLimitCard[]) => {
    if ((transaction.cardId ?? cards[0]?.id) !== card.id) return false;
    if (transaction.transactionType === TransactionEnum.EXPENSE)
        return expenseCountsTowardsLimit(transaction.categorie, transaction.countsTransferLimit);
    if (transaction.transactionType !== TransactionEnum.TRANSFER) return false;
    return !isSameBank(
        card,
        cards.find((item) => item.id === transaction.toCardId),
    );
};

export const transferLimitStatus = (
    card: TransferLimitCard,
    transactions: TransactionType[],
    cards: TransferLimitCard[],
    date: Date = new Date(),
): TransferLimitStatus | null => {
    const limit = transferLimitOf(card);
    if (limit === 0) return null;

    const month = toMonthKey(date);
    const used = roundMoney(
        transactions.reduce(
            (total, transaction) =>
                countsTowardsLimit(transaction, card, cards) && toMonthKey(transaction.date) === month
                    ? total + transaction.value
                    : total,
            0,
        ),
    );

    return { limit, used, left: roundMoney(Math.max(0, limit - used)) };
};
