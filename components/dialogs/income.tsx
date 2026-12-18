"use client";

import { OfflineNote } from "components/offline-status";
import { useForm } from "react-hook-form";
import useStore from "store/general";
import { Button } from "ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "ui/dialog";
import { Input } from "ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "ui/form";
import { Textarea } from "ui/textarea";
import { PlusIcon } from "lucide-react";
import { formatCurrency, handleDecimalInputChange } from "lib/utils";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { twMerge } from "lib/tw";
import { useSubmitTransaction } from "hooks/use-submit-transaction";
import { v4 as uuidv4 } from "uuid";
import { TransactionEnum } from "constants/index";
import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { incomeFormSchema } from "schemas/other";
import { useValidationMessages } from "lib/validation";
import { getCurrencySymbol } from "lib/currency";
import { DateObjectPicker } from "components/ui/date-picker";
import { CardSelect } from "components/cards/card-select";
import { defaultCardId } from "lib/cards";

export const IncomeDialogComponent = () => {
    const store = useStore();
    const userCurrency = store.userCurrency;

    const t = useTranslations();

    const { submit: submitTransaction, pending: setNewTransactionPending } = useSubmitTransaction();

    const [open, setOpen] = useState(false);
    const [cardId, setCardId] = useState("");

    const validationMessages = useValidationMessages();
    const formSchema = useMemo(() => incomeFormSchema(validationMessages), [validationMessages]);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            value: "",
            description: "",
            date: new Date(),
        },
    });

    useEffect(() => {
        if (open) form.setValue("date", new Date());
    }, [open, form]);

    const resetForm = () => {
        form.reset({ value: "", description: "", date: new Date() });
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) resetForm();
        if (nextOpen) setCardId(defaultCardId(store.selectedCardId, store.cards));
        setOpen(nextOpen);
    };

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        const createTransaction = {
            transactionType: TransactionEnum.INCOME,
            id: uuidv4(),
            value: Number(values.value),
            date: values.date,
            categorie: TransactionEnum.INCOME,
            description: values.description || "",
            cardId: cardId || undefined,
        };

        try {
            const result = await submitTransaction(createTransaction);

            if (result.queued) {
                toast.info(t("toasts.savedOffline"));
                resetForm();
                setOpen(false);
                return;
            }

            const { response } = result;
            store.applyServerUpdate(response);
            store.setTransactions(response.updatedItems);

            toast.success(
                t("toasts.addedIncome", {
                    amount: formatCurrency(Number(values.value)),
                    currency: getCurrencySymbol(userCurrency),
                }),
            );

            resetForm();
            setOpen(false);
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <Form {...form}>
                <DialogTrigger asChild>
                    <Button variant="accent" size="lg" className="w-full" data-hotkey="income">
                        <PlusIcon />
                        {t("expenses.income")}
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                        <DialogHeader>
                            <DialogTitle>{t("dialogs.enterIncome")}</DialogTitle>
                            <DialogDescription>{t("dialogs.incomeReceived")}</DialogDescription>
                        </DialogHeader>
                        <CardSelect id="income-card" label={t("cards.toCard")} value={cardId} onChange={setCardId} />
                        <FormField
                            control={form.control}
                            name="value"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("dialogs.amount")}</FormLabel>
                                    <FormControl>
                                        <Input
                                            inputMode="decimal"
                                            placeholder={t("dialogs.amount")}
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
                            name="description"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("dialogs.description")}</FormLabel>
                                    <FormControl>
                                        <Textarea
                                            placeholder={t("dialogs.description")}
                                            className="min-h-20 resize-none"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="date"
                            render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <FormLabel>{t("dialogs.dateTime")}</FormLabel>
                                    <FormControl>
                                        <DateObjectPicker
                                            value={field.value}
                                            onChange={field.onChange}
                                            disabledDates={(date) =>
                                                dayjs(date).isAfter(dayjs(), "day") ||
                                                dayjs(date).isBefore(dayjs("1900-01-01"), "day")
                                            }
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <OfflineNote />
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button variant="secondary">{t("dialogs.cancel")}</Button>
                            </DialogClose>
                            <Button
                                disabled={setNewTransactionPending}
                                type="submit"
                                className={twMerge(!form.formState.isValid && "opacity-10 pointer-events-none")}
                            >
                                {t("dialogs.submit")}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Form>
        </Dialog>
    );
};
