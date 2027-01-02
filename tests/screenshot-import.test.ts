import { test } from "node:test";
import assert from "node:assert/strict";

import {
    buildRows,
    cleanMerchant,
    learnMerchants,
    parseMemory,
    extractJson,
    guessCard,
    isDuplicate,
    matchExisting,
    normalizeTime,
    operationDate,
    parseScan,
    savingOrder,
    screenshotGroups,
    suggestBills,
} from "../lib/screenshot-import";

const scanned = {
    operations: [
        {
            screenshot: 1,
            bank: "monobank",
            card: "*1234",
            date: "2026-12-17",
            time: "09:41",
            amount: -45.5,
            currency: "uah",
            type: "expense",
            merchant: "Сільпо",
            category: "groceries",
            note: "",
        },
        {
            screenshot: 1,
            bank: "monobank",
            card: "*1234",
            date: "2026-12-17",
            time: "",
            amount: 2000,
            currency: "UAH",
            type: "income",
            merchant: "Олена К.",
            category: "gifts",
            note: "на день народження",
        },
        {
            screenshot: 2,
            bank: "PrivatBank",
            card: "",
            date: "2026-12-16",
            time: "18:05",
            amount: 120,
            currency: "UAH",
            type: "expense",
            merchant: "Uklon",
            category: "taxi",
            note: "",
        },
        {
            screenshot: 2,
            bank: "PrivatBank",
            card: "",
            date: "2026-12-20",
            time: "10:00",
            amount: 300,
            currency: "UAH",
            type: "expense",
            merchant: "Rozetka",
            category: "electronics",
            note: "",
        },
        {
            screenshot: 3,
            bank: "Revolut",
            card: "",
            date: "2026-12-15",
            time: "",
            amount: 12.99,
            currency: "EUR",
            type: "expense",
            merchant: "Netflix",
            category: "subscriptions",
            note: "",
        },
        {
            screenshot: 9,
            bank: "",
            card: "",
            date: "yesterday",
            time: "",
            amount: 10,
            currency: "UAH",
            type: "expense",
            merchant: "x",
            category: "other",
            note: "",
        },
        {
            screenshot: 1,
            bank: "",
            card: "",
            date: "2026-12-17",
            time: "",
            amount: 0,
            currency: "UAH",
            type: "expense",
            merchant: "zero",
            category: "other",
            note: "",
        },
    ],
};

test("parseScan keeps valid operations and normalizes them", () => {
    const operations = parseScan(scanned, 3);
    assert.equal(operations.length, 5);
    assert.equal(operations[0].amount, 45.5);
    assert.equal(operations[0].currency, "UAH");
    assert.equal(operations[1].category, "income");
    assert.equal(operations[2].category, "other");
    assert.equal(parseScan({ nope: [] }, 1).length, 0);
});

test("extractJson reads JSON wrapped in prose", () => {
    assert.deepEqual(extractJson('Here you go:\n```json\n{"operations": []}\n```'), { operations: [] });
    assert.equal(extractJson("no json"), null);
});

test("duplicates match type, amount and local day", () => {
    const existing = [
        { id: "e1", transactionType: "expense", value: 45.5, date: new Date(2026, 11, 17, 9, 41).toISOString() },
    ];
    assert.equal(isDuplicate({ type: "expense", amount: 45.5, date: "2026-12-17" }, existing), true);
    assert.equal(isDuplicate({ type: "income", amount: 45.5, date: "2026-12-17" }, existing), false);
    assert.equal(isDuplicate({ type: "expense", amount: 45.5, date: "2026-12-16" }, existing), false);
});

test("buildRows excludes duplicates, future and foreign currency rows by default", () => {
    const existing = [
        { id: "e1", transactionType: "expense", value: 45.5, date: new Date(2026, 11, 17, 9, 41).toISOString() },
    ];
    const rows = buildRows(parseScan(scanned, 3), existing, {
        today: "2026-12-18",
        currency: "uah",
        cardFor: (screenshot) => (screenshot === 1 ? "mono" : "cash"),
    });
    assert.deepEqual(
        rows.map((row) => [row.include, row.duplicate, row.future, row.foreign, row.cardId]),
        [
            [false, true, false, false, "mono"],
            [true, false, false, false, "mono"],
            [true, false, false, false, "cash"],
            [false, false, true, false, "cash"],
            [false, false, false, true, "cash"],
        ],
    );
    assert.equal(rows[1].description, "Олена К. · на день народження");
});

test("an operation repeated on an overlapping screenshot is marked as a duplicate", () => {
    const first = {
        screenshot: 1,
        bank: "",
        card: "",
        date: "2026-12-17",
        time: "",
        amount: 99,
        currency: "UAH",
        type: "expense",
        merchant: "АТБ",
        category: "groceries",
        note: "",
    };
    const rows = buildRows(parseScan({ operations: [first, { ...first, screenshot: 2 }] }, 2), [], {
        today: "2026-12-18",
        currency: "uah",
        cardFor: () => "card",
    });
    assert.deepEqual(
        rows.map((row) => row.include),
        [true, false],
    );
});

test("operationDate uses the shown time or the start of the day", () => {
    assert.equal(operationDate({ date: "2026-12-17", time: "09:41" }).getHours(), 9);
    assert.equal(operationDate({ date: "2026-12-17", time: "" }).getHours(), 0);
    assert.equal(operationDate({ date: "2026-12-17", time: "09:" }).getHours(), 0);
});

test("normalizeTime reads the ways banks write time", () => {
    assert.deepEqual(
        ["09:41", "9:41", "9.41", "18:05:33", "9:41 PM", "12:10 am", "25:00", "вчера", ""].map(normalizeTime),
        ["09:41", "09:41", "09:41", "18:05", "21:41", "00:10", "", "", ""],
    );
});

test("suggestBills links each bill once, by name and close amount or by the exact amount", () => {
    const operation = (merchant: string, amount: number, date = "2026-12-17") => ({
        screenshot: 1,
        bank: "",
        card: "",
        date,
        time: "",
        amount,
        currency: "UAH",
        type: "expense",
        merchant,
        category: "other",
        note: "",
    });
    const rows = buildRows(
        parseScan(
            {
                operations: [
                    operation("АТБ", 1060),
                    operation("Claude", 1095.59),
                    operation("Kyivstar", 300),
                    operation("Сільпо", 300),
                    operation("Claude", 1095.59, "2026-11-17"),
                ],
            },
            1,
        ),
        [],
        { today: "2026-12-18", currency: "uah", cardFor: () => "card" },
    );
    const bills = [
        { id: "claude", title: "Claude подписка", amount: 1060, checked: false, category: "subscriptions" },
        { id: "net", title: "Интернет", amount: 300, checked: false },
        { id: "paid", title: "Kyivstar", amount: 300, checked: true },
    ];
    const linked = suggestBills(rows, bills, { today: "2026-12-18" });
    assert.deepEqual(
        linked.map((row) => row.essentialId),
        ["", "claude", "net", "", ""],
    );
    assert.equal(linked[1].category, "subscriptions");
    assert.equal(linked[2].category, "other");
});

test("screenshotGroups counts rows and keeps the bank of each screenshot", () => {
    const rows = buildRows(parseScan(scanned, 3), [], { today: "2026-12-18", currency: "uah", cardFor: () => "" });
    assert.deepEqual(screenshotGroups(rows), [
        [1, { bank: "monobank", card: "*1234", count: 2 }],
        [2, { bank: "PrivatBank", card: "", count: 2 }],
        [3, { bank: "Revolut", card: "", count: 1 }],
    ]);
});

test("guessCard matches the last digits first, then the bank name, then falls back", () => {
    const cards = [
        { id: "mono", name: "Моно чорна", skin: "default" },
        { id: "privat", name: "Універсальна", skin: "privatbank" },
        { id: "card", name: "Зарплатна 5521", skin: "default" },
    ];
    assert.equal(guessCard({ bank: "PrivatBank", card: "*5521" }, cards, "x"), "card");
    assert.equal(guessCard({ bank: "monobank", card: "" }, cards, "x"), "mono");
    assert.equal(guessCard({ bank: "ПриватБанк", card: "" }, cards, "x"), "privat");
    assert.equal(guessCard({ bank: "Revolut", card: "" }, cards, "x"), "x");
});

test("matchExisting pairs each saved operation once and flags near matches for review", () => {
    const at = (day: number, hours = 12) => new Date(2026, 11, day, hours).toISOString();
    const existing = [
        { id: "bolt", transactionType: "expense", value: 216.63, date: at(12, 20), description: "Болт" },
        { id: "taxi", transactionType: "expense", value: 179, date: at(12, 9), description: "Bolt" },
        { id: "simi", transactionType: "expense", value: 92.9, date: at(17), description: "Сімі" },
        { id: "eva", transactionType: "expense", value: 1260, date: at(16), description: "EVA косметика" },
        { id: "cash", transactionType: "income", value: 604.47, date: at(16), description: "" },
    ];
    const scanned = [
        { type: "expense" as const, amount: 216.63, date: "2026-12-12", merchant: "Bolt" },
        { type: "expense" as const, amount: 179, date: "2026-12-12", merchant: "Bolt" },
        { type: "expense" as const, amount: 179, date: "2026-12-12", merchant: "Bolt" },
        { type: "expense" as const, amount: 92.9, date: "2026-12-16", merchant: "Сімі" },
        { type: "expense" as const, amount: 1264, date: "2026-12-16", merchant: "EVA" },
        { type: "income" as const, amount: 604.47, date: "2026-12-16", merchant: "Виведення кешбеку" },
        { type: "expense" as const, amount: 506, date: "2026-12-17", merchant: "La Cafe" },
    ];
    assert.deepEqual(
        matchExisting(scanned, existing).map((match) => match && [match.kind, match.id]),
        [["same", "bolt"], ["same", "taxi"], null, ["maybe", "simi"], ["maybe", "eva"], ["same", "cash"], null],
    );
});

test("cleanMerchant drops payment processors, legal forms and country codes", () => {
    assert.equal(cleanMerchant("LIQPAY*TOV ZAKAZ.YUA"), "ZAKAZ.YUA");
    assert.equal(cleanMerchant("LIQPAY*TOV Ashan Ukray"), "Ashan Ukray");
    assert.equal(cleanMerchant("WFP*ФОП Іваненко"), "Іваненко");
    assert.equal(cleanMerchant("Magazin LVOV UAUA"), "Magazin LVOV");
    assert.equal(cleanMerchant("Сільпо"), "Сільпо");
    assert.equal(cleanMerchant("EasyPay transport"), "EasyPay transport");
    assert.equal(cleanMerchant("*0286"), "*0286");
});

test("a Rozetka card screenshot goes to the Rozetka card and keeps both Rozetka charges and the card transfer", () => {
    const rozetka = {
        operations: [
            {
                screenshot: 1,
                bank: "Rozetka",
                card: "",
                date: "2026-12-16",
                time: "",
                amount: 5530.07,
                currency: "UAH",
                type: "expense",
                merchant: "LIQPAY*TOV ZAKAZ.YUA",
                category: "groceries",
                note: "",
            },
            {
                screenshot: 1,
                bank: "Rozetka",
                card: "",
                date: "2026-12-14",
                time: "",
                amount: 6727.01,
                currency: "UAH",
                type: "expense",
                merchant: "Rozetka",
                category: "other",
                note: "",
            },
            {
                screenshot: 1,
                bank: "Rozetka",
                card: "",
                date: "2026-12-14",
                time: "",
                amount: 3,
                currency: "UAH",
                type: "expense",
                merchant: "Rozetka",
                category: "other",
                note: "",
            },
            {
                screenshot: 1,
                bank: "Rozetka",
                card: "",
                date: "2026-12-10",
                time: "",
                amount: 3119.7,
                currency: "UAH",
                type: "expense",
                merchant: "*0286",
                category: "other",
                note: "переказ на картку *0286",
            },
        ],
    };
    const cards = [
        { id: "mono", name: "Моно", skin: "monobank" },
        { id: "privat", name: "Приват Універсальна", skin: "privatbank" },
        { id: "rozetka", name: "Картка Rozetka", skin: "default" },
    ];
    const operations = parseScan(rozetka, 1);
    const rows = buildRows(operations, [], {
        today: "2026-12-18",
        currency: "uah",
        cardFor: () => guessCard(operations[0], cards, "mono"),
    });
    assert.deepEqual(
        rows.map((row) => [row.description, row.amount, row.include, row.cardId]),
        [
            ["ZAKAZ.YUA", 5530.07, true, "rozetka"],
            ["Rozetka", 6727.01, true, "rozetka"],
            ["Rozetka", 3, true, "rozetka"],
            ["переказ на картку *0286", 3119.7, true, "rozetka"],
        ],
    );
});

test("a corrected name and category come back on the next import", () => {
    const scan = () =>
        parseScan(
            {
                operations: [
                    {
                        screenshot: 1,
                        bank: "PrivatBank",
                        card: "",
                        date: "2026-12-16",
                        time: "",
                        amount: 5530.07,
                        currency: "UAH",
                        type: "expense",
                        merchant: "LIQPAY*TOV ZAKAZ.YUA",
                        category: "groceries",
                        note: "",
                    },
                ],
            },
            1,
        );
    const options = { today: "2026-12-18", currency: "uah", cardFor: () => "rozetka" };
    const [first] = buildRows(scan(), [], options);
    assert.equal(first.description, "ZAKAZ.YUA");
    assert.equal(first.remembered, false);

    const unchanged = learnMerchants({}, [first]);
    assert.deepEqual(unchanged, {});

    const memory = parseMemory(
        JSON.stringify(learnMerchants({}, [{ ...first, description: "Rozetka", category: "other" }])),
    );
    const [again] = buildRows(scan(), [], { ...options, memory });
    assert.equal(again.description, "Rozetka");
    assert.equal(again.category, "other");
    assert.equal(again.remembered, true);
    assert.deepEqual(parseMemory("[1]"), {});
});

test("top-ups are saved before spending, each from the oldest to the newest", () => {
    const row = (id: string, type: "income" | "expense", date: string, time = "") => ({ id, type, date, time });
    const rows = [
        row("newest", "expense", "2026-12-24", "18:00"),
        row("late top-up", "income", "2026-12-24", "17:00"),
        row("untimed upper", "expense", "2026-12-23"),
        row("untimed lower", "expense", "2026-12-23"),
        row("early top-up", "income", "2026-12-22", "10:00"),
        row("oldest", "expense", "2026-12-22", "09:00"),
    ];
    assert.deepEqual(
        savingOrder(rows).map((item) => item.id),
        ["early top-up", "late top-up", "oldest", "untimed lower", "untimed upper", "newest"],
    );
    assert.equal(rows[0].id, "newest");
});
