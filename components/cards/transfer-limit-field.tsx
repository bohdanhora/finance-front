"use client";

import { useTranslations } from "next-intl";

import { TransferLimitNote } from "components/cards/transfer-limit-note";
import { Hint } from "components/hint";
import { Checkbox } from "components/ui/checkbox";
import { findCardById } from "lib/cards";
import { transferLimitOf } from "lib/transfer-limit";
import useStore from "store/general";

export const TransferLimitField = ({
    cardId,
    amount,
    date,
    excludeId,
    checked,
    onChange,
}: {
    cardId: string;
    amount: number;
    date?: Date;
    excludeId?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) => {
    const t = useTranslations("cards");
    const cards = useStore((state) => state.cards);
    const card = findCardById(cards, cardId) ?? cards[0];
    if (!card || transferLimitOf(card) === 0) return null;

    return (
        <div className="space-y-2">
            <div className="flex items-center gap-1.5">
                <label className="flex cursor-pointer items-center gap-3">
                    <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} />
                    <span className="text-sm font-medium">{t("countsTransferLimit")}</span>
                </label>
                <Hint text={t("countsTransferLimitHint")} />
            </div>
            {checked && <TransferLimitNote cardId={cardId} amount={amount} date={date} excludeId={excludeId} />}
        </div>
    );
};
