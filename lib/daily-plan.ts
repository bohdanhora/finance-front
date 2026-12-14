import dayjs, { Dayjs } from "dayjs";

import { BudgetScope, CycleBill, dayInMonth, findMainIncome, payCycleOf } from "./pay-cycle";
import { roundMoney } from "./money";

const TARGETS = 6;
const DEBT_SHARE = 0.5;
const DAYS_PER_MONTH = 365.25 / 12;

export type PaydayTarget = {
    date: Dayjs;
    days: number;
    left: number;
    perDay: number;
    safe: number;
};

export type DailyPlan = {
    targets: PaydayTarget[];
    balanced: number | null;
    recommended: PaydayTarget | null;
};

type Move = { date: Dayjs; amount: number };

const billDate = (bill: CycleBill, month: Dayjs) => (bill.day ? dayInMonth(month, bill.day) : month);

const moneyMoves = (scope: BudgetScope, months: number, today: Date): Move[] => {
    const day = dayjs(today).startOf("day");
    const month = day.startOf("month");
    const later = (date: Dayjs) => (date.isBefore(day) ? day : date);
    const moves: Move[] = [];

    scope.incomes
        .filter((income) => !income.received)
        .forEach((income) => moves.push({ date: later(dayInMonth(month, income.day)), amount: income.amount }));

    scope.bills.current
        .filter((bill) => !bill.checked)
        .forEach((bill) =>
            moves.push({ date: later(bill.day ? dayInMonth(month, bill.day) : day), amount: -bill.amount }),
        );

    for (let step = 1; step <= months; step++) {
        const target = month.add(step, "month");
        const plan =
            step === 1 && scope.bills.next.length
                ? scope.bills.next.filter((bill) => !bill.checked)
                : scope.bills.template;

        scope.incomes
            .filter((income) => income.recurring)
            .forEach((income) => moves.push({ date: dayInMonth(target, income.day), amount: income.amount }));
        plan.forEach((bill) => moves.push({ date: billDate(bill, target), amount: -bill.amount }));
    }

    return moves;
};

const paydays = (scope: BudgetScope, today: Date): Dayjs[] => {
    const main = findMainIncome(scope.incomes) ?? findMainIncome(scope.cycleIncomes ?? []);
    const first = main ? payCycleOf([main], today).end : dayjs(today).startOf("month").add(1, "month");

    return Array.from({ length: TARGETS }, (_, index) => {
        const month = first.startOf("month").add(index, "month");
        return main ? dayInMonth(month, main.day) : month;
    });
};

export const dailyPlan = ({
    scope,
    spentToday = 0,
    capacity = Infinity,
    today = new Date(),
}: {
    scope: BudgetScope;
    spentToday?: number;
    capacity?: number;
    today?: Date;
}): DailyPlan => {
    const day = dayjs(today).startOf("day");
    const dates = paydays(scope, today);
    const last = dates[dates.length - 1];
    const moves = moneyMoves(scope, last.diff(day.startOf("month"), "month") + 1, today);
    const start = scope.cards.reduce((total, card) => total + card.balance, 0) + spentToday;

    const raw = dates.map((date) => {
        const days = Math.max(1, date.diff(day, "day"));
        const left = moves
            .filter((move) => move.date.isBefore(date))
            .reduce((total, move) => total + move.amount, start);
        return { date, days, left: roundMoney(left), perDay: roundMoney(left / days) };
    });

    const targets = raw.map((target, index) => ({
        ...target,
        safe: roundMoney(Math.min(capacity, ...raw.slice(index).map((item) => item.perDay))),
    }));

    const monthlyIncome = scope.incomes
        .filter((income) => income.recurring)
        .reduce((total, income) => total + income.amount, 0);
    const monthlyBills = scope.bills.template.reduce((total, bill) => total + bill.amount, 0);
    const balanced = monthlyIncome > 0 ? roundMoney((monthlyIncome - monthlyBills) / DAYS_PER_MONTH) : null;

    const enough = (target: PaydayTarget) =>
        target.safe > 0 && (balanced === null || balanced <= 0 || target.safe >= balanced * DEBT_SHARE);
    const best = targets[targets.length - 1];
    const recommended = targets.find(enough) ?? (best.safe > 0 ? best : null);

    return { targets, balanced, recommended };
};
