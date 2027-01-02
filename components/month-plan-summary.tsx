"use client";

import { useTranslations } from "next-intl";
import { twMerge } from "lib/tw";

import { MonthPlan, summarizeEssentials, summarizeExpectedIncomes } from "lib/month-plan";
import { formatCurrency } from "lib/utils";

type PlanRow = {
    id: string;
    title: string;
    planned: number;
    actual: number | null;
};

const PlanCard = ({
    title,
    headline,
    progress,
    rows,
    emptyLabel,
    missingLabel,
    planLabel,
    money,
}: {
    title: string;
    headline: string;
    progress: number;
    rows: PlanRow[];
    emptyLabel: string;
    missingLabel: string;
    planLabel: (amount: number) => string;
    money: (amount: number) => string;
}) => (
    <div className="flex min-w-0 flex-col">
        <h3 className="label text-ink">{title}</h3>
        {rows.length === 0 ? (
            <p className="border-rule text-ink-faint mt-3 rounded-2xl border border-dashed px-4 py-6 text-center text-sm">
                {emptyLabel}
            </p>
        ) : (
            <>
                <p className="mt-1 text-sm tabular-nums">{headline}</p>
                <div className="bg-wash mt-3 h-1.5 overflow-hidden rounded-full">
                    <div
                        className="bg-accent h-full rounded-full transition-[width] duration-500"
                        style={{ width: `${progress}%` }}
                    />
                </div>
                <ul className="border-rule mt-3 max-h-80 overflow-y-auto border-t">
                    {rows.map((row) => {
                        const differs = row.actual !== null && Math.abs(row.actual - row.planned) >= 0.01;

                        return (
                            <li
                                key={row.id}
                                className="border-rule flex items-center justify-between gap-4 border-b py-2.5"
                            >
                                <span className="min-w-0 text-sm break-words">{row.title}</span>
                                <span className="shrink-0 text-right">
                                    <span
                                        className={twMerge(
                                            "block font-mono text-xs tabular-nums",
                                            row.actual === null && "text-signal uppercase",
                                        )}
                                    >
                                        {row.actual === null ? missingLabel : money(row.actual)}
                                    </span>
                                    {(differs || row.actual === null) && (
                                        <span className="text-ink-faint block font-mono text-3xs tabular-nums">
                                            {planLabel(row.planned)}
                                        </span>
                                    )}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </>
        )}
    </div>
);
const share = (actual: number, planned: number) => (planned > 0 ? Math.min((actual / planned) * 100, 100) : 0);

export const MonthPlanSummary = ({ plan, symbol }: { plan: MonthPlan; symbol: string }) => {
    const t = useTranslations("statistics");
    const money = (amount: number) => `${formatCurrency(amount)} ${symbol}`;
    const planLabel = (amount: number) => t("planShort", { amount: money(amount) });

    const incomes = summarizeExpectedIncomes(plan.expectedIncomes);
    const essentials = summarizeEssentials(plan.essentials);

    return (
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
            <PlanCard
                title={t("expectedIncome")}
                headline={t("receivedOfPlanned", {
                    received: money(incomes.received),
                    planned: money(incomes.planned),
                })}
                progress={share(incomes.received, incomes.planned)}
                rows={plan.expectedIncomes.map((item) => ({
                    id: item.id,
                    title: item.title,
                    planned: item.amount,
                    actual: item.received ? (item.receivedAmount ?? item.amount) : null,
                }))}
                emptyLabel={t("noIncomePlan")}
                missingLabel={t("notReceived")}
                planLabel={planLabel}
                money={money}
            />
            <PlanCard
                title={t("essentialsPlan")}
                headline={t("paidOfPlanned", { paid: money(essentials.paid), planned: money(essentials.planned) })}
                progress={share(essentials.paid, essentials.planned)}
                rows={plan.essentials.map((item) => ({
                    id: item.id,
                    title: item.title,
                    planned: item.amount,
                    actual: item.checked ? (item.paidAmount ?? item.amount) : null,
                }))}
                emptyLabel={t("noEssentialsPlan")}
                missingLabel={t("notPaid")}
                planLabel={planLabel}
                money={money}
            />
        </div>
    );
};
