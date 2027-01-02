import { matchExisting, ExistingMatch, ExistingOperation } from "./screenshot-import";

export type SyncAccount = {
    id: string;
    type: string;
    currencyCode: number;
    balance: number;
    creditLimit: number;
    maskedPan: string[];
};

export type SyncCard = { id: string; name: string; skin: string; balance: number };

export type SyncStatementItem = {
    id: string;
    time: number;
    description: string;
    amount: number;
    balance: number;
    mcc: number;
    comment?: string;
};

export type SyncTransaction = ExistingOperation & {
    cardId?: string;
    toCardId?: string;
    source?: string;
    bankId?: string;
    bankPairId?: string;
};

export type MissedOperation = {
    item: SyncStatementItem;
    match: ExistingMatch | null;
    group: SyncTransaction[] | null;
    bills: string[];
};

export type SyncBill = { id: string; title: string; amount: number; checked: boolean };

const CENT = 0.005;
const GROUP_WINDOW_MS = 36 * 60 * 60 * 1000;

const combinationSumming = <T>(items: T[], valueOf: (item: T) => number, target: number, maxSize = 3): T[] | null => {
    const pool = items.slice(0, 12);
    const search = (start: number, picked: T[], sum: number): T[] | null => {
        if (picked.length >= 2 && Math.abs(sum - target) < CENT) return picked;
        if (picked.length === maxSize) return null;
        for (let index = start; index < pool.length; index += 1) {
            const next = sum + valueOf(pool[index]);
            if (next - target > CENT) continue;
            const found = search(index + 1, [...picked, pool[index]], next);
            if (found) return found;
        }
        return null;
    };
    return search(0, [], 0);
};

export const billsCovering = (bills: SyncBill[], value: number) => {
    const unpaid = bills.filter((bill) => !bill.checked && bill.amount > 0);
    const single = unpaid.find((bill) => Math.abs(bill.amount - value) < CENT);
    return single ? [single] : (combinationSumming(unpaid, (bill) => bill.amount, value) ?? []);
};

const TYPE_WORDS: Record<string, string[]> = {
    white: ["white", "біл", "бел", "вайт"],
    black: ["black", "чорн", "черн", "блек"],
    iron: ["iron", "залізн", "железн", "айрон"],
    platinum: ["platinum", "платин"],
    yellow: ["yellow", "жовт", "желт", "дитяч", "детск"],
    fop: ["fop", "фоп"],
    eaid: ["eaid", "єпідтрим", "епідтрим"],
    madeInUkraine: ["made in ukraine", "національн"],
};

const localDay = (seconds: number) => {
    const date = new Date(seconds * 1000);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const MONO_WORDS = ["mono", "моно"];

const textOf = (card: SyncCard) => `${card.name} ${card.skin}`.toLowerCase();

const hasAny = (text: string, words: string[]) => words.some((word) => text.includes(word));

const tailOf = (account: SyncAccount) => account.maskedPan?.[0]?.slice(-4) ?? "";

const available = (account: SyncAccount) => (account.balance - account.creditLimit) / 100;

export const guessLinks = (
    accounts: SyncAccount[],
    cards: SyncCard[],
    mainCode: number,
    current: Record<string, string> = {},
): Record<string, string> => {
    const result: Record<string, string> = { ...current };
    const taken = new Set(Object.values(result));
    const open = () => accounts.filter((account) => account.currencyCode === mainCode && !result[account.id]);
    const free = () => cards.filter((card) => !taken.has(card.id));
    const assign = (account: SyncAccount, card: SyncCard | undefined) => {
        if (!card) return;
        result[account.id] = card.id;
        taken.add(card.id);
    };
    const only = <T>(list: T[]) => (list.length === 1 ? list[0] : undefined);

    for (const account of open()) {
        const tail = tailOf(account);
        if (tail) assign(account, only(free().filter((card) => card.name.includes(tail))));
    }

    for (const account of open()) {
        const words = TYPE_WORDS[account.type];
        if (!words) continue;
        assign(account, only(free().filter((card) => hasAny(textOf(card), words))));
    }

    for (const account of open()) {
        const balance = available(account);
        assign(
            account,
            only(free().filter((card) => hasAny(textOf(card), MONO_WORDS) && Math.abs(card.balance - balance) < 0.005)),
        );
    }

    return result;
};

export const linksByToken = <T extends { accountId: string; tokenId?: string }>(
    links: T[],
    tokenId: string,
    mainId: string,
) => ({
    own: links.filter((link) => (link.tokenId ?? mainId) === tokenId),
    other: links.filter((link) => (link.tokenId ?? mainId) !== tokenId),
});

export const MERGED_WITH_BANK = "Transaction already came from the bank";

export const cardsKeptByBank = <T extends { id: string; balance: number }>(
    transaction: Pick<SyncTransaction, "cardId" | "toCardId" | "source" | "bankId"> | undefined,
    before: T[],
    after: T[],
): T[] => {
    if (!transaction?.source && !transaction?.bankId) return [];
    const touched = [transaction.cardId, transaction.toCardId];
    return after.filter(
        (card) =>
            touched.includes(card.id) && before.some((item) => item.id === card.id && item.balance === card.balance),
    );
};

export const itemsWithoutDetails = <T extends { id: string }>(
    items: T[],
    transactions: (Pick<SyncTransaction, "id" | "transactionType" | "bankId"> & { bankDetails?: unknown })[],
): T[] => {
    const waiting = new Set(
        transactions
            .filter((item) => item.transactionType !== "transfer" && !item.bankDetails)
            .flatMap((item) => [item.bankId, item.id.startsWith("mono-") ? item.id.slice(5) : undefined])
            .filter(Boolean),
    );
    return items.filter((item) => waiting.has(item.id));
};

export const savedBankOperation = <T extends Pick<SyncTransaction, "id" | "bankId" | "bankPairId">>(
    statementId: string,
    transactions: T[],
): T | undefined =>
    transactions.find(
        (item) => item.id === `mono-${statementId}` || item.bankId === statementId || item.bankPairId === statementId,
    );

export const MISSED_DAYS = 7;

export const missedOperations = (
    items: SyncStatementItem[],
    transactions: SyncTransaction[],
    cardId: string,
    firstCardId: string | undefined,
    now = new Date(),
    bills: SyncBill[] = [],
): MissedOperation[] => {
    const since = now.getTime() / 1000 - MISSED_DAYS * 24 * 60 * 60;
    const known = new Set(
        transactions.flatMap((item) => [
            item.id,
            ...[item.bankId, item.bankPairId].filter(Boolean).map((id) => `mono-${id}`),
        ]),
    );
    const fresh = items
        .filter((item) => item.amount !== 0 && item.time >= since && !known.has(`mono-${item.id}`))
        .sort((a, b) => a.time - b.time);

    const onCard = transactions.filter((item) => {
        if (item.source || item.bankId) return false;
        if (item.transactionType === "transfer") return item.cardId === cardId || item.toCardId === cardId;
        return (item.cardId ?? firstCardId) === cardId;
    });
    const existing = onCard.map((item) =>
        item.transactionType === "transfer"
            ? { ...item, transactionType: item.toCardId === cardId ? "income" : "expense" }
            : item,
    );

    const matches = matchExisting(
        fresh.map((item) => ({
            type: item.amount > 0 ? ("income" as const) : ("expense" as const),
            amount: Math.abs(item.amount) / 100,
            date: localDay(item.time),
            merchant: item.description,
        })),
        existing,
    );

    const used = new Set(matches.filter(Boolean).map((match) => match!.id));
    const groupFor = (item: SyncStatementItem, pool: SyncTransaction[]) => {
        const kind = item.amount > 0 ? "income" : "expense";
        const time = item.time * 1000;
        const candidates = pool.filter(
            (stored) =>
                !used.has(stored.id) &&
                !stored.source &&
                !stored.bankId &&
                stored.transactionType === kind &&
                stored.value > 0 &&
                Math.abs(new Date(stored.date).getTime() - time) <= GROUP_WINDOW_MS,
        );
        const found = combinationSumming(candidates, (stored) => stored.value, Math.abs(item.amount) / 100);
        found?.forEach((stored) => used.add(stored.id));
        return found;
    };

    return fresh
        .map((item, index): MissedOperation => {
            const match = matches[index];
            if (match) return { item, match, group: null, bills: [] };
            const sameCard = groupFor(item, existing);
            if (sameCard) return { item, match: null, group: sameCard, bills: [] };
            const anyCard = groupFor(item, transactions);
            if (anyCard) {
                const first = anyCard[0];
                return {
                    item,
                    match: {
                        kind: "maybe",
                        id: first.id,
                        description: anyCard.map((stored) => stored.description ?? "").join(" + "),
                        categorie: first.categorie ?? "",
                        date: first.date,
                        value: anyCard.reduce((sum, stored) => sum + stored.value, 0),
                    },
                    group: anyCard,
                    bills: [],
                };
            }
            const covered = item.amount < 0 ? billsCovering(bills, Math.abs(item.amount) / 100) : [];
            return { item, match: null, group: null, bills: covered.map((bill) => bill.title) };
        })
        .filter((row) => row.match?.kind !== "same" && !(row.group && !row.match))
        .sort((a, b) => b.item.time - a.item.time);
};
