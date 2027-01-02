import assert from "node:assert/strict";
import test from "node:test";

import { cardsKeptByBank, guessLinks, itemsWithoutDetails, linksByToken, missedOperations } from "../lib/monobank-sync";

const accounts = [
    { id: "white", type: "white", currencyCode: 980, balance: 6251, creditLimit: 0, maskedPan: ["537541******4016"] },
    { id: "black", type: "black", currencyCode: 980, balance: 644, creditLimit: 0, maskedPan: ["444111******6384"] },
    { id: "usd", type: "black", currencyCode: 840, balance: 0, creditLimit: 0, maskedPan: ["444111******5895"] },
];

const cards = [
    { id: "mono", name: "", skin: "monobank", balance: 6.44 },
    { id: "paz", name: "Monobank PAZ", skin: "custom", balance: -36763.33 },
    { id: "white-card", name: "Monobank White", skin: "custom", balance: 112.51 },
    { id: "pumb", name: "ПУМБ", skin: "pumb", balance: -21219.69 },
];

test("guessLinks pairs Monobank accounts with the cards that look like them", () => {
    assert.deepEqual(guessLinks(accounts, cards, 980), { white: "white-card", black: "mono" });
});

test("guessLinks keeps chosen links and never gives one card to two accounts", () => {
    assert.deepEqual(guessLinks(accounts, cards, 980, { white: "mono" }), { white: "mono" });
});

test("guessLinks prefers the last four digits written in a card name", () => {
    const named = [{ id: "b", name: "Чорна 6384", skin: "custom", balance: 0 }, ...cards];
    assert.equal(guessLinks(accounts, named, 980).black, "b");
});

const at = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

test("missedOperations lists fresh bank operations that the card does not have yet", () => {
    const now = new Date("2026-12-18T12:00:00");
    const items = [
        {
            id: "spent",
            time: at("2026-12-18T11:00:00"),
            description: "Сільпо",
            amount: -5000,
            balance: 6251,
            mcc: 5411,
        },
        {
            id: "coffee",
            time: at("2026-12-17T09:00:00"),
            description: "Aroma Kava",
            amount: -6500,
            balance: 11251,
            mcc: 5814,
        },
        {
            id: "imported",
            time: at("2026-12-16T09:00:00"),
            description: "Bolt",
            amount: -12000,
            balance: 17751,
            mcc: 4121,
        },
        { id: "linked", time: at("2026-12-15T09:00:00"), description: "АТБ", amount: -3000, balance: 29751, mcc: 5411 },
        {
            id: "topup",
            time: at("2026-12-14T09:00:00"),
            description: "З картки ПУМБ",
            amount: 20000,
            balance: 32751,
            mcc: 4829,
        },
        { id: "old", time: at("2026-12-01T09:00:00"), description: "Old", amount: -100, balance: 0, mcc: 5411 },
        { id: "zero", time: at("2026-12-17T10:00:00"), description: "Перевірка", amount: 0, balance: 0, mcc: 0 },
    ];
    const transactions = [
        {
            id: "kava",
            transactionType: "expense",
            value: 65,
            date: new Date("2026-12-17T09:10:00").toISOString(),
            cardId: "white-card",
            description: "кава",
        },
        {
            id: "mono-imported",
            transactionType: "expense",
            value: 120,
            date: new Date("2026-12-16T09:00:00").toISOString(),
            cardId: "white-card",
            source: "monobank",
        },
        {
            id: "atb",
            transactionType: "expense",
            value: 30,
            date: new Date("2026-12-15T09:00:00").toISOString(),
            cardId: "white-card",
            bankId: "linked",
        },
        {
            id: "move",
            transactionType: "transfer",
            value: 200,
            date: new Date("2026-12-14T09:01:00").toISOString(),
            cardId: "pumb",
            toCardId: "white-card",
        },
        {
            id: "other-card",
            transactionType: "expense",
            value: 50,
            date: new Date("2026-12-18T11:00:00").toISOString(),
            cardId: "pumb",
        },
    ];
    const rows = missedOperations(items, transactions, "white-card", "mono", now);
    assert.deepEqual(
        rows.map((row) => [row.item.id, row.match?.kind ?? null]),
        [["spent", null]],
    );
});

test("missedOperations hides a transfer written down as two payments and names the bills it would pay", () => {
    const now = new Date("2026-12-18T12:00:00");
    const items = [
        {
            id: "rent",
            time: at("2026-12-15T14:17:00"),
            description: "Любов Іванівна Орендар",
            amount: -2076000,
            balance: 6251,
            mcc: 4829,
        },
        {
            id: "next",
            time: at("2026-12-16T10:00:00"),
            description: "Орендар",
            amount: -2076000,
            balance: 6251,
            mcc: 4829,
        },
        {
            id: "split-other-card",
            time: at("2026-12-17T10:00:00"),
            description: "Переказ",
            amount: -50000,
            balance: 6251,
            mcc: 4829,
        },
    ];
    const transactions = [
        {
            id: "flat",
            transactionType: "expense",
            value: 16000,
            date: new Date("2026-12-15T09:00:00").toISOString(),
            cardId: "white-card",
            description: "Квартира",
        },
        {
            id: "bills",
            transactionType: "expense",
            value: 4760,
            date: new Date("2026-12-15T09:00:00").toISOString(),
            cardId: "white-card",
            description: "Коммунальные услуги",
        },
        {
            id: "a",
            transactionType: "expense",
            value: 300,
            date: new Date("2026-12-17T09:00:00").toISOString(),
            cardId: "pumb",
            description: "Інтернет",
        },
        {
            id: "b",
            transactionType: "expense",
            value: 200,
            date: new Date("2026-12-17T09:00:00").toISOString(),
            cardId: "pumb",
            description: "Телефон",
        },
    ];
    const bills = [
        { id: "x", title: "Квартира", amount: 16000, checked: false },
        { id: "y", title: "Коммуналка", amount: 4760, checked: false },
        { id: "z", title: "Інтернет", amount: 300, checked: true },
    ];
    const rows = missedOperations(items, transactions, "white-card", "mono", now, bills);
    assert.deepEqual(
        rows.map((row) => [row.item.id, row.match?.kind ?? null, row.match?.description ?? null, row.bills]),
        [
            ["split-other-card", "maybe", "Інтернет + Телефон", []],
            ["next", null, null, ["Квартира", "Коммуналка"]],
        ],
    );
});

test("missedOperations knows both halves of a transfer between two linked cards", () => {
    const now = new Date("2026-12-18T12:00:00");
    const half = { time: at("2026-12-18T11:00:00"), description: "Переказ", balance: 0, mcc: 4829 };
    const transfer = {
        id: "typed",
        transactionType: "transfer",
        value: 200,
        date: new Date("2026-12-18T11:00:00").toISOString(),
        cardId: "mono",
        toCardId: "white-card",
        bankId: "out",
        bankPairId: "in",
    };
    assert.deepEqual(
        missedOperations([{ ...half, id: "in", amount: 20000 }], [transfer], "white-card", "mono", now),
        [],
    );
    assert.deepEqual(missedOperations([{ ...half, id: "out", amount: -20000 }], [transfer], "mono", "mono", now), []);
});

test("cardsKeptByBank names only the cards whose balance the bank kept", () => {
    const before = [
        { id: "mono", balance: 800 },
        { id: "pumb", balance: 700 },
    ];
    const after = [
        { id: "mono", balance: 800 },
        { id: "pumb", balance: 500 },
    ];
    const move = { cardId: "mono", toCardId: "pumb" };
    assert.deepEqual(
        cardsKeptByBank({ ...move, bankId: "out" }, before, after).map((card) => card.id),
        ["mono"],
    );
    assert.deepEqual(cardsKeptByBank(move, before, after), []);
});

test("links are split between the chosen token and the others", () => {
    const main = { accountId: "a", cardId: "one" };
    const extra = { accountId: "b", cardId: "two", tokenId: "x" };
    assert.deepEqual(linksByToken([main, extra], "main", "main"), { own: [main], other: [extra] });
    assert.deepEqual(linksByToken([main, extra], "x", "main"), { own: [extra], other: [main] });
});

test("only saved bank operations without details ask for them", () => {
    const items = ["a", "b", "c", "d"].map((id) => ({ id }));
    const waiting = itemsWithoutDetails(items, [
        { id: "mono-a", transactionType: "expense" },
        { id: "typed", transactionType: "expense", bankId: "b" },
        { id: "mono-c", transactionType: "expense", bankDetails: { mcc: 1 } },
        { id: "mono-d", transactionType: "transfer" },
    ]);
    assert.deepEqual(
        waiting.map((item) => item.id),
        ["a", "b"],
    );
});
