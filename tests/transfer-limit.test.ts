import assert from "node:assert/strict";
import test from "node:test";

import { TransactionEnum } from "../constants/index";
import { transferLimitStatus } from "../lib/transfer-limit";
import { Card, CardSkin, TransactionType } from "../types/transactions";

const card = (id: string, skin: CardSkin, transferLimit?: number): Card => ({
    id,
    name: id,
    skin,
    balance: 0,
    transferLimit,
    createdAt: "2026-01-01T00:00:00.000Z",
});

const black = card("black", CardSkin.MONOBANK, 50000);
const white = card("white", CardSkin.MONOBANK);
const pumb = card("pumb", CardSkin.PUMB, 1000);
const cards = [black, white, pumb];
const today = new Date("2026-12-28T12:00:00");

const tx = (value: number, fields: Partial<TransactionType>): TransactionType => ({
    id: String(value),
    transactionType: TransactionEnum.EXPENSE,
    value,
    date: "2026-12-10T12:00:00",
    categorie: "transfers",
    description: "",
    cardId: "black",
    ...fields,
});

const move = (value: number, cardId: string, toCardId: string, date?: string) =>
    tx(value, {
        transactionType: TransactionEnum.TRANSFER,
        categorie: "transfer",
        cardId,
        toCardId,
        ...(date ? { date } : {}),
    });

test("counts transfers to people and to other banks, not inside one bank or incoming", () => {
    const history = [
        tx(1000, {}),
        tx(200, { cardId: undefined }),
        tx(300, { categorie: "groceries" }),
        move(4000, "black", "pumb"),
        move(500, "black", "white"),
        move(700, "pumb", "black"),
    ];
    assert.deepEqual(transferLimitStatus(black, history, cards, today), { limit: 50000, used: 5200, left: 44800 });
});

test("starts again on the first day of the month", () => {
    const history = [move(900, "pumb", "black", "2026-12-31T23:30:00")];
    assert.equal(transferLimitStatus(pumb, history, cards, today)?.left, 100);
    assert.equal(transferLimitStatus(pumb, history, cards, new Date("2027-01-01T00:10:00"))?.left, 1000);
});

test("never goes below zero and stays silent without a limit", () => {
    assert.equal(transferLimitStatus(pumb, [move(1500, "pumb", "black")], cards, today)?.left, 0);
    assert.equal(transferLimitStatus(white, [], cards, today), null);
});

test("a tick on the expense decides over its category", () => {
    const history = [
        tx(100, { categorie: "gifts", countsTransferLimit: true }),
        tx(20, { categorie: "gifts" }),
        tx(3, { countsTransferLimit: false }),
        tx(4, {}),
    ];
    assert.equal(transferLimitStatus(black, history, cards, today)?.used, 104);
});
