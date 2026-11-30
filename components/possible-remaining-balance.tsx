"use client";

import useStore from "store/general";
import { useMemo, useState } from "react";
import { formatCurrency, formatSignedCurrency } from "lib/utils";
import { ALL_SCOPE, safeToSpend, scopeBudget } from "lib/pay-cycle";
import { findCardById, resolveCardFilter } from "lib/cards";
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
import { TransactionType } from "types/transactions";
import { useCardName } from "./cards/card-face";

export const PossibleRemaining = ({ recent }: { recent?: React.ReactNode }) => {
    const t = useTranslations("possible");
    const tCycle = useTranslations("payCycle");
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
    const plain = (value: number) => `${formatCurrency(value)} ${userSymbol}`;
    const creditLine = (amount: number) =>
        result.creditLeft > 0 ? (
            <span className="text-warn flex items-center gap-1.5">
                <span className="bg-warn-wash rounded px-1 uppercase">{tCycle("creditTag")}</span>
                <span className="min-w-0 truncate">{tCycle("withCredit", { amount: plain(amount) })}</span>
            </span>
        ) : null;
    const lateLine =
        result.lateTotal > 0 ? (
            <span className="block">
                {tCycle("late", {
                    title:
                        result.late
                            .map((item) => item.title)
                            .filter(Boolean)
                            .join(", ") || tCycle("lateIncome"),
                    amount: plain(result.lateTotal),
                })}
            </span>
        ) : null;

    return (
        <Section
            title={selectedCard ? tCycle("cardTitle", { card: cardName(selectedCard) }) : t("thisMonth")}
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
            <StatGrid anchor="budget">
                <StatCard
                    label={cycle.anchored ? tCycle("untilPayday") : t("daysLeft")}
                    hint={tCycle("hintUntilPayday")}
                    value={String(cycle.daysLeft)}
                    secondary={
                        cycle.anchored ? tCycle("paydayOn", { date: cycle.end.format("DD.MM") }) : tCycle("monthEnd")
                    }
                />
                <StatCard
                    tone={result.short ? "signal" : "accent"}
                    className="bg-surface"
                    label={tCycle("available")}
                    hint={tCycle("hintAvailable")}
                    value={money(result.available)}
                    amount={result.available}
                    secondary={
                        result.short || result.creditLeft > 0 || lateLine ? (
                            <>
                                {result.short && <span className="text-signal block">{tCycle("short")}</span>}
                                {creditLine(result.withCredit)}
                                {lateLine}
                            </>
                        ) : undefined
                    }
                />
                <StatCard
                    label={tCycle("perDay")}
                    hint={tCycle("hintPerDay")}
                    value={money(result.perDay)}
                    amount={result.perDay}
                    secondary={creditLine(result.perDayWithCredit) ?? undefined}
                />
                <StatCard
                    label={tCycle("leftToday")}
                    hint={tCycle("hintLeftToday")}
                    value={money(result.leftToday)}
                    amount={result.leftToday}
                    secondary={tCycle("spentToday", {
                        amount: `${formatCurrency(result.spentToday)} ${userSymbol}`,
                    })}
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
