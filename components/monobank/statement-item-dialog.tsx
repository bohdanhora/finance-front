"use client";

import { useLocale, useTranslations } from "next-intl";

import { DetailRows } from "components/bank-details";
import { getCategoryLabel } from "constants/categories";
import { categoryByMcc, currencySymbolByCode, fromMinorUnits, operationConversion } from "lib/monobank";
import { savedBankOperation } from "lib/monobank-sync";
import { twMerge } from "lib/tw";
import { formatCurrency } from "lib/utils";
import useStore from "store/general";
import { MonobankStatementItem } from "types/monobank";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "ui/dialog";

const INTL_LOCALES: Record<string, string> = { ru: "ru-RU", ua: "uk-UA", en: "en-GB" };

export const StatementItemDialog = ({
    item,
    accountCurrency,
    open,
    onClose,
}: {
    item: MonobankStatementItem | null;
    accountCurrency: number;
    open: boolean;
    onClose: () => void;
}) => {
    const t = useTranslations("bankDetails");
    const tBank = useTranslations("monobank");
    const tCategory = useTranslations("categories");
    const locale = useLocale();
    const transactions = useStore((state) => state.transactions);

    if (!item) return null;

    const symbol = currencySymbolByCode(accountCurrency);
    const money = (value?: number) => (value ? `${formatCurrency(fromMinorUnits(Math.abs(value)))} ${symbol}` : "");
    const income = item.amount >= 0;
    const conversion = operationConversion(item, accountCurrency);
    const foreignSymbol = conversion ? currencySymbolByCode(conversion.currencyCode) : "";
    const rate =
        conversion &&
        (conversion.unit === "account"
            ? `1 ${symbol} = ${formatCurrency(conversion.rate)} ${foreignSymbol}`
            : `1 ${foreignSymbol} = ${formatCurrency(conversion.rate)} ${symbol}`);
    const saved = savedBankOperation(item.id, transactions);
    const savedCategory = saved?.categorie ? getCategoryLabel(saved.categorie, tCategory) : "";

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="wrap-anywhere">{item.description || item.counterName}</DialogTitle>
                    <DialogDescription>
                        {new Intl.DateTimeFormat(INTL_LOCALES[locale] ?? "en-GB", {
                            dateStyle: "long",
                            timeStyle: "medium",
                        }).format(new Date(item.time * 1000))}
                    </DialogDescription>
                </DialogHeader>

                <p className={twMerge("figure text-figure", income && "text-good")}>
                    {income ? "+" : "-"}
                    {formatCurrency(fromMinorUnits(Math.abs(item.amount)))} {symbol}
                </p>

                <div className="border-rule border-t pt-4">
                    <DetailRows
                        rows={[
                            [t("comment"), item.comment],
                            [t("category"), getCategoryLabel(income ? "income" : categoryByMcc(item.mcc), tCategory)],
                            [
                                t("foreign"),
                                conversion && `${formatCurrency(conversion.amount)} ${foreignSymbol} · ${rate}`,
                            ],
                            [t("cashback"), money(item.cashbackAmount)],
                            [t("commission"), money(item.commissionRate)],
                            [
                                t("balanceAfter"),
                                `${item.balance < 0 ? "-" : ""}${formatCurrency(fromMinorUnits(Math.abs(item.balance)))} ${symbol}`,
                            ],
                            [t("status"), item.hold && tBank("hold")],
                            [t("counterName"), item.counterName],
                            ["IBAN", item.counterIban],
                            [t("edrpou"), item.counterEdrpou],
                            [t("invoice"), item.invoiceId],
                            [t("receipt"), item.receiptId],
                            ["MCC", item.mcc],
                            [
                                t("inApp"),
                                saved
                                    ? [saved.description, savedCategory].filter(Boolean).join(" · ") || t("savedInApp")
                                    : t("notInApp"),
                            ],
                        ]}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};
