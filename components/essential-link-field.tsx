"use client";

import { useTranslations } from "next-intl";

import { Hint } from "components/hint";
import { Label } from "components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "components/ui/select";
import { useExchangeRates } from "hooks/use-exchange-rates";
import { getCurrencySymbol } from "lib/currency";
import { billsClosestTo } from "lib/essential-link";
import { currentForeignAmount, isForeignAmount } from "lib/foreign-amount";
import { formatCurrency } from "lib/utils";
import useStore from "store/general";
import { EssentialType } from "types/transactions";

const NOT_A_BILL = "none";

export const EssentialLinkField = ({
    value,
    amount,
    onChange,
}: {
    value: string;
    amount: number;
    onChange: (bill: EssentialType | null) => void;
}) => {
    const t = useTranslations("transactions");
    const bills = useStore((state) => state.essentialsArray);
    const userCurrency = useStore((state) => state.userCurrency);
    const rates = useExchangeRates("sell");
    const symbol = getCurrencySymbol(userCurrency);
    const plannedOf = (bill: EssentialType) => currentForeignAmount(bill, userCurrency, rates);
    const options = billsClosestTo(bills, amount, plannedOf);

    if (!options.length) return null;

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
                <Label htmlFor="edit-transaction-essential">{t("essentialLink")}</Label>
                <Hint text={t("essentialLinkHint")} />
            </div>
            <Select
                value={value || NOT_A_BILL}
                onValueChange={(next) => onChange(options.find((bill) => bill.id === next) ?? null)}
            >
                <SelectTrigger id="edit-transaction-essential" className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={NOT_A_BILL}>{t("essentialLinkNone")}</SelectItem>
                    {options.map((bill) => (
                        <SelectItem key={bill.id} value={bill.id}>
                            <span className="flex min-w-0 items-center gap-2">
                                <span className="truncate">{bill.title}</span>
                                <span className="text-ink-faint shrink-0 tabular-nums">
                                    {isForeignAmount(bill, userCurrency) &&
                                        `${formatCurrency(bill.currencyAmount)} ${getCurrencySymbol(bill.currency)} ≈ `}
                                    {formatCurrency(plannedOf(bill))} {symbol}
                                </span>
                            </span>
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
};
