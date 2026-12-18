import dayjs, { Dayjs } from "dayjs";

import {
    BudgetScope,
    CycleBill,
    CycleTransaction,
    dayInMonth,
    findMainIncome,
    isFlexibleSpend,
    payCycleOf,
} from "./pay-cycle";
import { roundMoney } from "./money";
import { TransactionEnum } from "../constants/index";

const TARGETS = 6;
const DEBT_SHARE = 0.5;
const DAYS_PER_MONTH = 365.25 / 12;

export type PaydayTarget = {
    date: Dayjs;
    days: number;
    left: number;
    perDay: number;
    reach: number;
    safe: number;
};

export type Move = { date: Dayjs; amount: number; title?: string };

export type DailyPlan = {
    today: Dayjs;
    start: number;
    moves: Move[];
    targets: PaydayTarget[];
    balanced: number | null;
    recommended: PaydayTarget | null;
};

const billDate = (bill: CycleBill, month: Dayjs) => (bill.day ? dayInMonth(month, bill.day) : month);

const moneyMoves = (scope: BudgetScope, months: number, today: Date): Move[] => {
    const day = dayjs(today).startOf("day");
    const month = day.startOf("month");
    const later = (date: Dayjs) => (date.isBefore(day) ? day : date);
    const moves: Move[] = [];

    scope.incomes
        .filter((income) => !income.received)
        .forEach((income) =>
            moves.push({ date: later(dayInMonth(month, income.day)), amount: income.amount, title: income.title }),
        );

    scope.bills.current
        .filter((bill) => !bill.checked)
        .forEach((bill) =>
            moves.push({
                date: later(bill.day ? dayInMonth(month, bill.day) : day),
                amount: -bill.amount,
                title: bill.title,
            }),
        );

    for (let step = 1; step <= months; step++) {
        const target = month.add(step, "month");
        const plan =
            step === 1 && scope.bills.next.length
                ? scope.bills.next.filter((bill) => !bill.checked)
                : scope.bills.template;

        scope.incomes
            .filter((income) => income.recurring)
            .forEach((income) =>
                moves.push({ date: dayInMonth(target, income.day), amount: income.amount, title: income.title }),
            );
        plan.forEach((bill) => moves.push({ date: billDate(bill, target), amount: -bill.amount, title: bill.title }));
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

    const targets = raw.map((target, index) => {
        const reach = Math.min(...raw.slice(index).map((item) => item.perDay));
        return { ...target, reach: roundMoney(reach), safe: roundMoney(Math.min(capacity, reach)) };
    });

    const monthlyIncome = scope.incomes
        .filter((income) => income.recurring)
        .reduce((total, income) => total + income.amount, 0);
    const monthlyBills = scope.bills.template.reduce((total, bill) => total + bill.amount, 0);
    const balanced = monthlyIncome > 0 ? roundMoney((monthlyIncome - monthlyBills) / DAYS_PER_MONTH) : null;

    const enough = (target: PaydayTarget) =>
        target.safe > 0 && (balanced === null || balanced <= 0 || target.safe >= balanced * DEBT_SHARE);
    const best = targets[targets.length - 1];
    const chosen = targets.find(enough) ?? (best.safe > 0 ? best : null);
    const reached = chosen ? (targets.find((target) => target.reach >= chosen.safe) ?? chosen) : null;
    const recommended = chosen && reached ? { ...reached, safe: chosen.safe } : null;

    return { today: day, start, moves, targets, balanced, recommended };
};

const sumMoves = (moves: Move[], keep: (move: Move) => boolean) =>
    moves.filter(keep).reduce((total, move) => total + move.amount, 0);

export const balanceBefore = (plan: DailyPlan, date: Dayjs, perDay: number) =>
    roundMoney(
        plan.start +
            sumMoves(plan.moves, (move) => move.date.isBefore(date)) -
            perDay * Math.max(0, date.diff(plan.today, "day")),
    );

export const debtFreeTarget = (plan: DailyPlan, perDay: number) =>
    plan.targets.find((target) => target.reach >= perDay) ?? null;

export type NextCycle = {
    from: Dayjs;
    to: Dayjs;
    days: number;
    before: number;
    income: number;
    incomes: Move[];
    bills: number;
    left: number;
    perDay: number;
};

export const nextCycle = (plan: DailyPlan, perDay: number): NextCycle | null => {
    const [from, to] = plan.targets;
    if (!from || !to) return null;

    const inside = (move: Move) => !move.date.isBefore(from.date) && move.date.isBefore(to.date);
    const incomes = plan.moves
        .filter((move) => move.amount > 0 && move.date.isBefore(to.date))
        .sort((a, b) => a.date.valueOf() - b.date.valueOf());
    const income = roundMoney(incomes.reduce((total, move) => total + move.amount, 0));
    const earlier = sumMoves(incomes, (move) => move.date.isBefore(from.date));
    const before = roundMoney(balanceBefore(plan, from.date, perDay) - earlier);
    const bills = roundMoney(-sumMoves(plan.moves, (move) => inside(move) && move.amount < 0));
    const days = Math.max(1, to.date.diff(from.date, "day"));
    const left = roundMoney(before + income - bills);

    return {
        from: from.date,
        to: to.date,
        days,
        before,
        income,
        incomes,
        bills,
        left,
        perDay: roundMoney(left / days),
    };
};

export type PaceForecast = { leftAtPayday: number; runsOutOn: Dayjs | null };

export const paceForecast = ({
    available,
    spentToday,
    pace,
    daysLeft,
    today = new Date(),
}: {
    available: number;
    spentToday: number;
    pace: number;
    daysLeft: number;
    today?: Date;
}): PaceForecast => {
    const day = dayjs(today).startOf("day");
    const restOfToday = Math.max(0, pace - spentToday);
    const leftAtPayday = roundMoney(available - restOfToday - pace * Math.max(0, daysLeft - 1));

    if (leftAtPayday >= 0 || pace <= 0) return { leftAtPayday, runsOutOn: null };
    if (available < restOfToday) return { leftAtPayday, runsOutOn: day };
    return { leftAtPayday, runsOutOn: day.add(1 + Math.floor((available - restOfToday) / pace), "day") };
};

export type LimitDay = { date: Dayjs; spent: number; within: boolean | null };

export const limitDays = ({
    transactions,
    limit,
    count = 7,
    today = new Date(),
    counts = isFlexibleSpend,
}: {
    transactions: CycleTransaction[];
    limit: number;
    count?: number;
    today?: Date;
    counts?: (tx: CycleTransaction) => boolean;
}) => {
    const day = dayjs(today).startOf("day");
    const byDay = new Map<string, { spent: number; logged: boolean }>();

    transactions.forEach((tx) => {
        if (tx.transactionType !== TransactionEnum.EXPENSE) return;
        const key = dayjs(tx.date).format("YYYY-MM-DD");
        const entry = byDay.get(key) ?? { spent: 0, logged: false };
        byDay.set(key, {
            spent: entry.spent + (counts(tx) ? tx.value : 0),
            logged: true,
        });
    });

    const dayOf = (date: Dayjs): LimitDay => {
        const entry = byDay.get(date.format("YYYY-MM-DD"));
        if (!entry?.logged) return { date, spent: 0, within: null };
        return { date, spent: roundMoney(entry.spent), within: limit > 0 && entry.spent <= limit };
    };

    const days = Array.from({ length: count }, (_, index) => dayOf(day.subtract(count - 1 - index, "day")));

    let streak = 0;
    const earliest = transactions.reduce<Dayjs | null>((min, tx) => {
        const date = dayjs(tx.date).startOf("day");
        return !min || date.isBefore(min) ? date : min;
    }, null);
    for (let date = day.subtract(1, "day"); earliest && !date.isBefore(earliest); date = date.subtract(1, "day")) {
        const result = dayOf(date);
        if (!result.within) break;
        streak += 1;
    }

    return { days, streak };
};

export const upcomingMoves = (plan: DailyPlan, until: Dayjs, count = 3) =>
    plan.moves
        .filter((move) => !move.date.isBefore(plan.today) && !move.date.isAfter(until))
        .sort((a, b) => a.date.valueOf() - b.date.valueOf() || b.amount - a.amount)
        .slice(0, count);

export type WeekDay = LimitDay & { future: boolean };

export type WeekBudget = {
    days: WeekDay[];
    budget: number;
    spent: number;
    left: number;
    daysLeft: number;
    perDay: number;
    top: { category: string; amount: number } | null;
};

const OBLIGATORY_CATEGORIES = ["essentials", "housing", "utilities", "credit", "insurance", "taxes", "subscriptions"];

export const everydaySpend = (billCategories: string[] = []) => {
    const obligatory = new Set([...OBLIGATORY_CATEGORIES, ...billCategories]);
    return (tx: CycleTransaction) => isFlexibleSpend(tx) && !obligatory.has(tx.categorie);
};

export const weekBudget = ({
    transactions,
    limit,
    billCategories = [],
    today = new Date(),
}: {
    transactions: CycleTransaction[];
    limit: number;
    billCategories?: string[];
    today?: Date;
}): WeekBudget => {
    const counts = everydaySpend(billCategories);
    const day = dayjs(today).startOf("day");
    const monday = day.subtract((day.day() + 6) % 7, "day");
    const sunday = monday.add(6, "day").endOf("day");
    const past = limitDays({ transactions, limit, count: day.diff(monday, "day") + 1, today, counts }).days;
    const days: WeekDay[] = Array.from({ length: 7 }, (_, index) => {
        const date = monday.add(index, "day");
        const known = past[index];
        return known ? { ...known, future: false } : { date, spent: 0, within: null, future: true };
    });

    const byCategory = new Map<string, number>();
    transactions
        .filter((tx) => counts(tx) && !dayjs(tx.date).isBefore(monday) && !dayjs(tx.date).isAfter(sunday))
        .forEach((tx) => byCategory.set(tx.categorie, (byCategory.get(tx.categorie) ?? 0) + tx.value));
    const top = [...byCategory.entries()].reduce<{ category: string; amount: number } | null>(
        (best, [category, amount]) => (!best || amount > best.amount ? { category, amount } : best),
        null,
    );

    const spent = roundMoney(days.reduce((total, item) => total + item.spent, 0));
    const budget = roundMoney(limit * 7);
    const left = roundMoney(budget - spent);
    const daysLeft = 7 - day.diff(monday, "day");

    return {
        days,
        budget,
        spent,
        left,
        daysLeft,
        perDay: roundMoney(Math.max(0, left) / daysLeft),
        top: top ? { category: top.category, amount: roundMoney(top.amount) } : null,
    };
};
