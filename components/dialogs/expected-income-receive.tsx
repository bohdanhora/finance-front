"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { useSetExpectedIncomeReceived, useSetNewTransaction } from "api/main";
import { useCardTransfer } from "api/cards";
import { v4 as uuidv4 } from "uuid";
import { CURRENCY, TransactionEnum } from "constants/index";
import { SavingsStorage } from "types/transactions";
import { AllocationChoice, creditCardsToRepay, IncomeAllocation } from "components/income-allocation";
import { getCurrencySymbol } from "lib/currency";
import { formatCurrency, formatSignedCurrency, handleDecimalInputChange } from "lib/utils";
import { roundMoney, roundRate, toMoneyInput, toRateInput } from "lib/money";
import { currentForeignAmount, isForeignAmount } from "lib/foreign-amount";
import { getExchangeRate } from "lib/savings";
import { useExchangeRates } from "hooks/use-exchange-rates";
import useStore from "store/general";
import { ExpectedIncome } from "types/transactions";
import { Button } from "ui/button";
import { Checkbox } from "components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "ui/dialog";
import { Input } from "ui/input";
import { Label } from "ui/label";
import { CardSelect } from "components/cards/card-select";
import { defaultCardId, findCardById } from "lib/cards";

type Props = {
    income: ExpectedIncome | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export const ExpectedIncomeReceiveDialog = ({ income, open, onOpenChange }: Props) => {
    const t = useTranslations("expectedIncome.receive");
    const store = useStore();
    const { mutateAsync: setReceived, isPending } = useSetExpectedIncomeReceived();
    const [actualAmount, setActualAmount] = useState("");
    const [addToBalance, setAddToBalance] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [cardId, setCardId] = useState("");
    const tCards = useTranslations("cards");
    const [choice, setChoice] = useState<AllocationChoice>({ payOff: true, save: "" });
    const transfer = useCardTransfer();
    const { mutateAsync: addTransaction } = useSetNewTransaction();
    const [settling, setSettling] = useState(false);

    const rates = useExchangeRates();
    const isUndo = Boolean(income?.received);
    const symbol = getCurrencySymbol(store.userCurrency);
    const numericAmount = Number(actualAmount);
    const hasValidAmount = actualAmount.length > 0 && Number.isFinite(numericAmount) && numericAmount > 0;

    const syncKey = open && income ? `${income.id}:${rates.usdToUah}:${rates.eurToUah}` : "";
    const [syncedKey, setSyncedKey] = useState("");
    if (syncedKey !== syncKey) {
        setSyncedKey(syncKey);
        if (open && income) {
            setActualAmount(
                toMoneyInput(income.receivedAmount ?? currentForeignAmount(income, store.userCurrency, rates)),
            );
            setAddToBalance(true);
            setError(null);
            setCardId(findCardById(store.cards, income.cardId)?.id ?? defaultCardId(store.selectedCardId, store.cards));
            setChoice({ payOff: true, save: "" });
        }
    }

    const submit = async () => {
        if (!income) return;

        if (!isUndo && !hasValidAmount) {
            setError(t("invalidAmount"));
            return;
        }

        setError(null);
        try {
            const response = await setReceived({
                id: income.id,
                received: !isUndo,
                ...(!isUndo && { actualAmount: roundMoney(numericAmount), addToBalance, cardId: cardId || undefined }),
            });

            store.setExpectedIncomes(response.updatedItems);
            store.applyServerUpdate(response);
            store.setTransactions(response.updatedTransactions);

            if (!isUndo && addToBalance && cardId) await settle();

            toast.success(
                isUndo ? t("undoSuccess") : t("success", { amount: formatCurrency(numericAmount), currency: symbol }),
            );
            onOpenChange(false);
        } catch {}
    };

    const settle = async () => {
        setSettling(true);
        try {
            const cards = useStore.getState().cards;
            let left = Math.max(0, findCardById(cards, cardId)?.balance ?? 0);

            if (choice.payOff) {
                for (const card of creditCardsToRepay(cards, cardId)) {
                    const pay = roundMoney(Math.min(-card.balance, left));
                    if (pay <= 0) break;
                    await transfer.mutateAsync({
                        id: uuidv4(),
                        fromCardId: cardId,
                        toCardId: card.id,
                        amount: pay,
                        date: new Date().toISOString(),
                        description: t("payOffDescription"),
                    });
                    left = roundMoney(left - pay);
                }
            }

            const save = roundMoney(Math.min(Number(choice.save) || 0, left));
            if (save > 0) {
                const { userCurrency } = useStore.getState();
                const response = await addTransaction({
                    transactionType: TransactionEnum.EXPENSE,
                    id: uuidv4(),
                    value: save,
                    date: new Date(),
                    categorie: "savings",
                    description: t("saveDescription", { title: income?.title ?? "" }),
                    savingsStorage: SavingsStorage.CARD,
                    savingsCurrency: userCurrency as CURRENCY,
                    cardId,
                });
                store.applyServerUpdate(response);
                store.setTransactions(response.updatedItems);
                store.setSavingsOperations(response.updatedSavingsOperations);
            }
        } catch {
            toast.error(t("settleFailed"));
        } finally {
            setSettling(false);
        }
    };

    if (!income) return null;

    const receivedAmount = income.receivedAmount ?? income.amount;
    const foreign = isForeignAmount(income, store.userCurrency);
    const expectedAmount = currentForeignAmount(income, store.userCurrency, rates);
    const difference = hasValidAmount ? roundMoney(numericAmount - expectedAmount) : 0;
    const marketRate = foreign ? getExchangeRate(income.currency!, store.userCurrency, rates) : null;
    const actualRate = foreign && hasValidAmount ? roundRate(numericAmount / income.currencyAmount!) : null;
    const foreignSymbol = foreign ? getCurrencySymbol(income.currency!) : "";
    const payOffAmount = choice.payOff
        ? creditCardsToRepay(store.cards, cardId).reduce((total, card) => total + -card.balance, 0)
        : 0;
    const settledAmount = roundMoney(payOffAmount + (Number(choice.save) || 0));

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !isPending && !settling && onOpenChange(nextOpen)}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{isUndo ? t("undoTitle") : t("title", { title: income.title })}</DialogTitle>
                    <DialogDescription>
                        {isUndo
                            ? income.transactionId
                                ? t("undoDescription", { amount: formatCurrency(receivedAmount), currency: symbol })
                                : t("undoDescriptionNoBalance")
                            : t("description")}
                    </DialogDescription>
                </DialogHeader>

                {!isUndo && (
                    <div className="space-y-4">
                        <div className="border-rule flex items-center justify-between gap-4 border-y py-4">
                            <span className="text-ink-faint text-sm">{t("planned")}</span>
                            <span className="text-right">
                                <span className="block font-semibold tabular-nums">
                                    {foreign
                                        ? `${formatCurrency(income.currencyAmount!)} ${foreignSymbol}`
                                        : `${formatCurrency(income.amount)} ${symbol}`}
                                </span>
                                {foreign && (
                                    <span className="text-ink-faint block font-mono text-2xs tabular-nums">
                                        ≈ {formatCurrency(expectedAmount)} {symbol}
                                        {marketRate !== null &&
                                            ` · 1 ${foreignSymbol} = ${toRateInput(marketRate)} ${symbol}`}
                                    </span>
                                )}
                            </span>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-3">
                                <Label htmlFor={"expected-income-" + income.id}>{t("actualAmount")}</Label>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-auto px-2 py-1 text-xs"
                                    onClick={() => {
                                        setActualAmount(toMoneyInput(expectedAmount));
                                        setError(null);
                                    }}
                                >
                                    {t("usePlanned")}
                                </Button>
                            </div>
                            <div className="relative">
                                <Input
                                    id={"expected-income-" + income.id}
                                    value={actualAmount}
                                    inputMode="decimal"
                                    autoFocus
                                    aria-invalid={Boolean(error)}
                                    className="pr-12 text-lg font-medium tabular-nums"
                                    onChange={handleDecimalInputChange((value) => {
                                        setActualAmount(String(value));
                                        setError(null);
                                    })}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                            event.preventDefault();
                                            void submit();
                                        }
                                    }}
                                />
                                <span className="text-ink-faint pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                                    {symbol}
                                </span>
                            </div>
                            {foreign && (
                                <p className="text-ink-faint text-xs">{t("foreignHint", { currency: symbol })}</p>
                            )}
                            {error && <p className="text-signal text-sm">{error}</p>}
                        </div>

                        <label className="border-rule flex cursor-pointer items-start gap-3 border p-3 rounded-xl">
                            <Checkbox
                                checked={addToBalance}
                                onCheckedChange={(checked) => setAddToBalance(checked === true)}
                                className="mt-0.5"
                            />
                            <span className="space-y-1">
                                <span className="block text-sm font-medium">{t("addToBalance")}</span>
                                <span className="text-ink-faint block text-xs">{t("addToBalanceHint")}</span>
                            </span>
                        </label>

                        {addToBalance && (
                            <CardSelect
                                id="income-receive-card"
                                label={tCards("toCard")}
                                value={cardId}
                                onChange={setCardId}
                            />
                        )}

                        {addToBalance && hasValidAmount && (
                            <IncomeAllocation
                                income={income}
                                amount={numericAmount}
                                cardId={cardId}
                                symbol={symbol}
                                choice={choice}
                                onChange={setChoice}
                            />
                        )}

                        {hasValidAmount && (
                            <div className="space-y-1 text-sm">
                                {actualRate !== null && (
                                    <p className="text-ink-muted tabular-nums">
                                        {t("actualRate", {
                                            from: foreignSymbol,
                                            rate: toRateInput(actualRate),
                                            currency: symbol,
                                        })}
                                    </p>
                                )}
                                {difference < 0 && (
                                    <p className="text-signal">
                                        {t("lessThanPlanned", {
                                            amount: formatCurrency(Math.abs(difference)),
                                            currency: symbol,
                                        })}
                                    </p>
                                )}
                                {difference > 0 && (
                                    <p className="text-good">
                                        {t("moreThanPlanned", { amount: formatCurrency(difference), currency: symbol })}
                                    </p>
                                )}
                                {addToBalance && (
                                    <p className="text-ink-faint">
                                        {t("balanceAfter", {
                                            amount: formatSignedCurrency(
                                                roundMoney(
                                                    (findCardById(store.cards, cardId)?.balance ?? store.totalAmount) +
                                                        numericAmount -
                                                        settledAmount,
                                                ),
                                            ),
                                            currency: symbol,
                                        })}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                )}

                <DialogFooter className="flex-row">
                    <Button
                        type="button"
                        variant="secondary"
                        className="flex-1 sm:flex-none"
                        disabled={isPending || settling}
                        onClick={() => onOpenChange(false)}
                    >
                        {t("cancel")}
                    </Button>
                    <Button
                        type="button"
                        variant={isUndo ? "destructive" : "default"}
                        className="flex-1 sm:flex-none"
                        disabled={isPending || settling}
                        onClick={() => void submit()}
                    >
                        {isPending || settling ? t("saving") : isUndo ? t("undoConfirm") : t("confirm")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
