"use client";

import { useTranslations } from "next-intl";

import { getCurrencySymbol } from "lib/currency";
import { currencySymbolByCode } from "lib/monobank";
import { formatCurrency } from "lib/utils";
import useStore from "store/general";
import { BankDetails, TransactionType } from "types/transactions";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "ui/dialog";

export type DetailRow = [label: string, text: React.ReactNode];

export const DetailRows = ({ rows }: { rows: DetailRow[] }) => (
    <dl className="grid gap-2 text-sm">
        {rows
            .filter(([, text]) => Boolean(text))
            .map(([label, text]) => (
                <div key={label} className="flex items-baseline justify-between gap-4">
                    <dt className="text-ink-faint shrink-0">{label}</dt>
                    <dd className="min-w-0 text-right wrap-anywhere select-text">{text}</dd>
                </div>
            ))}
    </dl>
);

export const BankDetailsList = ({ details, value }: { details: BankDetails; value: number }) => {
    const t = useTranslations("bankDetails");
    const symbol = getCurrencySymbol(useStore((state) => state.userCurrency));
    const foreign = details.operationAmount
        ? `${formatCurrency(details.operationAmount)} ${currencySymbolByCode(details.operationCurrency ?? 0)}`
        : "";
    const rate =
        details.operationAmount && value > details.operationAmount
            ? ` · 1 ${currencySymbolByCode(details.operationCurrency ?? 0)} = ${formatCurrency(value / details.operationAmount)} ${symbol}`
            : "";
    const rows: DetailRow[] = [
        [t("name"), details.description],
        [t("comment"), details.comment],
        [t("counterName"), details.counterName],
        [t("foreign"), foreign && foreign + rate],
        [t("cashback"), details.cashback && `${formatCurrency(details.cashback)} ${symbol}`],
        [t("commission"), details.commission && `${formatCurrency(details.commission)} ${symbol}`],
        [t("receipt"), details.receiptId],
    ];

    if (!rows.some(([, text]) => Boolean(text))) return null;

    return (
        <div className="border-rule rounded-2xl border p-4">
            <p className="label mb-3">{t("title")}</p>
            <DetailRows rows={rows} />
        </div>
    );
};

export const BankDetailsDialog = ({
    transaction,
    onClose,
}: {
    transaction: TransactionType | null;
    onClose: () => void;
}) => {
    const t = useTranslations("bankDetails");
    return (
        <Dialog open={transaction !== null} onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{transaction?.description}</DialogTitle>
                    <DialogDescription>{t("lockedHint")}</DialogDescription>
                </DialogHeader>
                {transaction?.bankDetails && (
                    <BankDetailsList details={transaction.bankDetails} value={transaction.value} />
                )}
            </DialogContent>
        </Dialog>
    );
};
