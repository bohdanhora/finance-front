import assert from "node:assert/strict";
import test from "node:test";

import { dailyPlan } from "../lib/daily-plan";
import { ALL_SCOPE, scopeBudget } from "../lib/pay-cycle";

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
