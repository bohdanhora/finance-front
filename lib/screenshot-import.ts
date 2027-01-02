import { EXPENSE_CATEGORY_KEYS } from "../constants/categories";
import { EssentialType } from "../types/transactions";

export type ScannedOperation = {
    screenshot: number;
    bank: string;
    card: string;
    date: string;
    time: string;
    amount: number;
    currency: string;
    type: "expense" | "income";
    merchant: string;
    category: string;
    note: string;
};

export type ImportRow = ScannedOperation & {
    key: string;
    include: boolean;
    cardId: string;
    description: string;
    essentialId: string;
    duplicate: boolean;
    match: ExistingMatch | null;
    remembered: boolean;
    suggested: { description: string; category: string };
    future: boolean;
    foreign: boolean;
};

export type ExistingOperation = {
    id: string;
    transactionType: string;
    value: number;
    date: string;
    description?: string;
    categorie?: string;
};

export type ExistingMatch = {
    kind: "same" | "maybe";
    id: string;
    description: string;
    categorie: string;
    date: string;
    value: number;
};

export const IMPORT_CATEGORIES = EXPENSE_CATEGORY_KEYS.filter((key) => key !== "savings" && key !== "transfers");

const IMPORT_CATEGORY_SET = new Set<string>(IMPORT_CATEGORIES);

export const MAX_SCREENSHOTS = 8;

export const SCAN_SCHEMA = {
    type: "object",
    properties: {
        operations: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    screenshot: { type: "integer" },
                    bank: { type: "string" },
                    card: { type: "string" },
                    date: { type: "string" },
                    time: { type: "string" },
                    amount: { type: "number" },
                    currency: { type: "string" },
                    type: { type: "string", enum: ["expense", "income"] },
                    merchant: { type: "string" },
                    category: { type: "string", enum: [...IMPORT_CATEGORIES, "income"] },
                    note: { type: "string" },
                },
                required: [
                    "screenshot",
                    "bank",
                    "card",
                    "date",
                    "time",
                    "amount",
                    "currency",
                    "type",
                    "merchant",
                    "category",
                    "note",
                ],
                additionalProperties: false,
            },
        },
    },
    required: ["operations"],
    additionalProperties: false,
} as const;

export const scanInstructions = (today: string, count: number) =>
    [
        `You read screenshots of banking apps and list every money operation visible on them. There are ${count} screenshots, numbered from 1 in the order given. They can come from different banks and cards.`,
        `Today is ${today}. Resolve relative dates such as "today", "yesterday", "сьогодні", "вчора", "сегодня", "вчера" and dates without a year against today; an operation is never later than today. Operations take the date of the nearest date heading above them. Write date as YYYY-MM-DD and time as HH:mm, or an empty string when no time is shown. Look for the time of each operation carefully: it can stand under the name, next to the date, or under the amount, in small grey text; convert AM and PM to 24 hours. Never use the clock in the phone's status bar and never invent a time.`,
        'Direction: money out is an expense, money in is income. Amounts shown in green, with a plus sign, or without a minus in a list where spending has a minus are income: top-ups, transfers from people, salary, refunds, cashback withdrawn to the card. For income, amount is the sum that came in, not a figure quoted in its title (for "Виведення кешбеку 785.02₴" shown as +604.47 the amount is 604.47).',
        "Skip lines that are not a completed operation: cancelled, declined or reversed ones (marked Cancelled, Скасовано, Відхилено, Отменено, often in red), service messages without an amount such as a raised credit limit, balances, cashback totals and ads. Keep operations marked Amount changed or Сума змінена with the amount shown.",
        "Some apps show the bank's category on the first line and the merchant below it (for example Taxi over BOLT.EU/O/2612121443 Tallinn EE). Then merchant is the shop from the second line, made readable: drop city names, country codes such as UAUA or EE, order numbers and payment processor prefixes (Bolt, EasyPay transport, Pyana Vyishnya, EVA). When an app shows only the shop name, use it as written, still without payment processor prefixes such as LIQPAY*, WFP* or legal forms such as TOV, ТОВ, FOP (LIQPAY*TOV Ashan Ukray becomes Ashan Ukray). A legal entity name often differs from the shop brand people know, so do not rename it to a brand you guess; keep the name that is written.",
        "Buttons, badges and offers next to an operation are not part of it: ignore Перевести в розстрочку, Оплатити частинами, bonus and cashback badges and similar labels; they are never a note.",
        "A masked card number such as 440000******0286 instead of a shop is a transfer to that card: it is an expense (or income when it comes in), merchant is the card ending such as *0286, category other, and note says it is a transfer to or from that card in the screenshot language.",
        `category is one of: ${[...IMPORT_CATEGORIES, "income"].join(", ")}. Use income for every incoming operation. Use the bank's own category when shown and the shop otherwise: taxi and public transport are transport, cafés, bars and restaurants are restaurant, supermarkets are groceries, marketplaces such as Rozetka are other unless the item is clear, Epicentr is home, pharmacies are pharmacy, EVA and cosmetics shops are cosmetics, clothing shops are clothing, Nova Poshta shipping is other. Use other when unsure.`,
        "For each operation also give screenshot (its number), bank (the app if you can tell from its look, header or card image, such as monobank, PrivatBank, PUMB, Rozetka, Revolut, otherwise an empty string; the Rozetka card screen in the Rozetka app shows Операції по картці with Перевести в розстрочку buttons and a yellow Б badge on the shop icons, so its bank is Rozetka even when the operations are not Rozetka purchases, monobank shows a black card image over the list, PUMB shows Transactions history with red accents), card (a card label visible on that screen, such as last four digits or the card name, otherwise an empty string), amount as a positive number, currency as an ISO code such as UAH, USD or EUR, and note (a payment comment shown with the operation, otherwise an empty string).",
        "Two identical operations on one screenshot are two operations; list both. When screenshots overlap and show the same operation again, keep it once, on the first screenshot it appears.",
        'Answer only with JSON of the shape {"operations": [...]}.',
    ].join("\n\n");

export const extractJson = (text: string): unknown => {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
        return JSON.parse(text.slice(start, end + 1));
    } catch {
        return null;
    }
};

const text = (value: unknown, limit = 120) => (typeof value === "string" ? value.trim().slice(0, limit) : "");

const PROCESSOR_PREFIX = /^(?:liqpay|wfp|wayforpay|portmone|ipay|fondy|platon|paypal|google|apple|sumup)\s*\*\s*/i;
const LEGAL_FORM = /^(?:tov|тов|fop|фоп|pp|пп|llc|ooo|ооо)\s+/i;
const COUNTRY_TAIL = /\s+(?:uaua|ua)$/i;

export const cleanMerchant = (value: string) => {
    let result = value.trim();
    for (let step = 0; step < 3; step += 1) {
        const next = result.replace(PROCESSOR_PREFIX, "").replace(LEGAL_FORM, "").replace(COUNTRY_TAIL, "").trim();
        if (next === result) break;
        result = next;
    }
    return result || value.trim();
};

export const normalizeTime = (value: string) => {
    const match = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*([ap])?\.?(?:m\.?)?$/i.exec(value.trim());
    if (!match) return "";
    const half = match[3]?.toLowerCase();
    const hours = half ? (Number(match[1]) % 12) + (half === "p" ? 12 : 0) : Number(match[1]);
    const minutes = Number(match[2]);
    return hours > 23 || minutes > 59 ? "" : `${String(hours).padStart(2, "0")}:${match[2]}`;
};

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export const parseScan = (raw: unknown, screenshots: number): ScannedOperation[] => {
    const list = (raw as { operations?: unknown })?.operations;
    if (!Array.isArray(list)) return [];

    return list.flatMap((item): ScannedOperation[] => {
        const entry = item as Record<string, unknown>;
        const amount = Math.round(Math.abs(Number(entry.amount)) * 100) / 100;
        const date = text(entry.date, 10);
        if (!Number.isFinite(amount) || amount <= 0 || !isDay(date)) return [];

        const type = entry.type === "income" ? "income" : "expense";
        const category = text(entry.category, 40);
        const screenshot = Math.trunc(Number(entry.screenshot));

        return [
            {
                screenshot: screenshot >= 1 && screenshot <= screenshots ? screenshot : 1,
                bank: text(entry.bank, 40),
                card: text(entry.card, 40),
                date,
                time: normalizeTime(text(entry.time, 12)),
                amount,
                currency: text(entry.currency, 3).toUpperCase(),
                type,
                merchant: cleanMerchant(text(entry.merchant)),
                category: type === "income" ? "income" : IMPORT_CATEGORY_SET.has(category) ? category : "other",
                note: text(entry.note),
            },
        ];
    });
};

const dayOf = (iso: string) => {
    const date = new Date(iso);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const DAY_MS = 86_400_000;

const dayNumber = (day: string) => {
    const [year, month, date] = day.split("-").map(Number);
    return Math.round(Date.UTC(year, month - 1, date) / DAY_MS);
};

const letters = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

const similarNames = (a: string, b: string) => {
    const left = letters(a);
    const right = letters(b);
    if (left.length < 3 || right.length < 3) return false;
    return left.includes(right.slice(0, 5)) || right.includes(left.slice(0, 5));
};

export const matchExisting = (
    operations: Pick<ScannedOperation, "type" | "amount" | "date" | "merchant">[],
    existing: ExistingOperation[],
): (ExistingMatch | null)[] => {
    const used = new Set<string>();
    const candidates = existing.map((item) => ({ item, day: dayNumber(dayOf(item.date)) }));
    const toMatch = (kind: ExistingMatch["kind"], item: ExistingOperation): ExistingMatch => {
        used.add(item.id);
        return {
            kind,
            id: item.id,
            description: item.description ?? "",
            categorie: item.categorie ?? "",
            date: item.date,
            value: item.value,
        };
    };

    const result: (ExistingMatch | null)[] = operations.map((operation) => {
        const day = dayNumber(operation.date);
        const same = candidates.find(
            ({ item, day: other }) =>
                !used.has(item.id) &&
                item.transactionType === operation.type &&
                Math.abs(item.value - operation.amount) < 0.005 &&
                other === day,
        );
        return same ? toMatch("same", same.item) : null;
    });

    return result.map((found, index) => {
        if (found) return found;
        const operation = operations[index];
        const day = dayNumber(operation.date);
        const maybe = candidates.find(({ item, day: other }) => {
            if (used.has(item.id) || item.transactionType !== operation.type) return false;
            const sameAmount = Math.abs(item.value - operation.amount) < 0.005;
            const closeAmount = Math.abs(item.value - operation.amount) <= Math.max(1, operation.amount * 0.05);
            const named = similarNames(item.description ?? "", operation.merchant);
            return (sameAmount && Math.abs(other - day) <= 2) || (named && closeAmount && Math.abs(other - day) <= 1);
        });
        return maybe ? toMatch("maybe", maybe.item) : null;
    });
};

export const isDuplicate = (
    operation: Pick<ScannedOperation, "type" | "amount" | "date">,
    existing: ExistingOperation[],
) => matchExisting([{ ...operation, merchant: "" }], existing)[0]?.kind === "same";

export const operationDate = (row: Pick<ScannedOperation, "date" | "time">) => {
    const [year, month, day] = row.date.split("-").map(Number);
    const [hours, minutes] = (normalizeTime(row.time) || "00:00").split(":").map(Number);
    return new Date(year, month - 1, day, hours, minutes);
};

export const savingOrder = <Row extends Pick<ScannedOperation, "type" | "date" | "time">>(rows: Row[]): Row[] =>
    rows
        .map((row, index) => ({ row, index, time: operationDate(row).getTime() }))
        .sort(
            (a, b) =>
                Number(b.row.type === "income") - Number(a.row.type === "income") ||
                a.time - b.time ||
                b.index - a.index,
        )
        .map(({ row }) => row);

export type MerchantMemory = Record<string, { description: string; category: string }>;

export const MERCHANT_MEMORY_KEY = "finance:merchant-memory";
const MEMORY_LIMIT = 300;

export const merchantKey = (merchant: string) => letters(cleanMerchant(merchant));

export const parseMemory = (raw: string | null): MerchantMemory => {
    if (!raw) return {};
    try {
        const value = JSON.parse(raw) as unknown;
        return value && typeof value === "object" && !Array.isArray(value) ? (value as MerchantMemory) : {};
    } catch {
        return {};
    }
};

export const learnMerchants = (
    memory: MerchantMemory,
    rows: Pick<ImportRow, "merchant" | "type" | "description" | "category" | "suggested">[],
): MerchantMemory => {
    const next = { ...memory };
    for (const row of rows) {
        const key = merchantKey(row.merchant);
        if (key.length < 3 || row.type !== "expense") continue;
        const description = row.description.trim();
        if (description === row.suggested.description && row.category === row.suggested.category) continue;
        delete next[key];
        next[key] = { description, category: row.category };
    }
    const keys = Object.keys(next);
    for (const key of keys.slice(0, Math.max(0, keys.length - MEMORY_LIMIT))) delete next[key];
    return next;
};

const importCategoryOf = (bill: Pick<EssentialType, "category">, fallback: string) =>
    bill.category && IMPORT_CATEGORY_SET.has(bill.category) ? bill.category : fallback;

export const withBill = (row: ImportRow, bill: EssentialType | null): Partial<ImportRow> => ({
    essentialId: bill?.id ?? "",
    ...(bill ? { category: importCategoryOf(bill, row.category) } : {}),
});

export const suggestBills = (
    rows: ImportRow[],
    bills: EssentialType[],
    options: { today: string; plannedOf?: (bill: EssentialType) => number },
): ImportRow[] => {
    const plannedOf = options.plannedOf ?? ((bill: EssentialType) => bill.amount);
    const month = options.today.slice(0, 7);
    const chosen = new Map<string, EssentialType>();
    const free = new Set(bills.filter((bill) => !bill.checked && plannedOf(bill) > 0));
    const fits = (row: ImportRow) =>
        row.include && row.type === "expense" && row.date.slice(0, 7) === month && !chosen.has(row.key);
    const named = (row: ImportRow, bill: EssentialType) =>
        similarNames(bill.title, row.merchant) || similarNames(bill.title, row.description);
    const exact = (row: ImportRow, bill: EssentialType) => Math.abs(plannedOf(bill) - row.amount) < 0.005;
    const close = (row: ImportRow, bill: EssentialType) =>
        Math.abs(plannedOf(bill) - row.amount) <= plannedOf(bill) * 0.1;
    const rules = [
        (row: ImportRow, bill: EssentialType) => named(row, bill) && exact(row, bill),
        (row: ImportRow, bill: EssentialType) => named(row, bill) && close(row, bill),
        exact,
    ];

    for (const rule of rules) {
        for (const row of rows) {
            if (!fits(row)) continue;
            const bill = [...free].find((candidate) => rule(row, candidate));
            if (!bill) continue;
            chosen.set(row.key, bill);
            free.delete(bill);
        }
    }

    return rows.map((row) => {
        const bill = chosen.get(row.key);
        if (!bill) return row;
        const category = importCategoryOf(bill, row.category);
        return { ...row, essentialId: bill.id, category, suggested: { ...row.suggested, category } };
    });
};

export const buildRows = (
    operations: ScannedOperation[],
    existing: ExistingOperation[],
    options: { today: string; currency: string; cardFor: (screenshot: number) => string; memory?: MerchantMemory },
): ImportRow[] => {
    const matches = matchExisting(operations, existing);
    return operations.map((operation, index) => {
        const match = matches[index];
        const duplicate =
            Boolean(match) ||
            operations
                .slice(0, index)
                .some(
                    (earlier) =>
                        earlier.screenshot !== operation.screenshot &&
                        earlier.type === operation.type &&
                        earlier.amount === operation.amount &&
                        earlier.date === operation.date &&
                        earlier.merchant === operation.merchant,
                );
        const known = operation.type === "expense" ? options.memory?.[merchantKey(operation.merchant)] : undefined;
        const description =
            known?.description ||
            (operation.merchant && operation.note.includes(operation.merchant)
                ? operation.note
                : [operation.merchant, operation.note].filter(Boolean).join(" · "));
        const category = known?.category || operation.category;
        const future = operation.date > options.today;
        const foreign = Boolean(operation.currency) && operation.currency !== options.currency.toUpperCase();

        return {
            ...operation,
            key: `${index}-${operation.screenshot}-${operation.date}-${operation.amount}`,
            include: !duplicate && !future && !foreign,
            cardId: options.cardFor(operation.screenshot),
            description,
            essentialId: "",
            category,
            remembered: Boolean(known),
            suggested: { description, category },
            duplicate,
            match,
            future,
            foreign,
        };
    });
};

export const screenshotGroups = (rows: ImportRow[]) => {
    const groups = new Map<number, { bank: string; card: string; count: number }>();
    for (const row of rows) {
        const current = groups.get(row.screenshot);
        groups.set(row.screenshot, {
            bank: current?.bank || row.bank,
            card: current?.card || row.card,
            count: (current?.count ?? 0) + 1,
        });
    }
    return [...groups.entries()].sort(([a], [b]) => a - b);
};

const BANK_ALIASES: [RegExp, string[]][] = [
    [/mono/i, ["mono", "моно"]],
    [/privat|приват/i, ["privat", "приват"]],
    [/rozetka|розетк/i, ["rozetka", "розетк"]],
    [/revolut|револют/i, ["revolut", "револют"]],
    [/pumb|пумб/i, ["pumb", "пумб"]],
    [/a-?bank|а-?банк/i, ["abank", "a-bank", "а-банк", "абанк"]],
    [/oschad|ощад/i, ["oschad", "ощад"]],
    [/raif|райф/i, ["raif", "райф"]],
    [/sense|сенс/i, ["sense", "сенс"]],
    [/wise/i, ["wise"]],
];

export const guessCard = (
    hint: { bank: string; card: string },
    cards: { id: string; name: string; skin?: string }[],
    fallback: string,
) => {
    const digits = hint.card.match(/\d{4}/)?.[0];
    if (digits) {
        const byDigits = cards.find((card) => card.name.includes(digits));
        if (byDigits) return byDigits.id;
    }
    const aliases = BANK_ALIASES.find(([pattern]) => pattern.test(hint.bank))?.[1];
    if (aliases) {
        const byBank = cards.find((card) => {
            const label = `${card.name} ${card.skin ?? ""}`.toLowerCase();
            return aliases.some((alias) => label.includes(alias));
        });
        if (byBank) return byBank.id;
    }
    return fallback;
};
