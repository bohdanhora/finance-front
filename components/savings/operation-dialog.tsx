"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

import { useAddSavingsOperation } from "api/main";
import { CURRENCY } from "constants/index";
import useStore from "store/general";
import useBankStore from "store/bank";
import { SavingsOperation, SavingsOperationType, SavingsStorage } from "types/transactions";
import { Button } from "components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "components/ui/form";
import { Input } from "components/ui/input";
import { DatePicker } from "components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "components/ui/select";
import { Textarea } from "components/ui/textarea";
import { convertSavingsCurrency, getSavingsNativeBalance } from "lib/savings";
import { formatCurrency, handleDecimalInputChange } from "lib/utils";
import { roundMoney } from "lib/money";
import { getCurrencySymbol } from "lib/currency";
import { ValidationMessages, useValidationMessages } from "lib/validation";
import { defaultCardId, spendableOnCard } from "lib/cards";
import { CardSwatch, useCardName } from "components/cards/card-face";

const getOperationSchema = (messages: ValidationMessages) =>
    z
        .object({
            type: z.nativeEnum(SavingsOperationType, messages.required),
            storage: z.nativeEnum(SavingsStorage, messages.storage),
            destinationStorage: z.nativeEnum(SavingsStorage, messages.storage),
            amount: z.string().refine((value) => Number(value) > 0, { message: messages.amount }),
            currency: z.nativeEnum(CURRENCY, messages.currency),
            affectsMainBalance: z.boolean(),
            date: z.string().min(1, messages.date),
            note: z.string().max(160, messages.note(160)),
        })
        .refine(
            (values) => values.type !== SavingsOperationType.TRANSFER || values.storage !== values.destinationStorage,
            { path: ["destinationStorage"], message: messages.sameStorage },
        );

type OperationFormValues = z.infer<ReturnType<typeof getOperationSchema>>;

const getEmptyValues = (currency: CURRENCY): OperationFormValues => ({
    type: SavingsOperationType.DEPOSIT,
    storage: SavingsStorage.CARD,
    destinationStorage: SavingsStorage.CASH,
    amount: "",
    currency,
    affectsMainBalance: true,
    date: dayjs().format("YYYY-MM-DD"),
    note: "",
});

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

const isFutureDay = (day: Date) => dayjs(day).isAfter(dayjs(), "day");
export const SavingsOperationDialog = ({ open, onOpenChange }: Props) => {
    const t = useTranslations("savings");
    const tNav = useTranslations("navbar");
    const userCurrency = useStore((state) => state.userCurrency);
    const setSavingsGoals = useStore((state) => state.setSavingsGoals);
    const setSavingsOperations = useStore((state) => state.setSavingsOperations);
    const store = useStore();
    const usdToUah = useBankStore((state) => state.usd?.rateBuy ?? 0);
    const eurToUah = useBankStore((state) => state.eur?.rateBuy ?? 0);
    const { mutateAsync: addOperation, isPending } = useAddSavingsOperation();
    const cardName = useCardName();
    const [cardId, setCardId] = useState("");
    const cardBalance = spendableOnCard(store.cards, cardId, store.totalAmount);

    const validationMessages = useValidationMessages();
    const operationSchema = useMemo(() => getOperationSchema(validationMessages), [validationMessages]);

    const form = useForm<OperationFormValues>({
        resolver: zodResolver(operationSchema),
        mode: "onChange",
        defaultValues: getEmptyValues(userCurrency),
    });

    const [operationId, setOperationId] = useState(() => uuidv4());
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        setWasOpen(open);
        if (open) {
            setOperationId(uuidv4());
            setCardId(defaultCardId(store.selectedCardId, store.cards));
        }
    }

    useEffect(() => {
        if (!open) return;
        form.reset(getEmptyValues(userCurrency));
    }, [form, open, userCurrency]);

    const type = useWatch({ control: form.control, name: "type" });
    const storage = useWatch({ control: form.control, name: "storage" });
    const destinationStorage = useWatch({ control: form.control, name: "destinationStorage" });
    const amount = Number(useWatch({ control: form.control, name: "amount" })) || 0;
    const currency = useWatch({ control: form.control, name: "currency" });
    const affectsMainBalance = useWatch({ control: form.control, name: "affectsMainBalance" });
    const rates = useMemo(() => ({ usdToUah, eurToUah }), [eurToUah, usdToUah]);
    const shouldAffectMainBalance = type !== SavingsOperationType.TRANSFER && affectsMainBalance;
    const convertedBalanceAmount = shouldAffectMainBalance
        ? convertSavingsCurrency(amount, currency, userCurrency, rates)
        : null;
    const balanceAmount = convertedBalanceAmount === null ? null : roundMoney(convertedBalanceAmount);
    const availableInStorage = getSavingsNativeBalance(store.savingsOperations, currency, storage);
    const exceedsStorage =
        type !== SavingsOperationType.DEPOSIT && amount > 0 && availableInStorage + Number.EPSILON < amount;
    const exceedsMainBalance =
        type === SavingsOperationType.DEPOSIT &&
        shouldAffectMainBalance &&
        balanceAmount !== null &&
        balanceAmount > cardBalance + Number.EPSILON;
    const conversionUnavailable = shouldAffectMainBalance && amount > 0 && balanceAmount === null;

    const displayMoney = (value: number, selectedCurrency: CURRENCY) =>
        `${formatCurrency(value)} ${getCurrencySymbol(selectedCurrency)}`;

    useEffect(() => {
        if (type === SavingsOperationType.TRANSFER && destinationStorage === storage) {
            form.setValue(
                "destinationStorage",
                storage === SavingsStorage.CARD ? SavingsStorage.CASH : SavingsStorage.CARD,
                { shouldValidate: true },
            );
        }
    }, [destinationStorage, form, storage, type]);

    useEffect(() => {
        if (type === SavingsOperationType.TRANSFER) return;
        form.setValue("affectsMainBalance", storage === SavingsStorage.CARD, { shouldValidate: true });
    }, [form, storage, type]);

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) form.reset(getEmptyValues(userCurrency));
        onOpenChange(nextOpen);
    };

    const onSubmit = async (values: OperationFormValues) => {
        const nativeAvailable = getSavingsNativeBalance(store.savingsOperations, values.currency, values.storage);
        const shouldSyncBalance = values.type !== SavingsOperationType.TRANSFER && values.affectsMainBalance;
        const convertedAmount = shouldSyncBalance
            ? convertSavingsCurrency(Number(values.amount), values.currency, userCurrency, rates)
            : null;

        if (shouldSyncBalance && convertedAmount === null) {
            form.setError("amount", { message: t("conversionUnavailable") });
            return;
        }

        if (values.type === SavingsOperationType.DEPOSIT && shouldSyncBalance && convertedAmount! > cardBalance) {
            form.setError("amount", { message: t("notEnoughOnBalance") });
            return;
        }

        if (values.type !== SavingsOperationType.DEPOSIT && Number(values.amount) > nativeAvailable) {
            form.setError("amount", { message: t("notEnoughInStorage") });
            return;
        }

        const item: SavingsOperation = {
            id: operationId,
            type: values.type,
            storage: values.storage,
            destinationStorage: values.type === SavingsOperationType.TRANSFER ? values.destinationStorage : undefined,
            amount: Number(values.amount),
            currency: values.currency,
            date: new Date(`${values.date}T12:00:00.000Z`).toISOString(),
            note: values.note.trim() || undefined,
        };

        try {
            const response = await addOperation({
                item,
                affectsMainBalance:
                    values.type === SavingsOperationType.TRANSFER ? undefined : values.affectsMainBalance,
                balanceAmount: shouldSyncBalance ? roundMoney(convertedAmount!) : undefined,
                cardId: shouldSyncBalance && cardId ? cardId : undefined,
            });
            setSavingsGoals(response.updatedGoals);
            setSavingsOperations(response.updatedOperations);
            if (response.updatedTransactions) store.setTransactions(response.updatedTransactions);
            store.applyServerUpdate(response);
            toast.success(t("operationSaved"));
            handleOpenChange(false);
        } catch {}
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                        <DialogHeader>
                            <DialogTitle>{t("newOperation")}</DialogTitle>
                            <DialogDescription>{t("operationDialogHint")}</DialogDescription>
                        </DialogHeader>

                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("operationType")}</FormLabel>
                                    <Select value={field.value} onValueChange={field.onChange}>
                                        <FormControl>
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {Object.values(SavingsOperationType).map((value) => (
                                                <SelectItem key={value} value={value}>
                                                    {t(value)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid gap-3 sm:grid-cols-2">
                            <FormField
                                control={form.control}
                                name="storage"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>
                                            {type === SavingsOperationType.TRANSFER ? t("fromStorage") : t("storage")}
                                        </FormLabel>
                                        <Select value={field.value} onValueChange={field.onChange}>
                                            <FormControl>
                                                <SelectTrigger className="w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {Object.values(SavingsStorage).map((value) => (
                                                    <SelectItem key={value} value={value}>
                                                        {t(value)}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            {type === SavingsOperationType.TRANSFER ? (
                                <FormField
                                    control={form.control}
                                    name="destinationStorage"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>{t("toStorage")}</FormLabel>
                                            <Select value={field.value} onValueChange={field.onChange}>
                                                <FormControl>
                                                    <SelectTrigger className="w-full">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    {Object.values(SavingsStorage)
                                                        .filter((value) => value !== storage)
                                                        .map((value) => (
                                                            <SelectItem key={value} value={value}>
                                                                {t(value)}
                                                            </SelectItem>
                                                        ))}
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            ) : (
                                <FormField
                                    control={form.control}
                                    name="date"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>{t("date")}</FormLabel>
                                            <FormControl>
                                                <DatePicker
                                                    value={field.value}
                                                    onChange={field.onChange}
                                                    disabledDates={isFutureDay}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            )}
                        </div>

                        {type === SavingsOperationType.TRANSFER && (
                            <FormField
                                control={form.control}
                                name="date"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t("date")}</FormLabel>
                                        <FormControl>
                                            <DatePicker
                                                value={field.value}
                                                onChange={field.onChange}
                                                disabledDates={isFutureDay}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}

                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("amount")}</FormLabel>
                                    <FormControl>
                                        <Input
                                            inputMode="decimal"
                                            placeholder="0"
                                            {...field}
                                            onChange={handleDecimalInputChange(field.onChange)}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="currency"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("currency")}</FormLabel>
                                    <Select value={field.value} onValueChange={field.onChange}>
                                        <FormControl>
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {Object.values(CURRENCY).map((currency) => (
                                                <SelectItem key={currency} value={currency}>
                                                    {tNav(currency)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {type !== SavingsOperationType.TRANSFER && (
                            <FormField
                                control={form.control}
                                name="affectsMainBalance"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>
                                            {type === SavingsOperationType.DEPOSIT
                                                ? t("depositSource")
                                                : t("withdrawalDestination")}
                                        </FormLabel>
                                        <Select
                                            value={field.value ? cardId || "main" : "external"}
                                            onValueChange={(value) => {
                                                if (value === "external") {
                                                    field.onChange(false);
                                                    return;
                                                }
                                                if (value !== "main") setCardId(value);
                                                field.onChange(true);
                                            }}
                                        >
                                            <FormControl>
                                                <SelectTrigger className="w-full">
                                                    <SelectValue />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {store.cards.length > 1 ? (
                                                    store.cards.map((card) => (
                                                        <SelectItem key={card.id} value={card.id}>
                                                            <span className="flex min-w-0 items-center gap-2">
                                                                <CardSwatch skin={card.skin} />
                                                                <span className="truncate">{cardName(card)}</span>
                                                            </span>
                                                        </SelectItem>
                                                    ))
                                                ) : (
                                                    <SelectItem value={cardId || "main"}>
                                                        {t("mainBalanceCard")}
                                                    </SelectItem>
                                                )}
                                                <SelectItem value="external">{t("outsideMainBalance")}</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}

                        {amount > 0 && (
                            <div
                                className={
                                    exceedsStorage || exceedsMainBalance || conversionUnavailable
                                        ? " border border-signal bg-signal-wash p-3 text-sm"
                                        : " border border-accent bg-accent-wash p-3 text-sm"
                                }
                            >
                                {type !== SavingsOperationType.DEPOSIT && (
                                    <p className="font-medium">
                                        {t("availableInStorage", {
                                            amount: displayMoney(availableInStorage, currency),
                                        })}
                                    </p>
                                )}
                                {exceedsStorage ? (
                                    <p className="text-signal">{t("notEnoughInStorage")}</p>
                                ) : conversionUnavailable ? (
                                    <p className="text-signal">{t("conversionUnavailable")}</p>
                                ) : type !== SavingsOperationType.TRANSFER && !shouldAffectMainBalance ? (
                                    <p>
                                        {t(
                                            type === SavingsOperationType.DEPOSIT
                                                ? "externalDepositImpact"
                                                : "externalWithdrawalImpact",
                                        )}
                                    </p>
                                ) : type === SavingsOperationType.DEPOSIT ? (
                                    <p className={exceedsMainBalance ? "text-signal " : ""}>
                                        {exceedsMainBalance
                                            ? t("notEnoughOnBalance")
                                            : t("depositBalanceImpact", {
                                                  amount: displayMoney(balanceAmount ?? 0, userCurrency),
                                              })}
                                    </p>
                                ) : type === SavingsOperationType.WITHDRAWAL ? (
                                    <p>
                                        {t("withdrawalBalanceImpact", {
                                            amount: displayMoney(balanceAmount ?? 0, userCurrency),
                                        })}
                                    </p>
                                ) : null}
                            </div>
                        )}

                        <FormField
                            control={form.control}
                            name="note"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("note")}</FormLabel>
                                    <FormControl>
                                        <Textarea
                                            className="min-h-20 resize-none"
                                            placeholder={t("notePlaceholder")}
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button" variant="secondary">
                                    {t("cancel")}
                                </Button>
                            </DialogClose>
                            <Button
                                type="submit"
                                disabled={
                                    isPending ||
                                    !form.formState.isValid ||
                                    exceedsStorage ||
                                    exceedsMainBalance ||
                                    conversionUnavailable
                                }
                            >
                                {t("save")}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
};
