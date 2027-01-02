import dayjs from "dayjs";

export type CalendarEntry = {
    id: string;
    date: string | number | Date;
    amount: number;
    title: string;
    category: string;
};

export type CalendarDay = {
    expense: number;
    income: number;
    purchases: number;
    entries: CalendarEntry[];
};

export type CalendarSummary = {
    expense: number;
    income: number;
    average: number;
    freeDays: number;
    countedDays: number;
    top: { key: string; expense: number } | null;
};

const DAY = "YYYY-MM-DD";

const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const groupByDay = (entries: CalendarEntry[]): Map<string, CalendarDay> => {
    const days = new Map<string, CalendarDay>();
    entries.forEach((entry) => {
        const key = dayjs(entry.date).format(DAY);
        const day = days.get(key) ?? { expense: 0, income: 0, purchases: 0, entries: [] };
        if (entry.amount < 0) {
            day.expense = round(day.expense - entry.amount);
            day.purchases += 1;
        } else {
            day.income = round(day.income + entry.amount);
        }
        day.entries.push(entry);
        days.set(key, day);
    });
    days.forEach((day) => day.entries.sort((a, b) => dayjs(b.date).valueOf() - dayjs(a.date).valueOf()));
    return days;
};

export const monthCells = (month: string): (string | null)[] => {
    const start = dayjs(`${month}-01`);
    const offset = (start.day() + 6) % 7;
    return [
        ...Array.from({ length: offset }, () => null),
        ...Array.from({ length: start.daysInMonth() }, (_, index) => start.add(index, "day").format(DAY)),
    ];
};

export const shiftMonth = (month: string, delta: number) => dayjs(`${month}-01`).add(delta, "month").format("YYYY-MM");

export const isCounted = (key: string, today: string, knownFrom?: string) =>
    key <= today && (!knownFrom || key >= knownFrom);

export const summarizeMonth = (
    days: Map<string, CalendarDay>,
    month: string,
    today: string,
    knownFrom?: string,
): CalendarSummary => {
    const counted = monthCells(month).filter((key): key is string => key !== null && isCounted(key, today, knownFrom));
    let expense = 0;
    let income = 0;
    let freeDays = 0;
    let top: CalendarSummary["top"] = null;

    counted.forEach((key) => {
        const day = days.get(key);
        expense += day?.expense ?? 0;
        income += day?.income ?? 0;
        if (!day?.expense) freeDays += 1;
        else if (!top || day.expense > top.expense) top = { key, expense: day.expense };
    });

    return {
        expense: round(expense),
        income: round(income),
        average: counted.length ? round(expense / counted.length) : 0,
        freeDays,
        countedDays: counted.length,
        top,
    };
};

export const heatLevel = (value: number, values: number[]): 0 | 1 | 2 | 3 | 4 => {
    if (value <= 0) return 0;
    const spent = values.filter((item) => item > 0);
    const typical = spent.reduce((total, item) => total + item, 0) / Math.max(spent.length, 1);
    if (value <= typical * 0.4) return 1;
    if (value <= typical) return 2;
    return value <= typical * 2 ? 3 : 4;
};

export const shortAmount = (value: number) => {
    if (value >= 999_950) return `${round(value / 1_000_000).toFixed(1)}M`;
    if (value >= 9_999.5) return `${Math.round(value / 1000)}k`;
    return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};
