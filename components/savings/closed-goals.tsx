"use client";

import { useState } from "react";
import dayjs from "dayjs";
import { Gift, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { useDeleteClosedGoal, useRestoreClosedGoal } from "api/main";
import { Button } from "components/ui/button";
import { goalLinks } from "lib/savings";
import { twMerge } from "lib/tw";
import useStore from "store/general";
import { ClosedGoal, ClosedGoalPayment, SavingsStorage } from "types/transactions";
import { SavingsGoalCover } from "./goal-cover";
import { goalMoney } from "./goal-summary";

const COLLAPSED_COUNT = 5;

const SOURCE_LABEL: Record<ClosedGoalPayment["source"], string> = {
    [SavingsStorage.CARD]: "card",
    [SavingsStorage.CASH]: "cash",
    credit: "sourceCredit",
    other: "sourceOther",
};

type Props = {
    closedGoals: ClosedGoal[];
};

export const ClosedGoals = ({ closedGoals }: Props) => {
    const t = useTranslations("savings");
    const store = useStore();
    const [expanded, setExpanded] = useState(false);
    const { mutateAsync: removeClosed, isPending: removing } = useDeleteClosedGoal();
    const { mutateAsync: restoreClosed, isPending: restoring } = useRestoreClosedGoal();
    const busy = removing || restoring;
    const visible = expanded ? closedGoals : closedGoals.slice(0, COLLAPSED_COUNT);

    const remove = async (closed: ClosedGoal) => {
        try {
            const response = await removeClosed(closed.id);
            store.setClosedGoals(response.updatedClosedGoals);
            toast.success(t("closedRemoved"));
        } catch {}
    };

    const restore = async (closed: ClosedGoal) => {
        try {
            const response = await restoreClosed(closed.id);
            store.setClosedGoals(response.updatedClosedGoals);
            if (response.updatedGoals) store.setSavingsGoals(response.updatedGoals);
            toast.success(t("goalRestored"));
        } catch {}
    };

    return (
        <div>
            <ul className="border-rule border-t">
                {visible.map((closed) => {
                    const { goal } = closed;
                    const bought = closed.status === "bought";
                    const finalCurrency = closed.finalCurrency ?? goal.currency;
                    const finalPrice = closed.finalPrice ?? goal.targetAmount;
                    const priceDiffers = finalPrice !== goal.targetAmount || finalCurrency !== goal.currency;

                    return (
                        <li key={closed.id} className="border-rule flex items-center gap-3 border-b py-3">
                            <SavingsGoalCover
                                links={goalLinks(goal)}
                                image={goal.image}
                                alt={goal.name}
                                className={twMerge("size-12 shrink-0 rounded-xl", !bought && "opacity-60")}
                                imageClassName="p-1"
                                fallback={
                                    <span className="bg-wash text-ink-faint flex size-12 shrink-0 items-center justify-center rounded-xl">
                                        <Gift className="size-5 stroke-1" />
                                    </span>
                                }
                            />
                            <div className="min-w-0 flex-1">
                                <p className={twMerge("truncate text-sm font-medium", !bought && "text-ink-muted")}>
                                    {goal.name}
                                </p>
                                <p className="text-ink-faint mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs">
                                    {bought ? (
                                        <>
                                            <span className="text-good">{t("closedBought")}</span>
                                            {priceDiffers && (
                                                <span>
                                                    {t("closedTarget", {
                                                        amount: goalMoney(goal.targetAmount, goal.currency),
                                                    })}
                                                </span>
                                            )}
                                            {closed.payments.map((payment) => (
                                                <span
                                                    key={`${payment.source}:${payment.currency}`}
                                                    className={payment.source === "credit" ? "text-signal" : undefined}
                                                >
                                                    {t(SOURCE_LABEL[payment.source])}{" "}
                                                    {goalMoney(payment.amount, payment.currency)}
                                                </span>
                                            ))}
                                        </>
                                    ) : (
                                        <span>{t("closedDeleted")}</span>
                                    )}
                                    <span>{dayjs(closed.date).format("DD.MM.YYYY")}</span>
                                </p>
                            </div>
                            <div className="shrink-0 text-right">
                                {bought ? (
                                    <p className="font-mono text-sm tabular-nums">
                                        {goalMoney(finalPrice, finalCurrency)}
                                    </p>
                                ) : (
                                    <p className="text-ink-faint font-mono text-sm tabular-nums line-through">
                                        {goalMoney(goal.targetAmount, goal.currency)}
                                    </p>
                                )}
                            </div>
                            <div className="flex shrink-0">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t("restoreGoal")}
                                    title={t("restoreGoal")}
                                    disabled={busy}
                                    className="text-ink-faint hover:text-accent"
                                    onClick={() => restore(closed)}
                                >
                                    <RotateCcw className="size-4" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t("removeClosed")}
                                    title={t("removeClosed")}
                                    disabled={busy}
                                    className="text-ink-faint hover:bg-signal-wash hover:text-signal"
                                    onClick={() => remove(closed)}
                                >
                                    <X className="size-4" />
                                </Button>
                            </div>
                        </li>
                    );
                })}
            </ul>
            {closedGoals.length > COLLAPSED_COUNT && (
                <Button variant="ghost" size="sm" className="mt-2" onClick={() => setExpanded((value) => !value)}>
                    {expanded ? t("showLessClosed") : t("showAllClosed", { count: closedGoals.length })}
                </Button>
            )}
        </div>
    );
};
