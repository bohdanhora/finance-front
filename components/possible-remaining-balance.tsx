"use client";

import useStore from "store/general";
import { useMemo, useState } from "react";
import { formatCurrency, formatSignedCurrency } from "lib/utils";
import { ALL_SCOPE, safeToSpend, scopeBudget } from "lib/pay-cycle";
import { ALL_CARDS, balanceForFilter, findCardById, resolveCardFilter } from "lib/cards";
import { projectRemaining, summarizeExpectedIncomes } from "lib/month-plan";
import { dailyPlan } from "lib/daily-plan";
import { useStatisticsPreferences } from "hooks/use-statistics-preferences";
import { DailyLimit } from "./dialogs/daily-limit";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { getCurrencySymbol } from "lib/currency";
import { EssentialSpends } from "./dialogs/essential-spends";
import { ChangeDefaultEssentials } from "./dialogs/change-default-essentials";
import { Section, StatGrid } from "./wrappers/section";
import { StatCard } from "./stat-card";
import { AnimatedMoney } from "./animated-number";
import { EssentialsChecklist } from "./essentials-checklist";
import { ExpectedIncomeList } from "./expected-income-list";
import { PayCyclePanel } from "./pay-cycle-panel";
import { CategoryLimits } from "./health/category-limits";
import { CycleReview, CycleReviewBanner } from "./health/cycle-review";
import { Button } from "ui/button";
import { twMerge } from "lib/tw";
import { TransactionType } from "types/transactions";
import { useCardName } from "./cards/card-face";

export const PossibleRemaining = ({ recent }: { recent?: React.ReactNode }) => {
    const t = useTranslations("possible");
    const tCycle = useTranslations("payCycle");
    const tHints = useTranslations("hints");
    const tSections = useTranslations("sections");
    const tHealth = useTranslations("health");
    const store = useStore();
    const cardName = useCardName();
    const preferences = useStatisticsPreferences();

    const userCurrency = store.userCurrency;

    const selectedCard = findCardById(store.cards, resolveCardFilter(store.selectedCardId, store.cards));

    const [reviewOpen, setReviewOpen] = useState(false);
    const scope = useMemo(
        () =>
            scopeBudget(
                {
                    cards: store.cards,
                    incomes: store.expectedIncomes,
                    bills: {
                        current: store.essentialsArray,
                        next: store.nextMonthEssentialsArray,
                        template: store.defaultEssentialsArray,
                    },
                    transactions: store.transactions,
                },
                selectedCard?.id ?? ALL_SCOPE,
            ),
        [
            store.cards,
            store.expectedIncomes,
            store.essentialsArray,
            store.nextMonthEssentialsArray,
            store.defaultEssentialsArray,
            store.transactions,
            selectedCard?.id,
        ],
    );
    const result = useMemo(() => safeToSpend({ scope }), [scope]);
    const scopedTransactions = scope.transactions as TransactionType[];

    const userSymbol = getCurrencySymbol(userCurrency);

    const money = (value: number) => (
        <AnimatedMoney
            value={value}
            symbol={userSymbol}
            format={formatSignedCurrency}
            symbolClassName="text-ink-faint"
            className={value < 0 ? "text-signal" : undefined}
        />
    );
    const { cycle } = result;
    const plain = (value: number) => `${formatCurrency(value)}\u00a0${userSymbol}`;

    const monthPlan = useMemo(() => {
        const baseAmount = balanceForFilter(selectedCard?.id ?? ALL_CARDS, store.cards, store.totalAmount);
        const remaining = projectRemaining(baseAmount, store.expectedIncomes, store.essentialsArray);
        const daysLeft = dayjs().daysInMonth() - dayjs().date() + 1;
        return {
            daysLeft,
            remaining,
            pendingIncome: summarizeExpectedIncomes(store.expectedIncomes).pending,
        };
    }, [selectedCard?.id, store.cards, store.totalAmount, store.expectedIncomes, store.essentialsArray]);

    const plan = useMemo(
        () =>
            dailyPlan({
                scope,
                spentToday: result.spentToday,
                capacity: (result.withCredit + result.spentToday) / result.cycle.daysLeft,
            }),
        [scope, result],
    );
    const scopeKey = selectedCard?.id ?? ALL_SCOPE;
    const customLimit = preferences.dailyLimits[scopeKey] ?? null;
    const nextCycle = plan.targets[1];

    const today = useMemo(() => {
        const onCards = scope.cards.reduce(
            (total, card) => total + Math.max(0, card.balance + Math.max(0, card.creditLimit ?? 0)),
            0,
        );
        const planned = customLimit ?? Math.max(0, plan.recommended?.safe ?? 0);
        const capped = onCards + result.spentToday < planned;
        const limit = capped ? onCards + result.spentToday : planned;
        const left = limit - result.spentToday;
        const share = limit > 0 ? Math.min(result.spentToday / limit, 1) : result.spentToday > 0 ? 1 : 0;
        return { limit, left, share, capped, onCards };
    }, [scope.cards, customLimit, plan.recommended, result.spentToday]);

    const recommendation = plan.recommended
        ? t("todayRecommended", {
              amount: plain(plan.recommended.safe),
              date: plan.recommended.date.format("DD.MM"),
          })
        : t("todayNoRecommendation");

    return (
        <Section
            title={t("titleDays", {
                title: selectedCard ? tCycle("cardTitle", { card: cardName(selectedCard) }) : t("thisMonth"),
                days: monthPlan.daysLeft,
            })}
            description={selectedCard ? tCycle("cardNote") : tSections("thisMonthNote")}
            actions={
                <Button variant="outline" size="sm" onClick={() => setReviewOpen(true)}>
                    {tHealth("review.button")}
                </Button>
            }
        >
            <CycleReviewBanner
                cycle={cycle}
                transactions={scopedTransactions}
                symbol={userSymbol}
                onOpen={() => setReviewOpen(true)}
            />
            <StatGrid anchor="budget" className="grid-cols-1 sm:grid-cols-2">
                <StatCard
                    tone={today.left < 0 ? "signal" : undefined}
                    label={t("today")}
                    hint={tHints("today")}
                    action={
                        <DailyLimit
                            limit={customLimit}
                            targets={plan.targets}
                            recommended={plan.recommended}
                            balanced={plan.balanced}
                            symbol={userSymbol}
                            onSave={(limit) => preferences.setDailyLimit(scopeKey, limit)}
                        />
                    }
                    value={money(today.left)}
                    amount={today.left}
                    secondary={
                        <>
                            <span className="bg-wash mt-1 block h-1.5 overflow-hidden rounded-full">
                                <span
                                    className={twMerge(
                                        "block h-full rounded-full",
                                        today.left < 0 ? "bg-signal" : "bg-accent",
                                    )}
                                    style={{ width: `${today.share * 100}%` }}
                                />
                            </span>
                            <span className={twMerge("mt-1.5 flex flex-wrap gap-x-1", today.left < 0 && "text-signal")}>
                                <span>{t("todaySpent", { spent: plain(result.spentToday) })}</span>
                                <span>{t("todayOf", { limit: plain(today.limit) })}</span>
                            </span>
                            {today.capped && (
                                <span className="text-warn mt-0.5 block">
                                    {t("todayCapped", { amount: plain(today.onCards) })}
                                </span>
                            )}
                            <span className="text-ink-muted mt-0.5 block">
                                {customLimit !== null ? recommendation : t("todayIsRecommended")}
                            </span>
                        </>
                    }
                />
                <StatCard
                    label={t("realDaily")}
                    hint={tHints("realDaily")}
                    value={money(result.perDayWithCredit)}
                    amount={result.perDayWithCredit}
                    secondary={
                        <>
                            <span className="block">
                                {t("untilPayday", {
                                    date: result.cycle.end.format("DD.MM"),
                                    days: result.cycle.daysLeft,
                                })}
                            </span>
                            {result.creditLeft > 0 && (
                                <span className="block">{t("realDailyOwn", { amount: plain(result.perDay) })}</span>
                            )}
                        </>
                    }
                />
                <StatCard
                    label={t("remainingAfterEssentials")}
                    hint={tHints("remainingAfterEssentials")}
                    value={money(monthPlan.remaining)}
                    amount={monthPlan.remaining}
                    secondary={
                        monthPlan.pendingIncome > 0 ? (
                            <span className="text-good block">
                                {t("includesExpected", { amount: plain(monthPlan.pendingIncome) })}
                            </span>
                        ) : undefined
                    }
                />
                {nextCycle && (
                    <StatCard
                        tone="accent"
                        className="bg-surface"
                        label={t("dailyNextCycle")}
                        hint={tHints("dailyNextCycle", {
                            payday: plan.targets[0].date.format("DD.MM"),
                            date: nextCycle.date.format("DD.MM"),
                        })}
                        value={money(nextCycle.perDay)}
                        amount={nextCycle.perDay}
                        secondary={
                            <span className="block">
                                {t("untilPayday", { date: nextCycle.date.format("DD.MM"), days: nextCycle.days })}
                            </span>
                        }
                    />
                )}
            </StatGrid>

            <div className="mt-8 grid items-start gap-10 lg:grid-cols-12">
                {recent && <div className="min-w-0 lg:col-span-7">{recent}</div>}
                <div
                    className={
                        recent
                            ? "flex min-w-0 flex-col gap-8 lg:col-span-5"
                            : "grid gap-8 lg:col-span-12 lg:grid-cols-2 lg:gap-10"
                    }
                >
                    <ExpectedIncomeList />

                    <div data-tour="essentials">
                        <EssentialsChecklist
                            actions={
                                <>
                                    <EssentialSpends triggerLabel={t("editList")} />
                                    <ChangeDefaultEssentials triggerLabel={t("template")} />
                                </>
                            }
                        />
                    </div>
                </div>
            </div>

            <div className="mt-7">
                <PayCyclePanel result={result} symbol={userSymbol} />
                <CategoryLimits cycle={cycle} transactions={scopedTransactions} symbol={userSymbol} />
            </div>
            <CycleReview
                cycle={cycle}
                transactions={scopedTransactions}
                symbol={userSymbol}
                open={reviewOpen}
                onOpenChange={setReviewOpen}
            />
        </Section>
    );
};
