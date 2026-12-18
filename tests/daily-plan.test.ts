import assert from "node:assert/strict";
import test from "node:test";

import dayjs from "dayjs";

import { TransactionEnum } from "../constants/index";
import { balanceBefore, dailyPlan, debtFreeTarget, limitDays, nextCycle, paceForecast } from "../lib/daily-plan";
import { ALL_SCOPE, flexibleSpending, scopeBudget } from "../lib/pay-cycle";
import { filterByMonth, monthTotals } from "../lib/statistics";
import { TransactionType } from "../types/transactions";

const income = (id: string, amount: number, day: number, received = false) => ({
    id,
    amount,
    day,
    received,
    recurring: true,
});
const bill = (amount: number, day?: number) => ({ amount, checked: false, day });

const scope = (parts: Partial<Parameters<typeof scopeBudget>[0]>) =>
    scopeBudget(
        { cards: [], incomes: [], bills: { current: [], next: [], template: [] }, transactions: [], ...parts },
        ALL_SCOPE,
    );

const today = new Date(2026, 11, 13);

test("targets land on the paydays of the biggest salary", () => {
    const plan = dailyPlan({ scope: scope({ incomes: [income("mine", 100000, 30)] }), today });

    assert.deepEqual(
        plan.targets.slice(0, 3).map((target) => target.date.format("YYYY-MM-DD")),
        ["2026-12-30", "2027-01-30", "2027-02-28"],
    );
    assert.equal(plan.targets[0].days, 17);
});

test("the salary on payday only counts toward the next target", () => {
    const plan = dailyPlan({
        scope: scope({ cards: [{ id: "a", balance: 1700 }], incomes: [income("mine", 31000, 30)] }),
        today,
    });

    assert.equal(plan.targets[0].left, 1700);
    assert.equal(plan.targets[0].perDay, 100);
    assert.equal(plan.targets[1].left, 32700);
});

test("with heavy debt the plan spreads it over more paydays instead of showing zero", () => {
    const plan = dailyPlan({
        scope: scope({
            cards: [{ id: "credit", balance: -51000, creditLimit: 100000 }],
            incomes: [income("mine", 100000, 30), income("hers", 53000, 1)],
            bills: { current: [bill(21000, 20)], next: [], template: [bill(22000, 10)] },
        }),
        today,
    });

    assert.ok(plan.targets[0].perDay < 0);
    assert.ok(plan.balanced !== null && plan.balanced > 4000);
    assert.ok(plan.recommended);
    assert.ok(plan.recommended.safe >= plan.balanced * 0.5);
    assert.ok(plan.recommended.safe < plan.balanced);
    assert.equal(plan.recommended.date.format("YYYY-MM-DD"), "2027-01-30");
});

test("a safe amount never runs short at a later payday", () => {
    const plan = dailyPlan({
        scope: scope({
            cards: [{ id: "a", balance: 60000 }],
            incomes: [income("mine", 20000, 30)],
            bills: { current: [], next: [], template: [bill(15000, 5)] },
        }),
        today,
    });

    plan.targets.forEach((target, index) => {
        plan.targets.slice(index).forEach((later) => assert.ok(target.safe <= later.perDay));
    });
    assert.ok(plan.targets[0].perDay > plan.targets[0].safe);
});

test("no suggestion asks for more than the cards can give until payday", () => {
    const plan = dailyPlan({
        scope: scope({ cards: [{ id: "a", balance: 40000 }], incomes: [income("mine", 90000, 30)] }),
        capacity: 500,
        today,
    });

    assert.ok(plan.targets[0].perDay > 500);
    assert.ok(plan.targets.every((target) => target.safe <= 500));
    assert.equal(plan.recommended?.safe, 500);
});

test("money spent today does not lower today's recommendation", () => {
    const base = { cards: [{ id: "a", balance: 3000 }], incomes: [income("mine", 50000, 30)] };
    const before = dailyPlan({ scope: scope(base), today });
    const after = dailyPlan({
        scope: scope({ ...base, cards: [{ id: "a", balance: 2000 }] }),
        spentToday: 1000,
        today,
    });

    assert.equal(after.targets[0].perDay, before.targets[0].perDay);
});

test("without a salary the targets fall on the first of each month and nothing is balanced", () => {
    const plan = dailyPlan({ scope: scope({ cards: [{ id: "a", balance: 1900 }] }), today });

    assert.equal(plan.targets[0].date.format("YYYY-MM-DD"), "2027-01-01");
    assert.equal(plan.balanced, null);
    assert.equal(plan.recommended?.date.format("YYYY-MM-DD"), "2027-01-01");
});

const debtScope = () =>
    scope({
        cards: [{ id: "credit", balance: -51000, creditLimit: 100000 }],
        incomes: [income("mine", 100000, 30), income("hers", 53000, 1)],
        bills: { current: [bill(21000, 20)], next: [], template: [bill(22000, 10)] },
    });

test("the debt is gone by the first payday the daily amount can keep", () => {
    const plan = dailyPlan({ scope: debtScope(), today });

    assert.equal(debtFreeTarget(plan, 2000)?.date.format("YYYY-MM-DD"), "2027-01-30");
    assert.equal(debtFreeTarget(plan, 3000)?.date.format("YYYY-MM-DD"), "2027-02-28");
    assert.equal(debtFreeTarget(plan, 100000), null);
    assert.equal(balanceBefore(plan, plan.targets[0].date, 1000), -51000 + 53000 - 21000 - 17000);
});

test("every income until the next payday is listed, the minus is shown before any of them", () => {
    const plan = dailyPlan({ scope: debtScope(), today });
    const cycle = nextCycle(plan, 1000);

    assert.ok(cycle);
    assert.equal(cycle.before, -89000);
    assert.equal(cycle.income, 206000);
    assert.deepEqual(
        cycle.incomes.map((move) => move.date.format("YYYY-MM-DD")),
        ["2026-12-13", "2026-12-30", "2027-01-01"],
    );
    assert.equal(cycle.bills, 22000);
    assert.equal(cycle.left, 95000);
    assert.equal(cycle.days, 31);
    assert.equal(cycle.perDay, Math.round((95000 / 31) * 100) / 100);
});

test("the pace forecast says when the cards run dry before payday", () => {
    const fine = paceForecast({ available: 10000, spentToday: 0, pace: 500, daysLeft: 10, today });
    const short = paceForecast({ available: 2000, spentToday: 200, pace: 500, daysLeft: 10, today });

    assert.equal(fine.leftAtPayday, 5000);
    assert.equal(fine.runsOutOn, null);
    assert.equal(short.leftAtPayday, -2800);
    assert.equal(short.runsOutOn?.format("YYYY-MM-DD"), "2026-12-17");
});

test("days within the limit form a streak that a day without records breaks", () => {
    const spend = (value: number, date: string, categorie = "food") => ({
        transactionType: TransactionEnum.EXPENSE,
        value,
        date,
        categorie,
    });
    const result = limitDays({
        transactions: [
            spend(1500, "2026-12-08T10:00:00"),
            spend(800, "2026-12-09T10:00:00"),
            spend(900, "2026-12-11T10:00:00"),
            spend(5000, "2026-12-12T10:00:00", "savings"),
            spend(300, "2026-12-12T11:00:00"),
            spend(2000, "2026-12-13T10:00:00"),
        ],
        limit: 1000,
        today: new Date(2026, 11, 14, 12),
    });

    assert.deepEqual(
        result.days.map((day) => day.within),
        [false, true, null, true, true, false, null],
    );
    assert.equal(result.streak, 0);

    const kept = limitDays({
        transactions: [
            spend(1500, "2026-12-08T10:00:00"),
            spend(800, "2026-12-09T10:00:00"),
            spend(700, "2026-12-12T10:00:00"),
            spend(900, "2026-12-13T10:00:00"),
            spend(400, "2026-12-14T10:00:00"),
        ],
        limit: 1000,
        today: new Date(2026, 11, 14, 12),
    });
    assert.equal(kept.streak, 2);
});

test("when the cards cap the amount, the date is the first payday that amount reaches", () => {
    const plan = dailyPlan({ scope: debtScope(), capacity: 1200, today });

    assert.equal(plan.recommended?.safe, 1200);
    assert.equal(plan.recommended?.date.format("YYYY-MM-DD"), "2027-01-30");
});

test("moving an operation to another day moves it in the week strip, the cycle and the month", () => {
    const operation = (id: string, value: number, date: string): TransactionType => ({
        id,
        transactionType: TransactionEnum.EXPENSE,
        value,
        date,
        categorie: "products",
        description: id,
    });
    const before = [
        operation("water", 300, "2026-12-17T09:50:00"),
        operation("cafe", 400, "2026-12-17T09:50:00"),
        operation("beer", 600, "2026-12-18T09:51:00"),
    ];
    const moved = (date: string) => before.map((tx) => (tx.id === "beer" ? { ...tx, date } : tx));
    const today = new Date(2026, 11, 18, 12);
    const week = (transactions: TransactionType[]) =>
        limitDays({ transactions, limit: 1000, count: 2, today }).days.map((day) => [
            day.date.format("YYYY-MM-DD"),
            day.spent,
            day.within,
        ]);

    assert.deepEqual(week(before), [
        ["2026-12-17", 700, true],
        ["2026-12-18", 600, true],
    ]);
    assert.deepEqual(week(moved("2026-12-17T09:51:00")), [
        ["2026-12-17", 1300, false],
        ["2026-12-18", 0, null],
    ]);

    const cycleStart = dayjs("2026-12-18");
    assert.equal(flexibleSpending(before, cycleStart, today), 600);
    assert.equal(flexibleSpending(moved("2026-12-17T09:51:00"), cycleStart, today), 0);

    assert.equal(monthTotals(filterByMonth(before, "2026-12")).expense, 1300);
    assert.equal(monthTotals(filterByMonth(moved("2026-11-30T09:51:00"), "2026-12")).expense, 700);
    assert.equal(monthTotals(filterByMonth(moved("2026-11-30T09:51:00"), "2026-11")).expense, 600);
});
