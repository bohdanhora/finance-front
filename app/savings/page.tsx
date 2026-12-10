"use client";

import dayjs from "dayjs";
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Plus, Target, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { twMerge } from "lib/tw";

import { useDeleteSavingsGoal, useDeleteSavingsOperation } from "api/main";
import { Navbar } from "components/navbar";
import { SavingsGoalDialog } from "components/savings/goal-dialog";
import { CAPTURE_PARAM, CapturedProduct, parseCapture } from "lib/product-capture";
import { SavingsOperationDialog } from "components/savings/operation-dialog";
import { SortableGoals } from "components/savings/sortable-goals";
import { StatCard } from "components/stat-card";
import { Button } from "components/ui/button";
import { Input } from "components/ui/input";
import { Label } from "components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "components/ui/select";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "components/ui/dialog";
import { Section, StatGrid } from "components/wrappers/section";
import { PageHeader, PageShell } from "components/wrappers/page-header";
import { CURRENCY } from "constants/index";
import { formatCurrency } from "lib/utils";
import { toMoneyInput } from "lib/money";
import { AnimatedMoney } from "components/animated-number";
import { convertSavingsCurrency, getSavingsBalance, getSavingsNativeBalance } from "lib/savings";
import { getCurrencySymbol } from "lib/currency";
import { GetDataProvider } from "providers/get-data";
import { PrivateProvider } from "providers/auth";
import useBankStore from "store/bank";
import useStore from "store/general";
import { ClosedGoals } from "components/savings/closed-goals";
import { PurchasePaymentSource, SavingsGoal, SavingsOperationType, SavingsStorage } from "types/transactions";

type DeleteTarget =
    | {
          kind: "goal";
          id: string;
          label: string;
          currency: CURRENCY;
          targetAmount: number;
      }
    | {
          kind: "operation";
          id: string;
          label: string;
          linkedToBalance?: boolean;
      }
    | null;

type GoalDeletionMode = "delete-only" | "purchased";

type PurchaseDeductionDraft = {
    id: string;
    storage: PurchasePaymentSource;
    currency: CURRENCY;
    amount: string;
};

const SAVINGS_CURRENCIES = [CURRENCY.UAH, CURRENCY.USD, CURRENCY.EUR] as const;

const isSavingsSource = (source: PurchasePaymentSource): source is SavingsStorage =>
    source === SavingsStorage.CARD || source === SavingsStorage.CASH;

const SavingsPage = () => {
    const t = useTranslations("savings");
    const store = useStore();
    const bank = useBankStore();
    const { mutateAsync: deleteGoal, isPending: deletingGoal } = useDeleteSavingsGoal();
    const { mutateAsync: deleteOperation, isPending: deletingOperation } = useDeleteSavingsOperation();

    const [capture, setCapture] = useState<CapturedProduct | null>(() =>
        typeof window === "undefined"
            ? null
            : parseCapture(new URLSearchParams(window.location.search).get(CAPTURE_PARAM)),
    );
    const [goalDialogOpen, setGoalDialogOpen] = useState(() => capture !== null);
    const [operationDialogOpen, setOperationDialogOpen] = useState(false);
    const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
    const [goalDeletionMode, setGoalDeletionMode] = useState<GoalDeletionMode>("delete-only");
    const [purchaseDeductions, setPurchaseDeductions] = useState<PurchaseDeductionDraft[]>([]);
    const [finalPrice, setFinalPrice] = useState("");
    const [finalCurrency, setFinalCurrency] = useState<CURRENCY>(CURRENCY.UAH);
    const [deductionsEdited, setDeductionsEdited] = useState(false);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (!params.has(CAPTURE_PARAM)) return;

        params.delete(CAPTURE_PARAM);
        const rest = params.toString();
        window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}`);
    }, []);

    const usdToUah = bank.usd?.rateBuy ?? 0;
    const eurToUah = bank.eur?.rateBuy ?? 0;
    const rates = useMemo(() => ({ usdToUah, eurToUah }), [eurToUah, usdToUah]);

    const summary = useMemo(() => {
        return {
            saved: getSavingsBalance(store.savingsOperations, store.userCurrency, rates),
            cash: getSavingsBalance(store.savingsOperations, store.userCurrency, rates, SavingsStorage.CASH),
            card: getSavingsBalance(store.savingsOperations, store.userCurrency, rates, SavingsStorage.CARD),
        };
    }, [rates, store.savingsOperations, store.userCurrency]);

    const nativeSummary = useMemo(() => {
        const byStorage = (storage?: SavingsStorage) =>
            Object.fromEntries(
                SAVINGS_CURRENCIES.map((currency) => [
                    currency,
                    getSavingsNativeBalance(store.savingsOperations, currency, storage),
                ]),
            ) as Record<CURRENCY, number>;

        return {
            saved: byStorage(),
            card: byStorage(SavingsStorage.CARD),
            cash: byStorage(SavingsStorage.CASH),
        };
    }, [store.savingsOperations]);

    const goalsSummary = useMemo(() => {
        const native = Object.fromEntries(SAVINGS_CURRENCIES.map((currency) => [currency, 0])) as Record<
            CURRENCY,
            number
        >;
        let total: number | null = 0;

        store.savingsGoals.forEach((goal) => {
            native[goal.currency] += goal.targetAmount;
            const converted = convertSavingsCurrency(goal.targetAmount, goal.currency, store.userCurrency, rates);
            total = converted === null || total === null ? null : total + converted;
        });

        return { native, total: total as number | null };
    }, [rates, store.savingsGoals, store.userCurrency]);

    const goalsHintText = () => {
        const count = t("goalsCount", { count: store.savingsGoals.length });
        if (goalsSummary.total === null || summary.saved === null) return count;
        const missing = Math.max(goalsSummary.total - summary.saved, 0);
        const status =
            missing > 0
                ? `${t("remaining")}: ${formatCurrency(missing)} ${getCurrencySymbol(store.userCurrency)}`
                : t("canAfford");
        return `${count} · ${status}`;
    };

    const nativeMoney = (value: number, currency: CURRENCY) =>
        `${formatCurrency(value)} ${getCurrencySymbol(currency)}`;
    const currencyBreakdown = (balances: Record<CURRENCY, number>) => (
        <div className="border-rule mt-3 border-t pt-2.5">
            <p className="label mb-1.5">{t("actualByCurrency")}</p>
            <div className="space-y-1">
                {SAVINGS_CURRENCIES.filter((currency) => balances[currency] > 0 || currency === store.userCurrency).map(
                    (currency) => (
                        <div key={currency} className="flex items-baseline justify-between gap-3">
                            <p className="label">{currency}</p>
                            <p className="text-ink min-w-0 truncate font-mono text-xs font-semibold tabular-nums">
                                {nativeMoney(Math.max(balances[currency], 0), currency)}
                            </p>
                        </div>
                    ),
                )}
            </div>
        </div>
    );
    const hasConvertedCurrencies = (balances: Record<CURRENCY, number>) =>
        SAVINGS_CURRENCIES.some(
            (currency) => currency !== store.userCurrency && Math.abs(balances[currency]) > Number.EPSILON,
        );
    const summaryValue = (value: number | null, balances: Record<CURRENCY, number>) =>
        value === null ? (
            t("ratesUnavailable")
        ) : (
            <AnimatedMoney
                value={value}
                symbol={getCurrencySymbol(store.userCurrency)}
                prefix={hasConvertedCurrencies(balances) ? "≈ " : undefined}
            />
        );
    const summaryDetails = (hint: string, balances: Record<CURRENCY, number>) => (
        <>
            <p>{hint}</p>
            {currencyBreakdown(balances)}
        </>
    );

    const recentOperations = [...store.savingsOperations]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 10);

    const openNewGoal = () => {
        setCapture(null);
        setEditingGoal(null);
        setGoalDialogOpen(true);
    };

    const openEditGoal = (goal: SavingsGoal) => {
        setCapture(null);
        setEditingGoal(goal);
        setGoalDialogOpen(true);
    };

    const openOperation = () => setOperationDialogOpen(true);

    const openGoalDelete = (goal: SavingsGoal) => {
        const preferredStorage =
            nativeSummary.card[goal.currency] >= goal.targetAmount ||
            nativeSummary.card[goal.currency] >= nativeSummary.cash[goal.currency]
                ? SavingsStorage.CARD
                : SavingsStorage.CASH;
        setGoalDeletionMode("delete-only");
        setPurchaseDeductions([
            {
                id: crypto.randomUUID(),
                storage: preferredStorage,
                currency: goal.currency,
                amount: "",
            },
        ]);
        setFinalPrice("");
        setFinalCurrency(goal.currency);
        setDeductionsEdited(false);
        setDeleteTarget({
            kind: "goal",
            id: goal.id,
            label: goal.name,
            currency: goal.currency,
            targetAmount: goal.targetAmount,
        });
    };

    const closeDeleteDialog = () => {
        setDeleteTarget(null);
        setGoalDeletionMode("delete-only");
        setPurchaseDeductions([]);
    };

    const getPurchaseBalance = (deduction: Pick<PurchaseDeductionDraft, "storage" | "currency">) =>
        isSavingsSource(deduction.storage)
            ? nativeSummary[deduction.storage === SavingsStorage.CARD ? "card" : "cash"][deduction.currency]
            : Infinity;
    const getDeductionTotal = (deduction: PurchaseDeductionDraft) =>
        purchaseDeductions
            .filter((item) => item.storage === deduction.storage && item.currency === deduction.currency)
            .reduce((total, item) => total + (Number(item.amount) || 0), 0);
    const isDeductionInvalid = (deduction: PurchaseDeductionDraft) => {
        const amount = Number(deduction.amount);
        return !Number.isFinite(amount) || amount <= 0 || getDeductionTotal(deduction) > getPurchaseBalance(deduction);
    };
    const hasInvalidDeductionAmount = (deduction: PurchaseDeductionDraft) => {
        const amount = Number(deduction.amount);
        return !Number.isFinite(amount) || amount <= 0;
    };
    const finalPriceValue = Number(finalPrice);
    const finalPriceInvalid = !Number.isFinite(finalPriceValue) || finalPriceValue <= 0;
    const invalidPurchase =
        goalDeletionMode === "purchased" &&
        (finalPriceInvalid || purchaseDeductions.length === 0 || purchaseDeductions.some(isDeductionInvalid));
    const sourcesTotal = purchaseDeductions.reduce((total, item) => total + (Number(item.amount) || 0), 0);
    const sourcesMismatch =
        !finalPriceInvalid &&
        purchaseDeductions.every((item) => item.currency === finalCurrency) &&
        Math.abs(sourcesTotal - finalPriceValue) >= 0.01;

    const updateFinalPrice = (price: string, currency: CURRENCY) => {
        setFinalPrice(price);
        setFinalCurrency(currency);
        if (deductionsEdited || purchaseDeductions.length !== 1) return;
        setPurchaseDeductions((current) => current.map((item) => ({ ...item, amount: price, currency })));
    };

    const updateDeduction = (id: string, update: Partial<PurchaseDeductionDraft>) => {
        setDeductionsEdited(true);
        setPurchaseDeductions((current) =>
            current.map((deduction) => (deduction.id === id ? { ...deduction, ...update } : deduction)),
        );
    };

    const addPurchaseSource = () => {
        const combinations = [SavingsStorage.CARD, SavingsStorage.CASH].flatMap((storage) =>
            SAVINGS_CURRENCIES.map((currency) => ({ storage, currency })),
        );
        const unused = combinations.find(
            (combination) =>
                !purchaseDeductions.some(
                    (item) => item.storage === combination.storage && item.currency === combination.currency,
                ),
        );
        const fallbackCurrency = deleteTarget?.kind === "goal" ? deleteTarget.currency : CURRENCY.UAH;

        setPurchaseDeductions((current) => [
            ...current,
            {
                id: crypto.randomUUID(),
                storage: unused?.storage ?? SavingsStorage.CASH,
                currency: unused?.currency ?? fallbackCurrency,
                amount: "",
            },
        ]);
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;

        try {
            const fromSavings = purchaseDeductions.some((deduction) => isSavingsSource(deduction.storage));
            const response =
                deleteTarget.kind === "goal"
                    ? await deleteGoal({
                          id: deleteTarget.id,
                          data:
                              goalDeletionMode === "purchased"
                                  ? {
                                        purchasedWithSavings: true,
                                        deductions: purchaseDeductions.map((deduction) => ({
                                            storage: deduction.storage,
                                            currency: deduction.currency,
                                            amount: Number(deduction.amount),
                                        })),
                                        finalPrice: finalPriceValue,
                                        finalCurrency,
                                        date: new Date().toISOString(),
                                    }
                                  : { purchasedWithSavings: false },
                      })
                    : await deleteOperation(deleteTarget.id);
            store.setSavingsGoals(response.updatedGoals);
            store.setSavingsOperations(response.updatedOperations);
            if ("updatedClosedGoals" in response && response.updatedClosedGoals)
                store.setClosedGoals(response.updatedClosedGoals);
            if (response.updatedTransactions) store.setTransactions(response.updatedTransactions);
            store.applyServerUpdate(response);
            toast.success(
                deleteTarget.kind === "goal" && goalDeletionMode === "purchased"
                    ? t(fromSavings ? "goalPurchased" : "goalPurchasedOutside")
                    : deleteTarget.kind === "goal"
                      ? t("goalDeleted")
                      : t("operationDeleted"),
            );
            closeDeleteDialog();
        } catch {}
    };

    const deletePending = deletingGoal || deletingOperation;

    return (
        <GetDataProvider>
            <PrivateProvider>
                <Navbar />

                <PageShell>
                    <PageHeader
                        title={t("title")}
                        subtitle={t("subtitle")}
                        actions={
                            <Button variant="accent" onClick={() => openOperation()}>
                                <ArrowDownToLine />
                                {t("addOperation")}
                            </Button>
                        }
                    />

                    <StatGrid
                        className={
                            store.savingsGoals.length
                                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                                : "grid-cols-1 sm:grid-cols-3"
                        }
                    >
                        <StatCard
                            label={t("saved")}
                            value={summaryValue(summary.saved, nativeSummary.saved)}
                            amount={summary.saved ?? undefined}
                            secondary={summaryDetails(t("sharedPoolHint"), nativeSummary.saved)}
                            hint={t("equivalentIn", { currency: store.userCurrency.toUpperCase() })}
                        />
                        <StatCard
                            label={t("card")}
                            value={summaryValue(summary.card, nativeSummary.card)}
                            amount={summary.card ?? undefined}
                            secondary={summaryDetails(t("bankHint"), nativeSummary.card)}
                        />
                        <StatCard
                            label={t("cash")}
                            value={summaryValue(summary.cash, nativeSummary.cash)}
                            amount={summary.cash ?? undefined}
                            secondary={summaryDetails(t("cashHint"), nativeSummary.cash)}
                        />
                        {store.savingsGoals.length > 0 && (
                            <StatCard
                                label={t("goalsTotal")}
                                value={summaryValue(goalsSummary.total, goalsSummary.native)}
                                amount={goalsSummary.total ?? undefined}
                                secondary={summaryDetails(goalsHintText(), goalsSummary.native)}
                            />
                        )}
                    </StatGrid>

                    <Section
                        title={t("goals")}
                        description={store.savingsGoals.length > 1 ? t("goalsHint") : undefined}
                        actions={
                            <Button variant="outline" size="sm" onClick={openNewGoal}>
                                <Plus />
                                {t("newGoal")}
                            </Button>
                        }
                    >
                        {store.savingsGoals.length === 0 ? (
                            <div className="border-rule flex flex-col items-center rounded-2xl border border-dashed px-6 py-14 text-center">
                                <Target className="text-accent mb-4 size-6" strokeWidth={1.5} />
                                <h2 className="font-display text-lg font-medium">{t("emptyGoalsTitle")}</h2>
                                <p className="text-ink-faint mt-1 max-w-md text-sm">{t("emptyGoalsHint")}</p>
                                <Button className="mt-5" onClick={openNewGoal}>
                                    <Plus />
                                    {t("createFirstGoal")}
                                </Button>
                            </div>
                        ) : (
                            <SortableGoals
                                goals={store.savingsGoals}
                                operations={store.savingsOperations}
                                rates={rates}
                                displayCurrency={bank.currency as CURRENCY}
                                onEdit={openEditGoal}
                                onDelete={openGoalDelete}
                            />
                        )}
                    </Section>

                    {store.closedGoals.length > 0 && (
                        <Section title={t("closedGoals")} description={t("closedGoalsHint")}>
                            <ClosedGoals closedGoals={store.closedGoals} />
                        </Section>
                    )}

                    <Section title={t("recentActivity")}>
                        {recentOperations.length === 0 ? (
                            <div className="border-rule rounded-2xl border border-dashed px-5 py-10 text-center">
                                <p className="font-medium">{t("noOperations")}</p>
                                <p className="text-ink-faint mt-1 text-sm">{t("noOperationsHint")}</p>
                            </div>
                        ) : (
                            <ul className="border-rule border-t">
                                {recentOperations.map((operation) => {
                                    const isDeposit = operation.type === SavingsOperationType.DEPOSIT;
                                    const isWithdrawal = operation.type === SavingsOperationType.WITHDRAWAL;
                                    const Icon = isDeposit
                                        ? ArrowDownToLine
                                        : isWithdrawal
                                          ? ArrowUpFromLine
                                          : ArrowLeftRight;

                                    return (
                                        <li
                                            key={operation.id}
                                            className="border-rule flex items-center gap-3 border-b py-3"
                                        >
                                            <span
                                                className="hue-tile size-10"
                                                style={
                                                    {
                                                        "--hue": isDeposit ? "var(--hue-teal)" : "var(--hue-slate)",
                                                    } as React.CSSProperties
                                                }
                                            >
                                                <Icon className="size-4" />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-medium">
                                                    {operation.note || t(operation.type)}
                                                </p>
                                                <p className="text-ink-faint mt-0.5 text-xs">
                                                    {t("sharedSavings")} · {t(operation.storage)}
                                                    {operation.destinationStorage
                                                        ? ` → ${t(operation.destinationStorage)}`
                                                        : ""}{" "}
                                                    {operation.type !== SavingsOperationType.TRANSFER
                                                        ? ` · ${t(
                                                              operation.linkedTransactionId
                                                                  ? "mainBalanceLinked"
                                                                  : "outsideBalanceLinked",
                                                          )}`
                                                        : ""}{" "}
                                                    · {dayjs(operation.date).format("DD.MM.YYYY")}
                                                </p>
                                            </div>
                                            <span
                                                className={twMerge(
                                                    "shrink-0 font-mono text-sm tabular-nums",
                                                    isDeposit && "text-good",
                                                )}
                                            >
                                                {isDeposit ? "+" : isWithdrawal ? "-" : ""}
                                                {nativeMoney(operation.amount, operation.currency)}
                                            </span>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={t("delete")}
                                                className="text-ink-faint hover:bg-signal-wash hover:text-signal"
                                                onClick={() =>
                                                    setDeleteTarget({
                                                        kind: "operation",
                                                        id: operation.id,
                                                        label: operation.note || t(operation.type),
                                                        linkedToBalance: Boolean(operation.linkedTransactionId),
                                                    })
                                                }
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Section>
                </PageShell>

                <SavingsGoalDialog
                    open={goalDialogOpen}
                    goal={editingGoal}
                    capture={capture}
                    onOpenChange={(open) => {
                        setGoalDialogOpen(open);
                        if (!open) setCapture(null);
                    }}
                />
                <SavingsOperationDialog open={operationDialogOpen} onOpenChange={setOperationDialogOpen} />

                <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && closeDeleteDialog()}>
                    <DialogContent className="sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>{t("deleteTitle")}</DialogTitle>
                            <DialogDescription>
                                {deleteTarget?.kind === "goal"
                                    ? t("deleteGoalWarning", { name: deleteTarget.label })
                                    : t(
                                          deleteTarget?.linkedToBalance
                                              ? "deleteOperationWarning"
                                              : "deleteExternalOperationWarning",
                                      )}
                            </DialogDescription>
                        </DialogHeader>
                        {deleteTarget?.kind === "goal" && (
                            <div className="space-y-4">
                                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
                                    {(["delete-only", "purchased"] as const).map((mode) => (
                                        <button
                                            key={mode}
                                            type="button"
                                            role="radio"
                                            aria-checked={goalDeletionMode === mode}
                                            onClick={() => setGoalDeletionMode(mode)}
                                            className={twMerge(
                                                "rounded-xl border p-3 text-left transition-colors",
                                                goalDeletionMode === mode
                                                    ? "border-accent bg-accent-wash"
                                                    : "border-rule hover:border-rule-strong",
                                            )}
                                        >
                                            <span className="block text-sm font-semibold">
                                                {t(mode === "purchased" ? "purchasedWithSavings" : "deleteOnly")}
                                            </span>
                                            <span className="text-ink-faint mt-1 block text-xs">
                                                {t(
                                                    mode === "purchased"
                                                        ? "purchasedWithSavingsHint"
                                                        : "deleteOnlyHint",
                                                )}
                                            </span>
                                        </button>
                                    ))}
                                </div>

                                {goalDeletionMode === "purchased" && (
                                    <div className="border-rule space-y-3 border p-3.5 rounded-xl">
                                        <div className="grid items-end gap-2 sm:grid-cols-4">
                                            <div className="space-y-1.5 sm:col-span-2">
                                                <Label htmlFor="goal-final-price">{t("finalPrice")}</Label>
                                                <Input
                                                    id="goal-final-price"
                                                    inputMode="decimal"
                                                    autoFocus
                                                    value={finalPrice}
                                                    placeholder={toMoneyInput(deleteTarget.targetAmount)}
                                                    aria-invalid={finalPriceInvalid && finalPrice !== ""}
                                                    onChange={(event) => {
                                                        const value = event.target.value.replace(",", ".");
                                                        if (value === "" || /^(0|[1-9]\d*)(\.\d{0,2})?$/.test(value)) {
                                                            updateFinalPrice(value, finalCurrency);
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>{t("purchaseCurrency")}</Label>
                                                <Select
                                                    value={finalCurrency}
                                                    onValueChange={(value: CURRENCY) =>
                                                        updateFinalPrice(finalPrice, value)
                                                    }
                                                >
                                                    <SelectTrigger className="w-full uppercase">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {SAVINGS_CURRENCIES.map((currency) => (
                                                            <SelectItem key={currency} value={currency}>
                                                                {currency.toUpperCase()}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                        <p
                                            className={twMerge(
                                                "-mt-1 text-xs",
                                                finalPriceInvalid ? "text-signal" : "text-ink-faint",
                                            )}
                                        >
                                            {finalPriceInvalid ? t("enterFinalPrice") : t("finalPriceHint")}
                                        </p>
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <p className="text-sm font-semibold">{t("purchaseBreakdown")}</p>
                                                <p className="text-ink-faint mt-0.5 text-xs">
                                                    {t("purchaseGoalAmount", {
                                                        amount: nativeMoney(
                                                            deleteTarget.targetAmount,
                                                            deleteTarget.currency,
                                                        ),
                                                    })}
                                                </p>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                className="whitespace-nowrap"
                                                onClick={addPurchaseSource}
                                            >
                                                <Plus />
                                                {t("addPurchaseSource")}
                                            </Button>
                                        </div>

                                        <div className="space-y-2.5">
                                            {purchaseDeductions.map((deduction, index) => {
                                                const deductionInvalid = isDeductionInvalid(deduction);
                                                const available = Math.max(getPurchaseBalance(deduction), 0);

                                                return (
                                                    <div
                                                        key={deduction.id}
                                                        className="border-rule border p-3 rounded-xl"
                                                    >
                                                        <div className="grid items-end gap-2 sm:grid-cols-4">
                                                            <div className="space-y-1.5">
                                                                <Label>{t("purchaseSource")}</Label>
                                                                <Select
                                                                    value={deduction.storage}
                                                                    onValueChange={(value: PurchasePaymentSource) =>
                                                                        updateDeduction(deduction.id, {
                                                                            storage: value,
                                                                        })
                                                                    }
                                                                >
                                                                    <SelectTrigger className="w-full">
                                                                        <SelectValue />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        <SelectItem value={SavingsStorage.CARD}>
                                                                            {t("card")}
                                                                        </SelectItem>
                                                                        <SelectItem value={SavingsStorage.CASH}>
                                                                            {t("cash")}
                                                                        </SelectItem>
                                                                        <SelectItem value="credit">
                                                                            {t("sourceCredit")}
                                                                        </SelectItem>
                                                                        <SelectItem value="other">
                                                                            {t("sourceOther")}
                                                                        </SelectItem>
                                                                    </SelectContent>
                                                                </Select>
                                                            </div>
                                                            <div className="space-y-1.5">
                                                                <Label>{t("purchaseCurrency")}</Label>
                                                                <Select
                                                                    value={deduction.currency}
                                                                    onValueChange={(value: CURRENCY) =>
                                                                        updateDeduction(deduction.id, {
                                                                            currency: value,
                                                                        })
                                                                    }
                                                                >
                                                                    <SelectTrigger className="w-full uppercase">
                                                                        <SelectValue />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        {SAVINGS_CURRENCIES.map((currency) => (
                                                                            <SelectItem key={currency} value={currency}>
                                                                                {currency.toUpperCase()}
                                                                            </SelectItem>
                                                                        ))}
                                                                    </SelectContent>
                                                                </Select>
                                                            </div>
                                                            <div className="space-y-1.5">
                                                                <Label htmlFor={`goal-purchase-amount-${deduction.id}`}>
                                                                    {t("purchaseAmount")}
                                                                </Label>
                                                                <Input
                                                                    id={`goal-purchase-amount-${deduction.id}`}
                                                                    inputMode="decimal"
                                                                    value={deduction.amount}
                                                                    aria-invalid={deductionInvalid}
                                                                    onChange={(event) => {
                                                                        const value = event.target.value.replace(
                                                                            ",",
                                                                            ".",
                                                                        );
                                                                        if (
                                                                            value === "" ||
                                                                            /^(0|[1-9]\d*)(\.\d{0,2})?$/.test(value)
                                                                        ) {
                                                                            updateDeduction(deduction.id, {
                                                                                amount: value,
                                                                            });
                                                                        }
                                                                    }}
                                                                />
                                                            </div>
                                                            {purchaseDeductions.length > 1 && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={t("removePurchaseSource")}
                                                                    className="text-ink-faint hover:text-signal"
                                                                    onClick={() =>
                                                                        setPurchaseDeductions((current) =>
                                                                            current.filter(
                                                                                (item) => item.id !== deduction.id,
                                                                            ),
                                                                        )
                                                                    }
                                                                >
                                                                    <X />
                                                                </Button>
                                                            )}
                                                        </div>
                                                        <p
                                                            className={twMerge(
                                                                "mt-2 text-xs",
                                                                deductionInvalid ? "text-signal" : "text-ink-faint",
                                                            )}
                                                        >
                                                            {hasInvalidDeductionAmount(deduction)
                                                                ? t("enterPurchaseAmount")
                                                                : !isSavingsSource(deduction.storage)
                                                                  ? t("outsideSavingsHint")
                                                                  : deductionInvalid
                                                                    ? t("notEnoughForPurchase", {
                                                                          amount: nativeMoney(
                                                                              available,
                                                                              deduction.currency,
                                                                          ),
                                                                      })
                                                                    : t("availableForPurchase", {
                                                                          amount: nativeMoney(
                                                                              available,
                                                                              deduction.currency,
                                                                          ),
                                                                      })}
                                                        </p>
                                                        <span className="sr-only">
                                                            {t("purchaseSourceNumber", { number: index + 1 })}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        {sourcesMismatch && (
                                            <p className="text-ink-faint text-xs">
                                                {t("sourcesSum", { amount: nativeMoney(sourcesTotal, finalCurrency) })}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button variant="secondary">{t("cancel")}</Button>
                            </DialogClose>
                            <Button
                                variant="destructive"
                                disabled={deletePending || invalidPurchase}
                                onClick={confirmDelete}
                            >
                                {deleteTarget?.kind === "goal" && goalDeletionMode === "purchased"
                                    ? t("deleteAndDeduct")
                                    : t("delete")}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </PrivateProvider>
        </GetDataProvider>
    );
};

export default SavingsPage;
