import assert from "node:assert/strict";
import { test } from "node:test";

import { TransactionEnum } from "../constants/index";
import { billsClosestTo, canPayBill, keepsOperationOnUndo } from "../lib/essential-link";
import { TransactionType } from "../types/transactions";

const now = Date.parse("2027-01-02T12:00:00.000Z");

const operation = (fields: Partial<TransactionType> = {}): TransactionType => ({
    id: "mono-1",
    transactionType: TransactionEnum.EXPENSE,
    value: 1095.59,
    date: "2027-01-02T04:10:00.000Z",
    categorie: "electronics",
    description: "Claude",
    ...fields,
});

test("only a recent expense that is not a bill yet can pay a bill", () => {
    assert.equal(canPayBill(operation(), now), true);
    assert.equal(canPayBill(operation({ transactionType: TransactionEnum.INCOME }), now), false);
    assert.equal(canPayBill(operation({ essential: true }), now), false);
    assert.equal(canPayBill(operation({ date: "2026-11-01T00:00:00.000Z" }), now), false);
});

test("unpaid bills come closest amount first", () => {
    const bills = [
        { id: "rent", title: "Rent", amount: 15000, checked: false },
        { id: "claude", title: "Claude", amount: 1060, checked: false },
        { id: "paid", title: "Paid", amount: 1095.59, checked: true },
    ];
    assert.deepEqual(
        billsClosestTo(bills, 1095.59).map((bill) => bill.id),
        ["claude", "rent"],
    );
});

test("undo keeps an operation that existed before the bill was ticked", () => {
    const bill = { paymentTransactionId: "mono-1" };
    assert.equal(keepsOperationOnUndo(bill, [operation({ source: "monobank" })]), true);
    assert.equal(keepsOperationOnUndo(bill, [operation({ essentialLinked: true })]), true);
    assert.equal(keepsOperationOnUndo(bill, [operation()]), false);
    assert.equal(keepsOperationOnUndo({}, [operation({ source: "monobank" })]), false);
});
