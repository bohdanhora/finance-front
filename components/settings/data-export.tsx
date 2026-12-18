"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Download, FileJson, FileSpreadsheet } from "lucide-react";
import { toast } from "react-toastify";

import { allTransactionInfo, getCurrentMonth } from "api/main";
import { useCardName } from "components/cards/card-face";
import { Button } from "components/ui/button";
import { getCategoryLabel } from "constants/categories";
import { downloadFile, exportFileName, operationsCsv } from "lib/export";
import useStore from "store/general";

export const DataExport = () => {
    const t = useTranslations("dataExport");
    const tCategories = useTranslations("categories");
    const transactions = useStore((state) => state.transactions);
    const cards = useStore((state) => state.cards);
    const currency = useStore((state) => state.userCurrency);
    const cardName = useCardName();
    const [saving, setSaving] = useState(false);

    const exportCsv = () => {
        const csv = operationsCsv(transactions, {
            headers: [
                t("columns.date"),
                t("columns.time"),
                t("columns.type"),
                t("columns.amount"),
                t("columns.currency"),
                t("columns.category"),
                t("columns.description"),
                t("columns.card"),
            ],
            type: (type) => t(`types.${type === "income" || type === "transfer" ? type : "expense"}`),
            category: (category) => getCategoryLabel(category, tCategories),
            card: (cardId) => cardName(cards.find((card) => card.id === cardId) ?? null),
            currency: String(currency ?? "").toUpperCase(),
        });
        downloadFile(csv, exportFileName("operations", "csv"), "text/csv;charset=utf-8");
    };

    const exportBackup = async () => {
        setSaving(true);
        try {
            const data = await allTransactionInfo(getCurrentMonth());
            const backup = JSON.stringify({ exportedAt: new Date().toISOString(), data }, null, 2);
            downloadFile(backup, exportFileName("backup", "json"), "application/json");
        } catch {
            toast.error(t("failed"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="panel min-w-0 p-5">
            <div className="flex items-center gap-3 pb-4">
                <span className="bg-accent-wash text-accent flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <Download className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="font-display text-lg leading-tight font-medium tracking-tight">{t("title")}</h2>
                    <p className="text-ink-faint mt-1 text-xs break-words">{t("subtitle")}</p>
                </div>
            </div>

            <div className="border-rule grid min-w-0 gap-4 border-t pt-4">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-sm font-medium">{t("csvTitle")}</p>
                        <p className="text-ink-muted mt-1 text-xs leading-relaxed">
                            {t("csvBody", { count: transactions.length })}
                        </p>
                    </div>
                    <Button
                        size="sm"
                        variant="secondary"
                        className="shrink-0"
                        disabled={!transactions.length}
                        onClick={exportCsv}
                    >
                        <FileSpreadsheet />
                        CSV
                    </Button>
                </div>
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-sm font-medium">{t("backupTitle")}</p>
                        <p className="text-ink-muted mt-1 text-xs leading-relaxed">{t("backupBody")}</p>
                    </div>
                    <Button
                        size="sm"
                        variant="secondary"
                        className="shrink-0"
                        disabled={saving}
                        onClick={() => void exportBackup()}
                    >
                        <FileJson />
                        JSON
                    </Button>
                </div>
            </div>
        </section>
    );
};
