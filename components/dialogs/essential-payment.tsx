"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { useSetCheckedEssential } from "api/main";
import { EssentialsType } from "constants/index";
import { getCurrencySymbol } from "lib/currency";
import { formatCurrency, formatSignedCurrency, handleDecimalInputChange } from "lib/utils";
import { roundMoney, toMoneyInput, toRateInput } from "lib/money";
import { useExchangeRates } from "hooks/use-exchange-rates";
import { currentForeignAmount, isForeignAmount } from "lib/foreign-amount";
import { getExchangeRate } from "lib/savings";
import { keepsOperationOnUndo } from "lib/essential-link";
import useStore from "store/general";
import { EssentialType } from "types/transactions";
import { Button } from "ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "ui/dialog";
import { Input } from "ui/input";
import { Label } from "ui/label";
import { CardSelect } from "components/cards/card-select";
import { defaultCardId, findCardById, spendableOnCard } from "lib/cards";

type Props = {
    essential: EssentialType | null;
    type: EssentialsType.THIS_MONTH | EssentialsType.NEXT_MONTH;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export const EssentialPaymentDialog = ({ essential, type, open, onOpenChange }: Props) => {
    const t = useTranslations("dialogs.essentials.payment");
    const store = useStore();
    const { mutateAsync: setCheckedEssential, isPending } = useSetCheckedEssential();
    const [actualAmount, setActualAmount] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [cardId, setCardId] = useState("");
    const tCards = useTranslations("cards");

    const rates = useExchangeRates("sell");
    const isUndo = Boolean(essential?.checked);
    const keepsOperation = isUndo && essential !== null && keepsOperationOnUndo(essential, store.transactions);
    const cardBalance = spendableOnCard(store.cards, cardId, store.totalAmount);
    const symbol = getCurrencySymbol(store.userCurrency);
    const numericAmount = Number(actualAmount);
    const hasValidAmount = actualAmount.length > 0 && Number.isFinite(numericAmount) && numericAmount > 0;
    const plannedAmount = essential ? currentForeignAmount(essential, store.userCurrency, rates) : 0;
    const difference = useMemo(
        () => (essential && hasValidAmount ? roundMoney(plannedAmount - numericAmount) : 0),
        [essential, hasValidAmount, numericAmount, plannedAmount],
    );

    const syncKey = open && essential ? `${essential.id}:${rates.usdToUah}:${rates.eurToUah}` : "";
    const [syncedKey, setSyncedKey] = useState("");
    if (syncedKey !== syncKey) {
        setSyncedKey(syncKey);
        if (open && essential) {
            setActualAmount(
                toMoneyInput(essential.paidAmount ?? currentForeignAmount(essential, store.userCurrency, rates)),
            );
            setError(null);
            setCardId(defaultCardId(store.selectedCardId, store.cards));
        }
    }

    const submit = async () => {
        if (!essential) return;

        if (!isUndo && !hasValidAmount) {
            setError(t("invalidAmount"));
            return;
        }
        if (!isUndo && numericAmount > cardBalance) {
            setError(t("notEnoughFunds"));
            return;
        }

        setError(null);
        try {
            const response = await setCheckedEssential({
                type,
                item: {
                    id: essential.id,
                    checked: !isUndo,
                    ...(!isUndo && { actualAmount: roundMoney(numericAmount), cardId: cardId || undefined }),
                },
            });

            if (type === EssentialsType.NEXT_MONTH) store.setNextMonthEssentialsArray(response.updatedItems);
            else store.setEssentialsArray(response.updatedItems);
            store.applyServerUpdate(response);
            store.setTransactions(response.updatedTransactions);

            const changedAmount = isUndo ? (essential.paidAmount ?? essential.amount) : numericAmount;
            toast.success(
                t(keepsOperation ? "undoLinkedSuccess" : isUndo ? "undoSuccess" : "success", {
                    amount: formatCurrency(changedAmount),
                    currency: symbol,
                }),
            );
            onOpenChange(false);
        } catch (requestError) {
            console.error(requestError);
        }
    };

    if (!essential) return null;

    const paidAmount = essential.paidAmount ?? essential.amount;
    const foreign = isForeignAmount(essential, store.userCurrency);
    const foreignSymbol = foreign ? getCurrencySymbol(essential.currency!) : "";
    const marketRate = foreign ? getExchangeRate(essential.currency!, store.userCurrency, rates) : null;
    const currentBalance = findCardById(store.cards, cardId)?.balance ?? store.totalAmount;
    const balanceAfterPayment = roundMoney(currentBalance - (hasValidAmount ? numericAmount : 0));

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{isUndo ? t("undoTitle") : t("title", { title: essential.title })}</DialogTitle>
                    <DialogDescription>
                        {isUndo
                            ? t(keepsOperation ? "undoLinkedDescription" : "undoDescription", {
                                  amount: formatCurrency(paidAmount),
                                  currency: symbol,
                              })
                            : t("description")}
                    </DialogDescription>
                </DialogHeader>

                {keepsOperation ? null : isUndo ? (
                    <div className="border-rule border-y py-4">
                        <p className="text-ink-faint text-xs font-medium tracking-wide uppercase">
                            {t("returnToBalance")}
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">
                            +{formatCurrency(paidAmount)} {symbol}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <CardSelect
                            id="essential-card"
                            label={tCards("fromCard")}
                            value={cardId}
                            onChange={(value) => {
                                setCardId(value);
                                setError(null);
                            }}
                        />
                        <div className="border-rule flex items-center justify-between gap-4 border-y py-4">
                            <span className="text-ink-faint text-sm">{t("planned")}</span>
                            <span className="text-right">
                                <span className="block font-semibold tabular-nums">
                                    {foreign
                                        ? `${formatCurrency(essential.currencyAmount!)} ${foreignSymbol}`
                                        : `${formatCurrency(essential.amount)} ${symbol}`}
                                </span>
                                {foreign && (
                                    <span className="text-ink-faint block font-mono text-2xs tabular-nums">
                                        ≈ {formatCurrency(plannedAmount)} {symbol}
                                        {marketRate !== null &&
                                            ` · 1 ${foreignSymbol} = ${toRateInput(marketRate)} ${symbol}`}
                                    </span>
                                )}
                            </span>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-3">
                                <Label htmlFor={"essential-payment-" + essential.id}>{t("actualAmount")}</Label>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-auto px-2 py-1 text-xs"
                                    onClick={() => {
                                        setActualAmount(toMoneyInput(plannedAmount));
                                        setError(null);
                                    }}
                                >
                                    {t("usePlanned")}
                                </Button>
                            </div>
                            <div className="relative">
                                <Input
                                    id={"essential-payment-" + essential.id}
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

                        {hasValidAmount && (
                            <div className="space-y-1 text-sm">
                                {difference > 0 && (
                                    <p className="text-good">
                                        {t("saved", { amount: formatCurrency(difference), currency: symbol })}
                                    </p>
                                )}
                                {difference < 0 && (
                                    <p className="text-signal">
                                        {t("overPlan", {
                                            amount: formatCurrency(Math.abs(difference)),
                                            currency: symbol,
                                        })}
                                    </p>
                                )}
                                {difference === 0 && <p className="text-ink-faint">{t("matchesPlan")}</p>}
                                <p className="text-ink-faint">
                                    {t("balanceAfter", {
                                        amount: formatSignedCurrency(balanceAfterPayment),
                                        currency: symbol,
                                    })}
                                </p>
                            </div>
                        )}
                    </div>
                )}

                <DialogFooter className="flex-row">
                    <Button
                        type="button"
                        variant="secondary"
                        className="flex-1 sm:flex-none"
                        disabled={isPending}
                        onClick={() => onOpenChange(false)}
                    >
                        {t("cancel")}
                    </Button>
                    <Button
                        type="button"
                        variant={isUndo ? "destructive" : "default"}
                        className="flex-1 sm:flex-none"
                        disabled={isPending}
                        onClick={() => void submit()}
                    >
                        {isPending ? t("saving") : isUndo ? t("undoConfirm") : t("confirm")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
