import assert from "node:assert/strict";
import test from "node:test";

import { groupByDay, heatLevel, monthCells, shiftMonth, shortAmount, summarizeMonth } from "../lib/spending-calendar";

const entry = (id: string, date: string, amount: number) => ({ id, date, amount, title: id, category: "groceries" });

test("a month starts on its weekday and has all its days", () => {
    const january = monthCells("2027-01");
    assert.deepEqual(january.slice(0, 5), [null, null, null, null, "2027-01-01"]);
    assert.equal(january.filter(Boolean).length, 31);
    assert.equal(monthCells("2027-02")[0], "2027-02-01");
    assert.equal(monthCells("2028-02").filter(Boolean).length, 29);
    assert.equal(shiftMonth("2027-01", -1), "2026-12");
});

test("days add up spending and income apart, newest operation first", () => {
    const days = groupByDay([
        entry("a", "2027-01-02T08:00:00", -0.1),
        entry("b", "2027-01-02T23:59:00", -0.2),
        entry("c", "2027-01-02T00:00:00", 100),
        entry("d", "2027-01-03T00:00:00", -5),
    ]);
    const day = days.get("2027-01-02")!;
    assert.equal(day.expense, 0.3);
    assert.equal(day.income, 100);
    assert.equal(day.purchases, 2);
    assert.deepEqual(
        day.entries.map((item) => item.id),
        ["b", "a", "c"],
    );
    assert.equal(days.get("2027-01-03")!.expense, 5);
});

test("the average and days without spending ignore the future and unknown days", () => {
    const days = groupByDay([entry("a", "2027-01-05T10:00:00", -300), entry("b", "2027-01-08T10:00:00", -100)]);
    assert.deepEqual(summarizeMonth(days, "2027-01", "2027-01-10"), {
        expense: 400,
        income: 0,
        average: 40,
        freeDays: 8,
        countedDays: 10,
        top: { key: "2027-01-05", expense: 300 },
    });
    const known = summarizeMonth(days, "2027-01", "2027-01-10", "2027-01-07");
    assert.equal(known.countedDays, 4);
    assert.equal(known.expense, 100);
    assert.equal(known.freeDays, 3);
    assert.equal(summarizeMonth(days, "2027-02", "2027-01-10").average, 0);
});

test("one big purchase stands out and amounts stay short", () => {
    const values = [100, 100, 100, 5000];
    assert.equal(heatLevel(0, values), 0);
    assert.equal(heatLevel(100, values), 1);
    assert.equal(heatLevel(5000, values), 4);
    assert.equal(heatLevel(50, [50]), 2);
    assert.equal(shortAmount(6999.9), "7,000");
    assert.equal(shortAmount(127161), "127k");
    assert.equal(shortAmount(1_250_000), "1.3M");
    assert.equal(shortAmount(20), "20");
});
