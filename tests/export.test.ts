import assert from "node:assert/strict";
import test from "node:test";

import { exportFileName, operationsCsv, toCsv } from "../lib/export";

const labels = {
    headers: ["Date", "Time", "Type", "Amount", "Currency", "Category", "Description", "Card"],
    type: (type: string) => type,
    category: (category: string) => (category === "products" ? "Products" : category),
    card: (cardId?: string) => (cardId === "main" ? "Mono" : cardId === "cash" ? "Cash" : ""),
    currency: "UAH",
};

test("operations export newest first with signed amounts Excel can read", () => {
    const csv = operationsCsv(
        [
            {
                date: new Date(2026, 11, 17, 9, 50),
                transactionType: "expense",
                value: 99.5,
                categorie: "products",
                description: 'water; "big"',
                cardId: "main",
            },
            {
                date: new Date(2026, 11, 18, 9, 51),
                transactionType: "income",
                value: 1000,
                categorie: "income",
                cardId: "main",
            },
            {
                date: new Date(2026, 11, 16, 12, 0),
                transactionType: "transfer",
                value: 200,
                cardId: "main",
                toCardId: "cash",
            },
        ],
        labels,
    );

    assert.ok(csv.startsWith("\uFEFF"));
    assert.deepEqual(csv.slice(1).trimEnd().split("\r\n"), [
        "Date;Time;Type;Amount;Currency;Category;Description;Card",
        "2026-12-18;09:51;income;1000;UAH;income;;Mono",
        '2026-12-17;09:50;expense;-99,5;UAH;Products;"water; ""big""";Mono',
        "2026-12-16;12:00;transfer;200;UAH;;;Mono → Cash",
    ]);
});

test("cells with line breaks are quoted and file names carry the day", () => {
    assert.equal(toCsv([["a\nb", 1]]), '\uFEFF"a\nb";1\r\n');
    assert.equal(exportFileName("backup", "json", new Date(2026, 11, 18)), "finance-backup-2026-12-18.json");
});

test("text that a spreadsheet would run as a formula is kept as plain text", () => {
    assert.equal(toCsv([["=HYPERLINK(1)", "+380", "Сільпо", -12.5]]), "\uFEFF'=HYPERLINK(1);'+380;Сільпо;-12,5\r\n");
});
