"use client";

import { useTranslations } from "next-intl";
import { Dayjs } from "dayjs";

import { twMerge } from "lib/tw";
import { formatCurrency, formatSignedCurrency } from "lib/utils";
import { Move, NextCycle, PaceForecast, PaydayTarget, WeekBudget, WeekDay } from "lib/daily-plan";
import { StatCard } from "components/stat-card";

type Money = (value: number) => React.ReactNode;

const useFormat = (symbol: string) => ({
    plain: (value: number) => `${formatCurrency(value)} ${symbol}`,
    signed: (value: number) => `${formatSignedCurrency(value)} ${symbol}`,
});

const Line = ({ label, value, className }: { label: string; value: string; className?: string }) => (
    <span className={twMerge("flex justify-between gap-3", className)}>
        <span className="min-w-0">{label}</span>
        <span className="shrink-0">{value}</span>
    </span>
);

export const WeekStrip = ({ days, today }: { days: WeekDay[]; today: Dayjs }) => {
    const t = useTranslations("budget");
    return (
        <span className="mt-2 flex items-center gap-1" aria-label={t("weekLabel")}>
            {days.map((day) => (
                <span
                    key={day.date.valueOf()}
                    title={`${day.date.format("dd DD.MM")} · ${
                        day.future ? "" : day.within === null ? t("dayEmpty") : formatCurrency(day.spent)
                    }`}
                    className={twMerge(
                        "h-1.5 flex-1 rounded-full",
                        day.future || day.within === null ? "bg-wash" : day.within ? "bg-accent" : "bg-signal",
                        day.future && "opacity-40",
                        day.date.isSame(today, "day") && "ring-ink-faint ring-1",
                    )}
                />
            ))}
        </span>
    );
};

export const WeekCard = ({
    week,
    limit,
    streak,
    today,
    symbol,
    money,
}: {
    week: WeekBudget;
    limit: number;
    streak: number;
    today: Dayjs;
    symbol: string;
    money: Money;
}) => {
    const t = useTranslations("budget");
    const tHints = useTranslations("hints");
    const tCategories = useTranslations("categories");
    const { plain } = useFormat(symbol);
    const over = week.left < 0;
    const share = week.budget > 0 ? Math.min(week.spent / week.budget, 1) : 0;

    return (
        <StatCard
            tone={over ? "signal" : undefined}
            label={t("week")}
            hint={tHints("week")}
            value={money(limit > 0 ? week.left : -week.spent)}
            amount={limit > 0 ? week.left : -week.spent}
            secondary={
                limit <= 0 ? (
                    <span className="block">{t("weekNoLimit")}</span>
                ) : (
                    <>
                        <span className="bg-wash mt-1 block h-1.5 overflow-hidden rounded-full">
                            <span
                                className={twMerge("block h-full rounded-full", over ? "bg-signal" : "bg-accent")}
                                style={{ width: `${share * 100}%` }}
                            />
                        </span>
                        <span className={twMerge("mt-1.5 block", over && "text-signal")}>
                            {t("weekSpent", { spent: plain(week.spent), budget: plain(week.budget) })}
                        </span>
                        <span className={twMerge("block", over ? "text-signal" : "text-ink-muted")}>
                            {over
                                ? t("weekOver", { amount: plain(-week.left) })
                                : t("weekPerDay", { amount: plain(week.perDay), days: week.daysLeft })}
                        </span>
                        {week.top && (
                            <span className="block">
                                {t("weekTop", {
                                    category: tCategories.has(week.top.category)
                                        ? tCategories(week.top.category)
                                        : week.top.category,
                                    amount: plain(week.top.amount),
                                })}
                            </span>
                        )}
                        <WeekStrip days={week.days} today={today} />
                        {streak > 0 && <span className="text-good mt-1 block">{t("streak", { days: streak })}</span>}
                    </>
                )
            }
        />
    );
};

export const UntilPaydayCard = ({
    payday,
    anchored,
    forecast,
    pace,
    paceDays,
    creditLeft,
    events,
    symbol,
    money,
}: {
    payday: Dayjs;
    anchored: boolean;
    forecast: PaceForecast;
    pace: number;
    paceDays: number;
    creditLeft: number;
    events: Move[];
    symbol: string;
    money: Money;
}) => {
    const t = useTranslations("budget");
    const tHints = useTranslations("hints");
    const { plain, signed } = useFormat(symbol);
    const margin = forecast.leftAtPayday;
    const short = margin < 0;
    const covered = short && creditLeft >= -margin;

    return (
        <StatCard
            tone={short ? (covered ? "warn" : "signal") : "accent"}
            label={t(anchored ? "untilPayday" : "untilMonthEnd", { date: payday.format("DD.MM") })}
            hint={tHints("untilPayday")}
            value={money(margin)}
            amount={margin}
            secondary={
                <>
                    <span className={twMerge("block", short ? (covered ? "text-warn" : "text-signal") : "text-good")}>
                        {!short
                            ? t("untilEnough", { amount: plain(margin) })
                            : covered
                              ? t("untilShortCredit", {
                                    amount: plain(-margin),
                                    date: forecast.runsOutOn?.format("DD.MM") ?? "",
                                })
                              : t("untilShort", { amount: plain(-margin - creditLeft) })}
                    </span>
                    <span className="text-ink-muted block">
                        {paceDays === 0 || pace <= 0 ? t("paceEmpty") : t("untilPace", { amount: plain(pace) })}
                    </span>
                    {events.length > 0 && (
                        <span className="mt-1 flex flex-col gap-0.5">
                            {events.map((event, index) => (
                                <Line
                                    key={`${event.date.valueOf()}-${index}`}
                                    label={`${event.date.format("DD.MM")} ${event.title ?? ""}`}
                                    value={signed(event.amount)}
                                    className={event.amount > 0 ? "text-good" : undefined}
                                />
                            ))}
                        </span>
                    )}
                </>
            }
        />
    );
};

export const NextCycleCard = ({
    cycle,
    debt,
    minusAfterPayday,
    free,
    limit,
    symbol,
    money,
}: {
    cycle: NextCycle;
    debt: number;
    minusAfterPayday: number;
    free: PaydayTarget | null;
    limit: number;
    symbol: string;
    money: Money;
}) => {
    const t = useTranslations("budget");
    const tHints = useTranslations("hints");
    const { plain, signed } = useFormat(symbol);

    return (
        <StatCard
            tone={cycle.perDay < 0 ? "signal" : "accent"}
            className="bg-surface"
            label={t("afterPayday", { date: cycle.from.format("DD.MM") })}
            hint={tHints("afterPayday", { date: cycle.from.format("DD.MM"), next: cycle.to.format("DD.MM") })}
            value={money(cycle.perDay)}
            amount={cycle.perDay}
            secondary={
                <span className="mt-1 flex flex-col gap-0.5">
                    <Line label={t("cycleIncome")} value={`+${plain(cycle.income)}`} className="text-good" />
                    {cycle.incomes.length > 1 &&
                        cycle.incomes.map((income, index) => (
                            <Line
                                key={`${income.date.valueOf()}-${index}`}
                                label={`${income.date.format("DD.MM")} ${income.title ?? ""}`}
                                value={`+${plain(income.amount)}`}
                                className="pl-2"
                            />
                        ))}
                    {cycle.before < 0 ? (
                        <Line label={t("cycleCloseMinus")} value={`-${plain(-cycle.before)}`} />
                    ) : (
                        <Line label={t("cycleKept")} value={`+${plain(cycle.before)}`} />
                    )}
                    {cycle.bills > 0 && (
                        <Line
                            label={t("cycleBills", { date: cycle.to.format("DD.MM") })}
                            value={`-${plain(cycle.bills)}`}
                        />
                    )}
                    <Line
                        label={t("cycleLeft", { days: cycle.days })}
                        value={signed(cycle.left)}
                        className={twMerge("text-ink", cycle.left < 0 && "text-signal")}
                    />
                    {(debt > 0 || minusAfterPayday > 0) && (
                        <span
                            className={twMerge(
                                "mt-1 block",
                                minusAfterPayday > 0 ? (free ? "text-ink-muted" : "text-signal") : "text-good",
                            )}
                        >
                            {minusAfterPayday > 0
                                ? free
                                    ? t("debtFreeBy", { date: free.date.format("DD.MM"), limit: plain(limit) })
                                    : t("debtNotFree", { limit: plain(limit) })
                                : t("debtClosedOnPayday", { date: cycle.from.format("DD.MM") })}
                        </span>
                    )}
                </span>
            }
        />
    );
};
