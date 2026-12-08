"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { enUS, ru, uk } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { Button } from "components/ui/button";
import { Calendar } from "components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "components/ui/select";
import { getIntlLocale } from "lib/date-locale";
import {
    customPeriod,
    cyclePeriod,
    periodOf,
    shiftPeriod,
    toDateKey,
    type CalendarKind,
    type Period,
    type PeriodKind,
} from "lib/period";

const KINDS: PeriodKind[] = ["cycle", "week", "month", "quarter", "year", "custom"];

export const usePeriodLabel = () => {
    const t = useTranslations("statistics");
    const locale = useLocale();
    const intl = getIntlLocale(locale);

    return (period: Period) => {
        const start = new Date(`${period.start}T00:00:00`);
        const end = new Date(`${period.end}T00:00:00`);

        if (period.kind === "month") {
            return new Intl.DateTimeFormat(intl, { month: "long", year: "numeric" }).format(start);
        }
        if (period.kind === "year") return String(start.getFullYear());
        if (period.kind === "quarter") {
            return t("quarterLabel", { quarter: Math.floor(start.getMonth() / 3) + 1, year: start.getFullYear() });
        }

        const sameYear = start.getFullYear() === end.getFullYear();
        const short = new Intl.DateTimeFormat(intl, { day: "numeric", month: "short" });
        const full = new Intl.DateTimeFormat(intl, { day: "numeric", month: "short", year: "numeric" });
        return `${(sameYear ? short : full).format(start)} - ${full.format(end)}`;
    };
};

const parseKey = (key: string) => {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
};

const RangeCalendar = ({
    period,
    today,
    earliest,
    onApply,
}: {
    period: Period;
    today: string;
    earliest?: string;
    onApply: (from: string, to: string) => void;
}) => {
    const t = useTranslations("statistics");
    const locale = useLocale();
    const intl = getIntlLocale(locale);
    const dateLocale = locale === "ru" ? ru : locale === "ua" ? uk : enUS;
    const [range, setRange] = useState<DateRange | undefined>(() => ({
        from: parseKey(period.start),
        to: parseKey(period.end > today ? today : period.end),
    }));
    const todayDate = parseKey(today);
    const format = new Intl.DateTimeFormat(intl, { day: "numeric", month: "short", year: "numeric" });

    return (
        <div className="grid">
            <Calendar
                mode="range"
                selected={range}
                onSelect={setRange}
                defaultMonth={range?.to ?? todayDate}
                disabled={[{ after: todayDate }, ...(earliest ? [{ before: parseKey(earliest) }] : [])]}
                locale={dateLocale}
                weekStartsOn={locale === "en" ? 0 : 1}
                captionLayout="dropdown"
                startMonth={new Date(earliest ? parseKey(earliest).getFullYear() : 2000, 0, 1)}
                endMonth={new Date(todayDate.getFullYear(), 11, 31)}
            />
            <div className="border-rule flex items-center justify-between gap-3 border-t px-4 py-3 sm:px-5">
                <span className="text-ink-muted min-w-0 truncate text-xs tabular-nums">
                    {range?.from ? format.format(range.from) : "..."} - {range?.to ? format.format(range.to) : "..."}
                </span>
                <Button
                    size="sm"
                    disabled={!range?.from}
                    onClick={() => range?.from && onApply(toDateKey(range.from), toDateKey(range.to ?? range.from))}
                >
                    {t("applyPeriod")}
                </Button>
            </div>
        </div>
    );
};

export const PeriodPicker = ({
    period,
    onChange,
    earliest,
    payday,
}: {
    period: Period;
    onChange: (period: Period) => void;
    earliest?: string;
    payday?: number;
}) => {
    const t = useTranslations("statistics");
    const label = usePeriodLabel();
    const today = toDateKey(new Date());
    const [rangeOpen, setRangeOpen] = useState(false);

    const changeKind = (kind: PeriodKind) => {
        if (kind === "custom") {
            onChange(customPeriod(period.start, period.end > today ? today : period.end));
            setRangeOpen(true);
            return;
        }
        const anchor = today >= period.start && today <= period.end ? today : period.start;
        if (kind === "cycle") {
            if (payday) onChange(cyclePeriod(payday, anchor));
            return;
        }
        onChange(periodOf(kind as CalendarKind, anchor));
    };

    return (
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Select value={period.kind} onValueChange={(value) => changeKind(value as PeriodKind)}>
                <SelectTrigger aria-label={t("periodKind")} className="w-full sm:w-auto sm:min-w-52">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {KINDS.filter((kind) => kind !== "cycle" || payday).map((kind) => (
                        <SelectItem key={kind} value={kind}>
                            {t(`period.${kind}`)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <div className="border-rule flex h-10 min-w-0 flex-1 items-stretch overflow-hidden rounded-xl border sm:flex-none">
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-full rounded-none"
                    aria-label={t("previousPeriod")}
                    disabled={!!earliest && period.start <= earliest}
                    onClick={() => onChange(shiftPeriod(period, -1))}
                >
                    <ChevronLeft className="size-4" />
                </Button>
                <Popover open={rangeOpen} onOpenChange={setRangeOpen}>
                    <PopoverTrigger asChild>
                        <button
                            type="button"
                            aria-label={t("period.custom")}
                            className="border-rule hover:bg-wash flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 border-x px-3 text-center text-sm font-medium whitespace-nowrap transition-colors sm:min-w-52 sm:flex-none"
                        >
                            <CalendarDays className="text-ink-faint size-3.5 shrink-0" />
                            <span className="truncate first-letter:uppercase">{label(period)}</span>
                        </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" sideOffset={8} className="w-auto overflow-hidden p-0">
                        <RangeCalendar
                            key={`${period.start}-${period.end}`}
                            period={period}
                            today={today}
                            earliest={earliest}
                            onApply={(from, to) => {
                                onChange(customPeriod(from, to));
                                setRangeOpen(false);
                            }}
                        />
                    </PopoverContent>
                </Popover>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-full rounded-none"
                    aria-label={t("nextPeriod")}
                    disabled={period.end >= today}
                    onClick={() => onChange(shiftPeriod(period, 1))}
                >
                    <ChevronRight className="size-4" />
                </Button>
            </div>
        </div>
    );
};
