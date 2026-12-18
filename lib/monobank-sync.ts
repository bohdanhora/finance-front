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
};

export type MissedOperation = {
    item: SyncStatementItem;
    match: ExistingMatch | null;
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

export const MISSED_DAYS = 7;

export const missedOperations = (
    items: SyncStatementItem[],
    transactions: SyncTransaction[],
    cardId: string,
    firstCardId: string | undefined,
    now = new Date(),
): MissedOperation[] => {
    const since = now.getTime() / 1000 - MISSED_DAYS * 24 * 60 * 60;
    const known = new Set(
        transactions.flatMap((item) => [item.id, item.bankId ? `mono-${item.bankId}` : ""]).filter(Boolean),
    );
    const fresh = items
        .filter((item) => item.amount !== 0 && item.time >= since && !known.has(`mono-${item.id}`))
        .sort((a, b) => b.time - a.time);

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

    return fresh.map((item, index) => ({ item, match: matches[index] })).filter((row) => row.match?.kind !== "same");
};
