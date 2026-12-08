"use client";

import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";

import { TransactionType } from "types/transactions";
import { isEssentialTransaction } from "lib/essential-category";
import { isTransfer } from "lib/cards";
import { twMerge } from "lib/tw";
import { Button } from "./ui/button";
import { DatePicker } from "./ui/date-picker";
import { Input } from "./ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

const ESSENTIAL_MODES = ["all", "only", "exclude"] as const;

type EssentialMode = (typeof ESSENTIAL_MODES)[number];

export type OperationFilters = {
    amountFrom: string;
    amountTo: string;
    dateFrom: string;
    dateTo: string;
    essential: EssentialMode;
};

export const EMPTY_OPERATION_FILTERS: OperationFilters = {
    amountFrom: "",
    amountTo: "",
    dateFrom: "",
    dateTo: "",
    essential: "all",
};

const parseAmount = (value: string) => {
    const normalized = value.replace(/\s/g, "").replace(",", ".");
    if (!normalized) return null;
    const amount = Number(normalized);
    return Number.isFinite(amount) ? amount : null;
};

const parseDay = (value: string, offsetDays = 0) => {
    const [year, month, day] = value.split("-").map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day + offsetDays).getTime();
};

export const countOperationFilters = (filters: OperationFilters) =>
    [
        parseAmount(filters.amountFrom) !== null || parseAmount(filters.amountTo) !== null,
        Boolean(filters.dateFrom || filters.dateTo),
        filters.essential !== "all",
    ].filter(Boolean).length;

export const matchesOperationFilters = (tx: TransactionType, filters: OperationFilters) => {
    const amountFrom = parseAmount(filters.amountFrom);
    const amountTo = parseAmount(filters.amountTo);
    if (amountFrom !== null && tx.value < amountFrom) return false;
    if (amountTo !== null && tx.value > amountTo) return false;

    const time = new Date(tx.date).getTime();
    const from = filters.dateFrom ? parseDay(filters.dateFrom) : null;
    const to = filters.dateTo ? parseDay(filters.dateTo, 1) : null;
    if (from !== null && time < from) return false;
    if (to !== null && time >= to) return false;

    if (filters.essential === "all") return true;
    const essential = !isTransfer(tx) && isEssentialTransaction(tx);
    return filters.essential === "only" ? essential : !essential;
};

type Props = {
    value: OperationFilters;
    onChange: (value: OperationFilters) => void;
};

export const OperationFiltersButton = ({ value, onChange }: Props) => {
    const t = useTranslations("transactions");
    const active = countOperationFilters(value);
    const update = (patch: Partial<OperationFilters>) => onChange({ ...value, ...patch });

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    className={twMerge("relative h-11 sm:h-10", active > 0 && "border-accent text-accent")}
                    aria-label={t("filters")}
                    title={t("filters")}
                >
                    <SlidersHorizontal className="size-3.5" />
                    <span className="hidden lg:inline">{t("filters")}</span>
                    {active > 0 && (
                        <span className="bg-accent text-on-accent inline-flex size-4 items-center justify-center rounded-full font-mono text-2xs tabular-nums">
                            {active}
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-96 space-y-4">
                <div>
                    <p className="label mb-2">{t("amountRange")}</p>
                    <div className="grid grid-cols-2 gap-2">
                        <Input
                            inputMode="decimal"
                            placeholder={t("amountFrom")}
                            aria-label={`${t("amountRange")} ${t("amountFrom")}`}
                            value={value.amountFrom}
                            onChange={(event) => update({ amountFrom: event.target.value })}
                            className="font-mono"
                        />
                        <Input
                            inputMode="decimal"
                            placeholder={t("amountTo")}
                            aria-label={`${t("amountRange")} ${t("amountTo")}`}
                            value={value.amountTo}
                            onChange={(event) => update({ amountTo: event.target.value })}
                            className="font-mono"
                        />
                    </div>
                </div>

                <div>
                    <p className="label mb-2">{t("period")}</p>
                    <div className="grid grid-cols-2 gap-2">
                        <DatePicker
                            value={value.dateFrom}
                            onChange={(dateFrom) => update({ dateFrom })}
                            placeholder={t("dateFrom")}
                            aria-label={`${t("period")} ${t("dateFrom")}`}
                            disabledDates={value.dateTo ? { after: new Date(`${value.dateTo}T00:00`) } : undefined}
                        />
                        <DatePicker
                            value={value.dateTo}
                            onChange={(dateTo) => update({ dateTo })}
                            placeholder={t("dateTo")}
                            aria-label={`${t("period")} ${t("dateTo")}`}
                            disabledDates={value.dateFrom ? { before: new Date(`${value.dateFrom}T00:00`) } : undefined}
                        />
                    </div>
                </div>

                <div>
                    <p className="label mb-2">{t("essentialFilter")}</p>
                    <div role="radiogroup" className="bg-wash flex h-10 gap-1 rounded-xl p-1">
                        {ESSENTIAL_MODES.map((mode) => (
                            <button
                                key={mode}
                                type="button"
                                role="radio"
                                aria-checked={value.essential === mode}
                                onClick={() => update({ essential: mode })}
                                className={twMerge(
                                    "text-ink-muted hover:text-ink min-w-0 flex-1 truncate rounded-lg px-2 text-xs transition-colors",
                                    value.essential === mode && "bg-surface text-ink shadow-lg",
                                )}
                            >
                                {t(`essentialModes.${mode}`)}
                            </button>
                        ))}
                    </div>
                </div>

                {active > 0 && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="w-full"
                        onClick={() => onChange(EMPTY_OPERATION_FILTERS)}
                    >
                        {t("resetFilters")}
                    </Button>
                )}
            </PopoverContent>
        </Popover>
    );
};
