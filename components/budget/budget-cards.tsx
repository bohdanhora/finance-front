"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import dayjs, { Dayjs } from "dayjs";

import { twMerge } from "lib/tw";
import { formatCurrency, formatSignedCurrency } from "lib/utils";
import { LimitDay, NextCycle, PaceForecast, PaydayTarget } from "lib/daily-plan";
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

export const WeekStrip = ({ days, today }: { days: LimitDay[]; today: Dayjs }) => {
    const t = useTranslations("budget");
    return (
        <span className="mt-2 flex items-center gap-1" aria-label={t("weekLabel")}>
            {days.map((day) => (
                <span
                    key={day.date.valueOf()}
                    title={`${day.date.format("DD.MM")} · ${
                        day.within === null ? t("dayEmpty") : formatCurrency(day.spent)
                    }`}
                    className={twMerge(
                        "h-1.5 flex-1 rounded-full",
                        day.within === null ? "bg-wash" : day.within ? "bg-accent" : "bg-signal",
                        day.date.isSame(today, "day") && "opacity-60",
                    )}
                />
            ))}
        </span>
    );
};

export const PaceCard = ({
    pace,
    paceDays,
    limit,
    forecast,
    withCredit,
    payday,
    symbol,
    money,
}: {
    pace: number;
    paceDays: number;
    limit: number;
    forecast: PaceForecast;
    withCredit: boolean;
    payday: Dayjs;
    symbol: string;
    money: Money;
}) => {
    const t = useTranslations("budget");
    const tHints = useTranslations("hints");
    const { plain } = useFormat(symbol);
    const over = limit > 0 && pace > limit * 1.05;
    const under = limit > 0 && pace < limit * 0.95;

    return (
        <StatCard
            tone={over ? "signal" : undefined}
            label={t("pace")}
            hint={tHints("pace")}
            value={money(paceDays === 0 ? 0 : pace)}
            amount={paceDays === 0 || pace <= 0 ? undefined : pace}
            secondary={
                paceDays === 0 || pace <= 0 ? (
                    <span className="block">{t(paceDays === 0 ? "paceEmpty" : "paceNone")}</span>
                ) : (
                    <>
                        {limit > 0 && (
                            <span className={twMerge("block", over && "text-signal", under && "text-good")}>
                                {over
                                    ? t("paceOver", { amount: plain(pace - limit), limit: plain(limit) })
                                    : under
                                      ? t("paceUnder", { amount: plain(limit - pace), limit: plain(limit) })
                                      : t("paceOnLimit", { limit: plain(limit) })}
                            </span>
                        )}
                        <span className={twMerge("block", forecast.runsOutOn && "text-signal")}>
                            {forecast.runsOutOn
                                ? t("paceRunsOut", {
                                      date: forecast.runsOutOn.format("DD.MM"),
                                      payday: payday.format("DD.MM"),
                                  })
                                : t(withCredit ? "paceLeft" : "paceLeftOwn", {
                                      amount: plain(forecast.leftAtPayday),
                                      date: payday.format("DD.MM"),
                                  })}
                        </span>
                    </>
                )
            }
        />
    );
};

const PLAN_KEY = "finance:debt-plan";

const readPlans = (): Record<string, string> => {
    try {
        const value = JSON.parse(window.localStorage.getItem(PLAN_KEY) ?? "{}");
        return value && typeof value === "object" ? value : {};
    } catch {
        return {};
    }
};

const writePlans = (plans: Record<string, string>) => {
    try {
        window.localStorage.setItem(PLAN_KEY, JSON.stringify(plans));
    } catch {}
};

const usePlanStart = (scope: string, active: boolean, today: Dayjs) => {
    const [plans] = useState(readPlans);
    const stored = plans[scope];
    const key = today.format("YYYY-MM-DD");

    useEffect(() => {
        const current = readPlans();
        if (active && !current[scope]) writePlans({ ...current, [scope]: key });
        if (!active && current[scope]) {
            const rest = { ...current };
            delete rest[scope];
            writePlans(rest);
        }
    }, [active, scope, key]);

    return active ? dayjs(stored ?? key).startOf("day") : null;
};

export const DebtCard = ({
    scope,
    debt,
    minusAfterPayday,
    payday,
    free,
    limit,
    today,
    symbol,
    money,
}: {
    scope: string;
    debt: number;
    minusAfterPayday: number;
    payday: Dayjs;
    free: PaydayTarget | null;
    limit: number;
    today: Dayjs;
    symbol: string;
    money: Money;
}) => {
    const t = useTranslations("budget");
    const tHints = useTranslations("hints");
    const { plain } = useFormat(symbol);
    const inDebt = debt > 0 || minusAfterPayday > 0;
    const from = usePlanStart(scope, inDebt && free !== null, today);
    const total = from && free ? Math.max(1, free.date.diff(from, "day")) : 0;
    const passed = from ? Math.max(0, today.diff(from, "day")) : 0;
    const share = total ? Math.min(passed / total, 1) : 0;

    return (
        <StatCard
            tone={inDebt ? "signal" : undefined}
            label={t("debt")}
            hint={tHints("debt")}
            value={money(-debt)}
            amount={-debt}
            secondary={
                !inDebt ? (
                    <span className="text-good block">{t("debtNone")}</span>
                ) : (
                    <>
                        {free && (
                            <>
                                <span className="bg-wash mt-1 block h-1.5 overflow-hidden rounded-full">
                                    <span
                                        className="bg-accent block h-full rounded-full"
                                        style={{ width: `${share * 100}%` }}
                                    />
                                </span>
                                <span className="mt-1.5 block">{t("debtProgress", { passed, total })}</span>
                            </>
                        )}
                        <span className="block">
                            {minusAfterPayday > 0
                                ? t("debtAfterPayday", {
                                      date: payday.format("DD.MM"),
                                      amount: plain(minusAfterPayday),
                                  })
                                : t("debtClosedOnPayday", { date: payday.format("DD.MM") })}
                        </span>
                        <span className={twMerge("block", free ? "text-good" : "text-signal")}>
                            {free
                                ? t("debtFreeBy", { date: free.date.format("DD.MM"), limit: plain(limit) })
                                : t("debtNotFree", { limit: plain(limit) })}
                        </span>
                    </>
                )
            }
        />
    );
};

export const NextCycleCard = ({ cycle, symbol, money }: { cycle: NextCycle; symbol: string; money: Money }) => {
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
                </span>
            }
        />
    );
};
