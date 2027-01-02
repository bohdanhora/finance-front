"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";

import { CategoryBadge } from "components/categories/category-icon";
import { Button } from "components/ui/button";
import { getCategoryLabel } from "constants/categories";
import { formatDayHeading, formatMonthKey, getIntlLocale } from "lib/date-locale";
import { toDateKey } from "lib/period";
import {
    groupByDay,
    heatLevel,
    isCounted,
    monthCells,
    shiftMonth,
    shortAmount,
    summarizeMonth,
    type CalendarEntry,
} from "lib/spending-calendar";
import { twMerge } from "lib/tw";
import { createTimeString, formatCurrency } from "lib/utils";

const HEAT = ["", "bg-accent/10", "bg-accent/20", "bg-accent/35", "bg-accent/55"];
const TIP_SPACE = 220;
const TIP_HALF_WIDTH = 130;

type Tip = { key: string; left: number; top: number; above: boolean };

const Figure = ({ label, value, note }: { label: string; value: string; note?: string }) => (
    <div className="border-rule min-w-0 border-l pl-3">
        <dt className="label">{label}</dt>
        <dd className="mt-1 font-mono text-sm tabular-nums">{value}</dd>
        {note && <dd className="text-ink-faint mt-0.5 text-xs">{note}</dd>}
    </div>
);

export const SpendingCalendar = ({
    entries,
    symbol,
    knownFrom,
    onEntryClick,
}: {
    entries: CalendarEntry[];
    symbol: string;
    knownFrom?: string;
    onEntryClick?: (id: string) => void;
}) => {
    const t = useTranslations("spendingCalendar");
    const tCategory = useTranslations("categories");
    const locale = useLocale();

    const today = toDateKey(new Date());
    const currentMonth = today.slice(0, 7);
    const [month, setMonth] = useState(currentMonth);
    const [yearView, setYearView] = useState(false);
    const [selected, setSelected] = useState<string | null>(null);
    const [tip, setTip] = useState<Tip | null>(null);

    const days = useMemo(() => groupByDay(entries), [entries]);
    const cells = useMemo(() => monthCells(month), [month]);
    const summary = useMemo(() => summarizeMonth(days, month, today, knownFrom), [days, month, today, knownFrom]);
    const firstMonth = (knownFrom ?? today).slice(0, 7);
    const year = month.slice(0, 4);

    const yearMonths = useMemo(
        () =>
            Array.from({ length: 12 }, (_, index) => {
                const key = `${year}-${String(index + 1).padStart(2, "0")}`;
                return { key, ...summarizeMonth(days, key, today, knownFrom) };
            }),
        [days, knownFrom, today, year],
    );

    const weekdays = useMemo(() => {
        const format = new Intl.DateTimeFormat(getIntlLocale(locale), { weekday: "short" });
        return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)));
    }, [locale]);

    useEffect(() => {
        if (!tip) return;
        const close = () => setTip(null);
        window.addEventListener("scroll", close, true);
        return () => window.removeEventListener("scroll", close, true);
    }, [tip]);

    const money = (value: number) => `${formatCurrency(value)}\u00a0${symbol}`;
    const dayValues = cells.map((key) => (key ? (days.get(key)?.expense ?? 0) : 0));
    const monthValues = yearMonths.map((item) => item.expense);

    const canGoBack = yearView ? year > firstMonth.slice(0, 4) : month > firstMonth;
    const canGoForward = yearView ? year < currentMonth.slice(0, 4) : month < currentMonth;

    const open = (next: string) => {
        setMonth(next > currentMonth ? currentMonth : next < firstMonth ? firstMonth : next);
        setSelected(null);
        setTip(null);
    };
    const move = (delta: number) => open(shiftMonth(month, yearView ? delta * 12 : delta));

    const showTip = (key: string, target: HTMLElement) => {
        const rect = target.getBoundingClientRect();
        const edge = document.documentElement.clientWidth - TIP_HALF_WIDTH;
        const above = rect.top > TIP_SPACE;
        setTip({
            key,
            above,
            left: Math.max(TIP_HALF_WIDTH, Math.min(rect.left + rect.width / 2, edge)),
            top: above ? rect.top - 8 : rect.bottom + 8,
        });
    };

    const tipDay = tip ? days.get(tip.key) : undefined;
    const tipTop = tipDay
        ? tipDay.entries
              .filter((entry) => entry.amount < 0)
              .sort((a, b) => a.amount - b.amount)
              .slice(0, 3)
        : [];
    const selectedDay = selected ? days.get(selected) : undefined;
    const titleOf = (entry: CalendarEntry) => entry.title || getCategoryLabel(entry.category, tCategory);

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("previous")}
                        disabled={!canGoBack}
                        onClick={() => move(-1)}
                    >
                        <ChevronLeft className="size-4" />
                    </Button>
                    <button
                        type="button"
                        aria-expanded={yearView}
                        title={t("chooseMonth")}
                        onClick={() => {
                            setYearView((current) => !current);
                            setSelected(null);
                            setTip(null);
                        }}
                        className="font-display hover:bg-wash flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 text-lg font-medium transition-colors"
                    >
                        <span className="first-letter:uppercase">
                            {yearView ? year : formatMonthKey(month, locale)}
                        </span>
                        <ChevronDown
                            className={twMerge(
                                "text-ink-faint size-4 transition-transform",
                                yearView && "text-accent rotate-180",
                            )}
                        />
                    </button>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("next")}
                        disabled={!canGoForward}
                        onClick={() => move(1)}
                    >
                        <ChevronRight className="size-4" />
                    </Button>
                </div>
                {(month !== currentMonth || yearView) && (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            setYearView(false);
                            open(currentMonth);
                        }}
                    >
                        {t("thisMonth")}
                    </Button>
                )}
            </div>

            {yearView ? (
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {yearMonths.map((item) => {
                        const available = item.key <= currentMonth && item.key >= firstMonth;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                disabled={!available}
                                onClick={() => {
                                    setYearView(false);
                                    open(item.key);
                                }}
                                className={twMerge(
                                    "border-rule enabled:hover:border-accent flex min-h-20 flex-col justify-between rounded-xl border p-3 text-left transition-colors enabled:cursor-pointer disabled:opacity-35",
                                    HEAT[heatLevel(item.expense, monthValues)],
                                    item.key === currentMonth && "border-accent",
                                )}
                            >
                                <span className="text-sm first-letter:uppercase">
                                    {new Intl.DateTimeFormat(getIntlLocale(locale), { month: "long" }).format(
                                        dayjs(`${item.key}-01`).toDate(),
                                    )}
                                </span>
                                {available && (
                                    <span className="font-mono text-sm tabular-nums">{money(item.expense)}</span>
                                )}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <>
                    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4">
                        <Figure label={t("spent")} value={money(summary.expense)} />
                        <Figure label={t("average")} value={money(summary.average)} />
                        <Figure
                            label={t("freeDays")}
                            value={t("ofDays", { count: summary.freeDays, total: summary.countedDays })}
                        />
                        <Figure
                            label={t("topDay")}
                            value={summary.top ? money(summary.top.expense) : "-"}
                            note={summary.top ? formatDayHeading(`${summary.top.key}T00:00:00`, locale) : undefined}
                        />
                    </dl>

                    <div className="mt-5 grid grid-cols-7 gap-1 sm:gap-2" onMouseLeave={() => setTip(null)}>
                        {weekdays.map((name) => (
                            <span key={name} className="label pb-1 text-center">
                                {name}
                            </span>
                        ))}
                        {cells.map((key, index) => {
                            if (!key) return <span key={`empty-${index}`} />;
                            const day = days.get(key);
                            const counted = isCounted(key, today, knownFrom);
                            const expense = day?.expense ?? 0;
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    disabled={!counted}
                                    aria-pressed={selected === key}
                                    aria-label={`${formatDayHeading(`${key}T00:00:00`, locale)}: ${money(expense)}`}
                                    onPointerEnter={(event) => {
                                        if (event.pointerType !== "mouse") return;
                                        if (counted) showTip(key, event.currentTarget);
                                        else setTip(null);
                                    }}
                                    onClick={() => {
                                        setTip(null);
                                        setSelected((current) => (current === key ? null : key));
                                    }}
                                    className={twMerge(
                                        "border-rule enabled:hover:border-rule-strong flex min-h-14 min-w-0 flex-col justify-between rounded-lg border p-1.5 text-left transition-colors enabled:cursor-pointer disabled:opacity-35 sm:min-h-24 sm:rounded-xl sm:p-2.5",
                                        HEAT[heatLevel(expense, dayValues)],
                                        key === today && "border-ink-faint",
                                        selected === key && "border-accent enabled:hover:border-accent",
                                    )}
                                >
                                    <span
                                        className={twMerge(
                                            "text-ink-muted font-mono text-2xs tabular-nums sm:text-xs",
                                            key === today && "text-accent font-semibold",
                                        )}
                                    >
                                        {Number(key.slice(8))}
                                    </span>
                                    {counted && (
                                        <span className="min-w-0 font-mono tabular-nums">
                                            {Boolean(day?.income) && (
                                                <span className="text-good hidden truncate text-2xs sm:block">
                                                    +{shortAmount(day!.income)}
                                                </span>
                                            )}
                                            {expense > 0 ? (
                                                <>
                                                    <span className="block truncate text-3xs sm:hidden">
                                                        {shortAmount(expense)}
                                                    </span>
                                                    <span className="hidden truncate text-xs font-medium sm:block">
                                                        {formatCurrency(expense)}
                                                    </span>
                                                </>
                                            ) : (
                                                <span className="text-ink-faint block text-3xs sm:text-xs">0</span>
                                            )}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <p className="text-ink-faint mt-3 flex items-center justify-end gap-1.5 text-xs">
                        {t("less")}
                        {HEAT.slice(1).map((level) => (
                            <span key={level} className={twMerge("border-rule size-3 rounded-sm border", level)} />
                        ))}
                        {t("more")}
                    </p>

                    {selected && (
                        <div className="border-rule mt-5 border-t">
                            <div className="border-rule flex items-center justify-between gap-3 border-b py-2">
                                <p className="text-sm font-medium">
                                    {formatDayHeading(`${selected}T00:00:00`, locale)}
                                    <span className="text-ink-faint font-normal">
                                        {" · "}
                                        {t("purchases", { count: selectedDay?.purchases ?? 0 })}
                                        {" · "}
                                        {money(selectedDay?.expense ?? 0)}
                                    </span>
                                </p>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t("closeDay")}
                                    onClick={() => setSelected(null)}
                                >
                                    <X className="size-4" />
                                </Button>
                            </div>
                            {!selectedDay ? (
                                <p className="text-ink-faint py-6 text-center text-sm">{t("nothing")}</p>
                            ) : (
                                <ul>
                                    {selectedDay.entries.map((entry) => {
                                        const time = createTimeString(new Date(entry.date));
                                        const row = (
                                            <>
                                                <CategoryBadge
                                                    category={entry.category}
                                                    className="size-8 rounded-lg"
                                                    iconClassName="size-4"
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm">{titleOf(entry)}</span>
                                                    <span className="text-ink-faint mt-0.5 block text-xs">
                                                        {getCategoryLabel(entry.category, tCategory)}
                                                        {time ? ` · ${time}` : ""}
                                                    </span>
                                                </span>
                                                <span
                                                    className={twMerge(
                                                        "shrink-0 font-mono text-xs tabular-nums",
                                                        entry.amount >= 0 && "text-good",
                                                    )}
                                                >
                                                    {entry.amount >= 0 ? "+" : "-"}
                                                    {money(Math.abs(entry.amount))}
                                                </span>
                                            </>
                                        );
                                        return (
                                            <li
                                                key={entry.id}
                                                className={twMerge("border-rule border-b", onEntryClick && "list-row")}
                                            >
                                                {onEntryClick ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onEntryClick(entry.id)}
                                                        className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left outline-none"
                                                    >
                                                        {row}
                                                    </button>
                                                ) : (
                                                    <div className="flex items-center gap-3 py-2.5">{row}</div>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    )}
                </>
            )}

            {tip &&
                createPortal(
                    <div
                        role="tooltip"
                        style={{ left: tip.left, top: tip.top }}
                        className={twMerge(
                            "border-rule-strong bg-surface text-ink pointer-events-none fixed z-100 w-60 -translate-x-1/2 rounded-xl border p-3 text-xs shadow-xl",
                            tip.above && "-translate-y-full",
                        )}
                    >
                        <p className="text-ink-muted">{formatDayHeading(`${tip.key}T00:00:00`, locale)}</p>
                        <p className="mt-1 font-mono text-sm font-medium tabular-nums">{money(tipDay?.expense ?? 0)}</p>
                        <p className="text-ink-faint mt-0.5">{t("purchases", { count: tipDay?.purchases ?? 0 })}</p>
                        {Boolean(tipDay?.income) && (
                            <p className="text-good mt-0.5">{t("incomeThatDay", { amount: money(tipDay!.income) })}</p>
                        )}
                        {tipTop.length > 0 && (
                            <ul className="border-rule mt-2 flex flex-col gap-1 border-t pt-2">
                                {tipTop.map((entry) => (
                                    <li key={entry.id} className="flex min-w-0 justify-between gap-3">
                                        <span className="min-w-0 truncate">{titleOf(entry)}</span>
                                        <span className="shrink-0 font-mono tabular-nums">
                                            {formatCurrency(-entry.amount)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>,
                    document.body,
                )}
        </div>
    );
};
