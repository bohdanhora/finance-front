"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import { v4 as uuidv4 } from "uuid";

import { useCardTransfer } from "api/cards";
import { useCardName } from "components/cards/card-face";
import { CardSelect } from "components/cards/card-select";
import { TransferLimitNote } from "components/cards/transfer-limit-note";
import { Button } from "components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "components/ui/dialog";
import { DateObjectPicker } from "components/ui/date-picker";
import { Input } from "components/ui/input";
import { Label } from "components/ui/label";
import { availableOnCard, defaultCardId, findCardById, isCreditCard } from "lib/cards";
import { getCurrencySymbol } from "lib/currency";
import { MERGED_WITH_BANK } from "lib/monobank-sync";
import { formatCurrency, handleDecimalInputChange } from "lib/utils";
import useStore from "store/general";

export const TransferDialog = () => {
    const t = useTranslations("cards");
    const tDialogs = useTranslations("dialogs");
    const tToasts = useTranslations("toasts");
    const cards = useStore((state) => state.cards);
    const selectedCardId = useStore((state) => state.selectedCardId);
    const symbol = getCurrencySymbol(useStore((state) => state.userCurrency));
    const cardName = useCardName();
    const transfer = useCardTransfer();

    const [open, setOpen] = useState(false);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [amount, setAmount] = useState("");
    const [description, setDescription] = useState("");
    const [date, setDate] = useState(() => new Date());
    const [error, setError] = useState<string | null>(null);
    const [requestId, setRequestId] = useState("");

    if (cards.length < 2) return null;

    const source = findCardById(cards, from);
    const destination = findCardById(cards, to);

    const handleOpenChange = (next: boolean) => {
        if (next) {
            const start = defaultCardId(selectedCardId, cards);
            setFrom(start);
            setTo(cards.find((card) => card.id !== start)?.id ?? "");
            setRequestId(uuidv4());
            setAmount("");
            setDescription("");
            setDate(new Date());
            setError(null);
        }
        setOpen(next);
    };

    const changeFrom = (value: string) => {
        setFrom(value);
        if (value === to) setTo(cards.find((card) => card.id !== value)?.id ?? "");
        setError(null);
    };

    const submit = async () => {
        const value = Number(amount);
        if (!source || !destination || transfer.isPending) return;
        if (!value || value <= 0) {
            setError(t("amountRequired"));
            return;
        }
        if (value > availableOnCard(source)) {
            const available = `${formatCurrency(availableOnCard(source))} ${symbol}`;
            setError(
                isCreditCard(source)
                    ? t("notEnoughCredit", { amount: available })
                    : t("notEnough", { amount: available }),
            );
            return;
        }

        try {
            const response = await transfer.mutateAsync({
                id: requestId,
                fromCardId: source.id,
                toCardId: destination.id,
                amount: value,
                date: date.toISOString(),
                description: description.trim() || undefined,
            });
            if (response.message === MERGED_WITH_BANK) {
                toast.info(tToasts("mergedWithBank"));
            } else {
                toast.success(
                    t("transferToast", {
                        amount: `${formatCurrency(value)} ${symbol}`,
                        from: cardName(source),
                        to: cardName(destination),
                    }),
                );
            }
            setOpen(false);
        } catch {}
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button variant="outline" size="lg" className="w-full" data-hotkey="transfer">
                    <ArrowLeftRight />
                    {t("transfer")}
                </Button>
            </DialogTrigger>
            <DialogContent>
                <form
                    className="flex flex-col gap-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submit();
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>{t("transferTitle")}</DialogTitle>
                        <DialogDescription>{t("transferSubtitle")}</DialogDescription>
                    </DialogHeader>

                    <CardSelect id="transfer-from" label={t("from")} value={from} onChange={changeFrom} />
                    <CardSelect
                        id="transfer-to"
                        label={t("to")}
                        value={to}
                        exclude={from}
                        onChange={(value) => {
                            setTo(value);
                            setError(null);
                        }}
                    />

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="transfer-amount">{t("amount")}</Label>
                        <Input
                            id="transfer-amount"
                            inputMode="decimal"
                            placeholder={t("amount")}
                            value={amount}
                            onChange={handleDecimalInputChange((value) => {
                                setAmount(value);
                                setError(null);
                            })}
                        />
                        <TransferLimitNote cardId={from} toCardId={to} amount={Number(amount) || 0} date={date} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="transfer-date">{tDialogs("dateTime")}</Label>
                        <DateObjectPicker
                            id="transfer-date"
                            value={date}
                            onChange={setDate}
                            disabledDates={(day) =>
                                dayjs(day).isAfter(dayjs(), "day") || dayjs(day).isBefore(dayjs("1900-01-01"), "day")
                            }
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="transfer-note">{t("note")}</Label>
                        <Input
                            id="transfer-note"
                            maxLength={200}
                            placeholder={t("notePlaceholder")}
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                        />
                    </div>

                    {error && <p className="text-sm text-signal">{error}</p>}

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="secondary">
                                {t("cancel")}
                            </Button>
                        </DialogClose>
                        <Button type="submit" disabled={transfer.isPending}>
                            {transfer.isPending && <Loader2 className="animate-spin" />}
                            {t("transferSubmit")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
