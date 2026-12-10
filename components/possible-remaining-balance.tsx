"use client";

import useStore from "store/general";
import { useMemo, useState } from "react";
import { formatCurrency, formatSignedCurrency } from "lib/utils";
import { ALL_SCOPE, safeToSpend, scopeBudget } from "lib/pay-cycle";
import { ALL_CARDS, balanceForFilter, findCardById, resolveCardFilter } from "lib/cards";
import { projectRemaining, summarizeExpectedIncomes } from "lib/month-plan";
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
            dailyBudget: baseAmount / daysLeft,
            dailyAfterEssentials: remaining / daysLeft,
            pendingIncome: summarizeExpectedIncomes(store.expectedIncomes).pending,
        };
    }, [selectedCard?.id, store.cards, store.totalAmount, store.expectedIncomes, store.essentialsArray]);

    const today = useMemo(() => {
        const onCards = scope.cards.reduce(
            (total, card) => total + Math.max(0, card.balance + Math.max(0, card.creditLimit ?? 0)),
            0,
        );
        const planned = Math.max(0, monthPlan.remaining + result.spentToday) / monthPlan.daysLeft;
        const capped = onCards + result.spentToday < planned;
        const limit = capped ? onCards + result.spentToday : planned;
        const left = limit - result.spentToday;
        const share = limit > 0 ? Math.min(result.spentToday / limit, 1) : result.spentToday > 0 ? 1 : 0;
        return { limit, left, share, capped, onCards };
    }, [scope.cards, monthPlan, result.spentToday]);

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
                        </>
                    }
                />
                <StatCard
                    label={t("dailyBudget")}
                    hint={tHints("dailyBudget")}
                    value={money(monthPlan.dailyBudget)}
                    amount={monthPlan.dailyBudget}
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
                <StatCard
                    tone="accent"
                    className="bg-surface"
                    label={t("dailySpendingAvailable")}
                    hint={tHints("dailySpendingAvailable")}
                    value={money(monthPlan.dailyAfterEssentials)}
                    amount={monthPlan.dailyAfterEssentials}
                />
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
