"use client";

import { Fragment, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, Focus, Gauge, Search, X } from "lucide-react";

import { twMerge } from "lib/tw";
import { categoryColorVar } from "lib/category-color";
import { formatCurrency, createDateString } from "lib/utils";
import {
    byCategory,
    categoryDeltas,
    categoryDetails,
    categoryHistory,
    descriptionKey,
    groupByDescription,
    hiddenSummary,
    searchTransactions,
    type CategoryDelta,
    type MonthKey,
} from "lib/statistics";
import { formatMonthKey } from "lib/date-locale";
import { getCategoryLabel } from "constants/categories";
import { TransactionEnum } from "constants/index";
import { CategoryBadge } from "components/categories/category-icon";
import { RowMenu } from "components/row-menu";
import { Button } from "components/ui/button";
import { Input } from "components/ui/input";
import { ViewSwitcher } from "components/charts/view-switcher";
import { CategoryLimitDialog } from "components/charts/category-limit-dialog";
import { ApproxAmount } from "components/approx-amount";
import { TransactionType } from "types/transactions";

const GROUP_LIMIT = 8;
const PURCHASE_PAGE = 20;

type Mode = "categories" | "merchants" | "purchases";
type PurchaseOrder = "value" | "date";

type Props = {
    transactions: TransactionType[];
    periodTransactions: TransactionType[];
    previousTransactions: TransactionType[];
    historyTransactions: TransactionType[];
    historyMonth: MonthKey;
    hidden: ReadonlySet<string>;
    hiddenTransactions: TransactionType[];
    onToggleTransaction: (id: string) => void;
    onHideTransactions: (ids: string[]) => void;
    onShowEverything: () => void;
    limits: Record<string, number>;
    showLimits: boolean;
    onToggle: (category: string) => void;
    onShowOnly: (category: string) => void;
    onSetLimit: (category: string, limit: number | null) => void;
    currencySymbol: string;
};

const useMoney = (symbol: string) => (value: number) => `${formatCurrency(value)} ${symbol}`;

const Delta = ({ delta, money }: { delta?: CategoryDelta; money: (value: number) => string }) => {
    const t = useTranslations("statistics");
    if (!delta) return null;
    if (delta.previous === 0) return <span className="text-ink-faint">{t("newInPeriod")}</span>;
    if (Math.abs(delta.change) < 0.01) return <span className="text-ink-faint">{t("sameAsBefore")}</span>;

    const up = delta.change > 0;
    const Icon = up ? ArrowUp : ArrowDown;
    return (
        <span
            className={twMerge("inline-flex items-center gap-0.5", up ? "text-signal" : "text-good")}
            title={t("deltaHint", { amount: money(delta.previous) })}
        >
            <Icon className="size-3" />
            {money(Math.abs(delta.change))}
        </span>
    );
};

const CategoryTrend = ({
    transactions,
    category,
    month,
    money,
}: {
    transactions: TransactionType[];
    category: string;
    month: MonthKey;
    money: (value: number) => string;
}) => {
    const t = useTranslations("statistics");
    const locale = useLocale();
    const { points, average } = useMemo(
        () => categoryHistory(transactions, category, month),
        [transactions, category, month],
    );
    const max = Math.max(...points.map((point) => point.value), 1);
    const current = points[points.length - 1]?.value ?? 0;
    const difference = average > 0 ? Math.round(((current - average) / average) * 100) : null;

    return (
        <div className="border-rule flex flex-wrap items-end gap-x-6 gap-y-3 border-b py-3 pr-3">
            <div className="flex h-16 items-end gap-1.5" aria-hidden="true">
                {points.map((point, index) => (
                    <div key={point.month} className="flex w-8 flex-col items-center gap-1">
                        <span
                            className={twMerge(
                                "w-full",
                                index === points.length - 1 ? "bg-accent" : "bg-ink-faint opacity-40",
                            )}
                            style={{ height: `${Math.max((point.value / max) * 44, point.value > 0 ? 2 : 0)}px` }}
                        />
                        <span className="text-ink-faint text-xs">{formatMonthKey(point.month, locale, "short")}</span>
                    </div>
                ))}
            </div>
            <div className="min-w-48 flex-1 text-xs">
                <p className="label">{t("lastSixMonths")}</p>
                <p className="mt-1">
                    {average > 0 ? t("usualMonth", { amount: money(average) }) : t("noHistory")}
                    {difference !== null && difference !== 0 && (
                        <span className={twMerge("ml-2", difference > 0 ? "text-signal" : "text-good")}>
                            {difference > 0
                                ? t("aboveUsual", { percent: difference })
                                : t("belowUsual", { percent: Math.abs(difference) })}
                        </span>
                    )}
                </p>
            </div>
        </div>
    );
};

const HideButton = ({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) => (
    <Button
        variant="ghost"
        size="icon-sm"
        className={twMerge("text-ink-faint hover:text-ink shrink-0", className)}
        aria-label={label}
        title={label}
        onClick={onClick}
    >
        <EyeOff className="size-4" />
    </Button>
);

const PurchaseRow = ({
    tx,
    money,
    categoryLabel,
    onHide,
    hideLabel,
    compact = false,
}: {
    tx: TransactionType;
    money: (value: number) => string;
    categoryLabel: (category: string) => string;
    onHide: (id: string) => void;
    hideLabel: string;
    compact?: boolean;
}) => (
    <li className="border-rule flex items-center gap-3 border-b py-2.5 last:border-b-0">
        {!compact && <CategoryBadge category={tx.categorie} className="size-8 rounded-lg" iconClassName="size-4" />}
        <div className="min-w-0 flex-1">
            <p className="truncate text-sm">{tx.description || categoryLabel(tx.categorie)}</p>
            <p className="text-ink-faint mt-0.5 text-xs">
                {compact
                    ? createDateString(new Date(tx.date))
                    : `${categoryLabel(tx.categorie)} · ${createDateString(new Date(tx.date))}`}
            </p>
        </div>
        <span className="shrink-0 font-mono text-xs tabular-nums">-{money(tx.value)}</span>
        <HideButton label={hideLabel} onClick={() => onHide(tx.id)} />
    </li>
);

const GroupList = ({
    transactions,
    category,
    money,
    categoryLabel,
    onHide,
    onHideMany,
    footer,
}: {
    transactions: TransactionType[];
    category: string;
    money: (value: number) => string;
    categoryLabel: (category: string) => string;
    onHide: (id: string) => void;
    onHideMany: (ids: string[]) => void;
    footer?: React.ReactNode;
}) => {
    const t = useTranslations("statistics");
    const [expanded, setExpanded] = useState(false);
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const groups = useMemo(() => categoryDetails(transactions, category), [transactions, category]);
    const members = useMemo(() => {
        const map = new Map<string, TransactionType[]>();
        transactions
            .filter((tx) => tx.categorie === category && tx.transactionType === TransactionEnum.EXPENSE)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .forEach((tx) => {
                const key = descriptionKey(tx.description ?? "");
                map.set(key, [...(map.get(key) ?? []), tx]);
            });
        return map;
    }, [transactions, category]);
    const shown = expanded ? groups : groups.slice(0, GROUP_LIMIT);
    const hasMore = groups.length > GROUP_LIMIT;

    return (
        <>
            <ul>
                {shown.map((group) => {
                    const items = members.get(group.key) ?? [];
                    const several = items.length > 1;
                    const isOpen = several && openGroup === group.key;
                    return (
                        <li key={group.key} className="border-rule border-b last:border-b-0">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={!several}
                                    aria-expanded={several ? isOpen : undefined}
                                    onClick={() =>
                                        setOpenGroup((current) => (current === group.key ? null : group.key))
                                    }
                                    className="enabled:hover:bg-wash flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-1 text-left transition-colors enabled:cursor-pointer"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className={twMerge("truncate text-sm", !group.label && "text-ink-faint")}>
                                            {group.label || t("noDescription")}
                                        </p>
                                        <p className="text-ink-faint mt-0.5 flex items-center gap-1 text-xs">
                                            <span className="min-w-0">
                                                {t("purchases", { count: group.count })} ·{" "}
                                                {several
                                                    ? t("lastPurchase", {
                                                          date: createDateString(new Date(group.lastDate)),
                                                      })
                                                    : createDateString(new Date(group.lastDate))}
                                            </span>
                                            {several && (
                                                <ChevronDown
                                                    className={twMerge(
                                                        "size-3 shrink-0 transition-transform",
                                                        isOpen && "text-accent rotate-180",
                                                    )}
                                                />
                                            )}
                                        </p>
                                    </div>
                                    <span className="text-ink-faint shrink-0 font-mono max-sm:hidden text-2xs tabular-nums">
                                        {group.percent}%
                                    </span>
                                    <span className="shrink-0 sm:w-28 text-right font-mono text-xs tabular-nums">
                                        {money(group.value)}
                                    </span>
                                </button>
                                <HideButton
                                    className="size-9"
                                    label={several ? t("hideGroup") : t("hideTransaction")}
                                    onClick={() => onHideMany(items.map((tx) => tx.id))}
                                />
                            </div>
                            {isOpen && (
                                <ul className="border-rule mb-2 border-l pl-4">
                                    {items.map((tx) => (
                                        <PurchaseRow
                                            key={tx.id}
                                            tx={tx}
                                            money={money}
                                            categoryLabel={categoryLabel}
                                            onHide={onHide}
                                            hideLabel={t("hideTransaction")}
                                            compact
                                        />
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
            {(hasMore || footer) && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
                    {hasMore && (
                        <Button variant="link" size="sm" onClick={() => setExpanded((value) => !value)}>
                            {expanded ? t("showLess") : t("showAllGroups", { count: groups.length })}
                        </Button>
                    )}
                    {footer}
                </div>
            )}
        </>
    );
};

const HiddenPanel = ({
    categories,
    transactions,
    total,
    money,
    categoryLabel,
    onShowCategory,
    onShowTransaction,
    onShowEverything,
}: {
    categories: { name: string; value: number }[];
    transactions: TransactionType[];
    total: number;
    money: (value: number) => string;
    categoryLabel: (category: string) => string;
    onShowCategory: (category: string) => void;
    onShowTransaction: (id: string) => void;
    onShowEverything: () => void;
}) => {
    const t = useTranslations("statistics");
    const [open, setOpen] = useState(false);
    const summary = [
        categories.length ? t("hiddenCategoriesCount", { count: categories.length }) : null,
        transactions.length ? t("hiddenOperationsCount", { count: transactions.length }) : null,
    ]
        .filter(Boolean)
        .join(" · ");

    const returnButton = (label: string, onClick: () => void) => (
        <Button
            variant="ghost"
            size="sm"
            className="text-ink-muted hover:text-accent shrink-0"
            aria-label={label}
            title={label}
            onClick={onClick}
        >
            <Eye className="size-3.5" />
            <span className="max-sm:hidden">{t("returnItem")}</span>
        </Button>
    );

    const row = (
        key: string,
        category: string,
        title: string,
        subtitle: string | null,
        amount: string,
        onReturn: () => void,
    ) => (
        <li key={key} className="border-rule flex items-center gap-3 border-b py-1.5 last:border-b-0">
            <CategoryBadge category={category} className="size-8 rounded-lg opacity-60" iconClassName="size-4" />
            <div className="min-w-0 flex-1">
                <p className="text-ink-muted truncate text-sm">{title}</p>
                {subtitle && <p className="text-ink-faint mt-0.5 truncate text-xs">{subtitle}</p>}
            </div>
            <span className="text-ink-faint shrink-0 font-mono text-xs tabular-nums">{amount}</span>
            {returnButton(t("showCategory"), onReturn)}
        </li>
    );

    return (
        <div className="border-rule mt-6 rounded-card border">
            <div className="flex items-center gap-2 p-2 pl-3">
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen((value) => !value)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-1 text-left"
                >
                    <span className="bg-wash text-ink-faint flex size-8 shrink-0 items-center justify-center rounded-lg">
                        <EyeOff className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2 text-sm">
                            <span className="truncate">{t("excludedTitle")}</span>
                            <span className="text-ink-muted shrink-0 font-mono text-xs tabular-nums">
                                {money(total)}
                            </span>
                        </span>
                        <span className="text-ink-faint block truncate text-xs">{summary}</span>
                    </span>
                    <ChevronDown
                        className={twMerge(
                            "text-ink-faint size-4 shrink-0 transition-transform",
                            open && "text-accent rotate-180",
                        )}
                    />
                </button>
                <Button variant="outline" size="sm" className="shrink-0" onClick={onShowEverything}>
                    {t("returnAll")}
                </Button>
            </div>
            {open && (
                <div className="border-rule border-t px-3 pb-3">
                    {categories.length > 0 && (
                        <>
                            <p className="label mt-3 mb-1">{t("hiddenCategoriesTitle")}</p>
                            <ul>
                                {categories.map((cat) =>
                                    row(cat.name, cat.name, categoryLabel(cat.name), null, money(cat.value), () =>
                                        onShowCategory(cat.name),
                                    ),
                                )}
                            </ul>
                        </>
                    )}
                    {transactions.length > 0 && (
                        <>
                            <p className="label mt-3 mb-1">{t("hiddenTransactionsTitle")}</p>
                            <ul>
                                {transactions.map((tx) =>
                                    row(
                                        tx.id,
                                        tx.categorie,
                                        tx.description || categoryLabel(tx.categorie),
                                        `${categoryLabel(tx.categorie)} · ${createDateString(new Date(tx.date))}`,
                                        `${tx.transactionType === TransactionEnum.EXPENSE ? "-" : "+"}${money(tx.value)}`,
                                        () => onShowTransaction(tx.id),
                                    ),
                                )}
                            </ul>
                        </>
                    )}
                    <p className="text-ink-faint mt-3 text-xs">{t("excludedHint")}</p>
                </div>
            )}
        </div>
    );
};

export const CategoryBreakdown = ({
    transactions,
    periodTransactions,
    previousTransactions,
    historyTransactions,
    historyMonth,
    hidden,
    hiddenTransactions,
    onToggleTransaction,
    onHideTransactions,
    onShowEverything,
    limits,
    showLimits,
    onToggle,
    onShowOnly,
    onSetLimit,
    currencySymbol,
}: Props) => {
    const t = useTranslations("statistics");
    const tCat = useTranslations("categories");
    const categoryLabel = (category: string) => getCategoryLabel(category, tCat);
    const money = useMoney(currencySymbol);

    const [mode, setMode] = useState<Mode>("categories");
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState<string | null>(null);
    const [limitFor, setLimitFor] = useState<string | null>(null);
    const [order, setOrder] = useState<PurchaseOrder>("value");
    const [purchaseCount, setPurchaseCount] = useState(PURCHASE_PAGE);

    const searched = useMemo(
        () => searchTransactions(transactions, query, (name) => getCategoryLabel(name, tCat)),
        [transactions, query, tCat],
    );
    const searchedPrevious = useMemo(
        () => searchTransactions(previousTransactions, query, (name) => getCategoryLabel(name, tCat)),
        [previousTransactions, query, tCat],
    );
    const expenses = useMemo(() => searched.filter((tx) => tx.transactionType === TransactionEnum.EXPENSE), [searched]);
    const categories = useMemo(() => byCategory(searched), [searched]);
    const deltas = useMemo(
        () => categoryDeltas(categories, byCategory(searchedPrevious)),
        [categories, searchedPrevious],
    );
    const merchants = useMemo(() => groupByDescription(searched), [searched]);
    const purchases = useMemo(
        () =>
            [...expenses].sort((a, b) =>
                order === "value" ? b.value - a.value : new Date(b.date).getTime() - new Date(a.date).getTime(),
            ),
        [expenses, order],
    );
    const excluded = useMemo(() => hiddenSummary(periodTransactions, hidden), [periodTransactions, hidden]);
    const hiddenSpent = hiddenTransactions.reduce(
        (sum, tx) => (tx.transactionType === TransactionEnum.EXPENSE ? sum + tx.value : sum),
        0,
    );
    const anythingHidden = excluded.categories.length > 0 || hiddenTransactions.length > 0;

    const total = categories.reduce((sum, category) => sum + category.value, 0);
    const max = categories[0]?.value || 1;
    const toggleOpen = (key: string) => setOpen((current) => (current === key ? null : key));
    const changeMode = (next: Mode) => {
        setMode(next);
        setOpen(null);
        setPurchaseCount(PURCHASE_PAGE);
    };

    const empty = (
        <p className="text-ink-faint py-16 text-center text-sm">
            {query.trim() ? t("nothingFound") : anythingHidden ? t("everythingHidden") : t("noExpenses")}
        </p>
    );

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <ViewSwitcher
                    value={mode}
                    onChange={changeMode}
                    options={[
                        { value: "categories", label: t("modeCategories") },
                        { value: "merchants", label: t("modeMerchants") },
                        { value: "purchases", label: t("modePurchases") },
                    ]}
                />
                <div className="relative min-w-48 flex-1">
                    <Search className="text-ink-faint pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
                    <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={t("searchPlaceholder")}
                        aria-label={t("searchPlaceholder")}
                        className="h-9 pr-9 pl-9"
                    />
                    {query && (
                        <button
                            type="button"
                            aria-label={t("clearSearch")}
                            onClick={() => setQuery("")}
                            className="text-ink-faint hover:text-ink absolute top-1/2 right-2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </div>
            </div>

            <div className="border-rule flex flex-wrap items-end justify-between gap-3 border-b pb-3">
                <span className="label">
                    {query.trim()
                        ? t("foundTotal", { count: expenses.length })
                        : anythingHidden
                          ? t("expenseCounted")
                          : t("expense")}
                </span>
                <span className="flex flex-col items-end gap-0.5">
                    <span className="figure text-figure">
                        {formatCurrency(total)} <span className="text-ink-faint">{currencySymbol}</span>
                    </span>
                    <ApproxAmount value={total} />
                </span>
            </div>

            {categories.length === 0 ? (
                empty
            ) : mode === "categories" ? (
                <ul>
                    {categories.map((cat) => {
                        const isOpen = open === cat.name;
                        const limit = showLimits ? limits[cat.name] : undefined;
                        const over = limit !== undefined && cat.value > limit;
                        return (
                            <Fragment key={cat.name}>
                                <RowMenu
                                    title={categoryLabel(cat.name)}
                                    copyValue={formatCurrency(cat.value)}
                                    actions={[
                                        {
                                            key: "hide",
                                            label: t("hideCategory"),
                                            icon: <EyeOff />,
                                            onSelect: () => onToggle(cat.name),
                                        },
                                        {
                                            key: "only",
                                            label: t("showOnly"),
                                            icon: <Focus />,
                                            onSelect: () => onShowOnly(cat.name),
                                            disabled: categories.length < 2,
                                        },
                                        ...(showLimits
                                            ? [
                                                  {
                                                      key: "limit",
                                                      label: limit ? t("editLimit") : t("setLimit"),
                                                      icon: <Gauge />,
                                                      onSelect: () => setLimitFor(cat.name),
                                                  },
                                              ]
                                            : []),
                                        ...(anythingHidden
                                            ? [
                                                  {
                                                      key: "all",
                                                      label: t("showAll"),
                                                      icon: <Eye />,
                                                      onSelect: onShowEverything,
                                                  },
                                              ]
                                            : []),
                                    ]}
                                >
                                    <li className="border-rule flex items-stretch border-b">
                                        <button
                                            type="button"
                                            aria-expanded={isOpen}
                                            onClick={() => toggleOpen(cat.name)}
                                            className="hover:bg-wash grid min-w-0 flex-1 cursor-pointer grid-cols-12 items-center gap-x-3 gap-y-2 py-3 pr-2 text-left transition-colors"
                                        >
                                            <span className="col-span-7 flex min-w-0 items-center gap-2.5 text-sm sm:col-span-4">
                                                <ChevronDown
                                                    className={twMerge(
                                                        "text-ink-faint size-3.5 shrink-0 transition-transform",
                                                        isOpen && "text-accent rotate-180",
                                                    )}
                                                />
                                                <CategoryBadge
                                                    category={cat.name}
                                                    className="size-8 rounded-lg"
                                                    iconClassName="size-4"
                                                />
                                                <span className="break-words">{categoryLabel(cat.name)}</span>
                                            </span>
                                            <span className="col-span-5 flex flex-col items-end gap-0.5 font-mono text-xs tabular-nums sm:order-last sm:col-span-3">
                                                <span className="whitespace-nowrap">{money(cat.value)}</span>
                                                <span className="flex items-center gap-2 text-3xs whitespace-nowrap">
                                                    <Delta delta={deltas.get(cat.name)} money={money} />
                                                    <span className="text-ink-faint">{cat.percent}%</span>
                                                </span>
                                            </span>
                                            <span className="col-span-12 flex flex-col gap-1 sm:col-span-5">
                                                <span className="bg-wash h-2 overflow-hidden rounded-full">
                                                    <span
                                                        className={twMerge(
                                                            "block h-full rounded-full transition-[width] duration-500",
                                                            over && "bg-signal",
                                                        )}
                                                        style={{
                                                            width: `${Math.min((cat.value / (limit ?? max)) * 100, 100)}%`,
                                                            backgroundColor: over
                                                                ? undefined
                                                                : categoryColorVar(cat.name),
                                                        }}
                                                    />
                                                </span>
                                                {limit !== undefined && (
                                                    <span
                                                        className={twMerge(
                                                            "text-2xs",
                                                            over ? "text-signal" : "text-ink-faint",
                                                        )}
                                                    >
                                                        {t("limitOf", { amount: money(limit) })} ·{" "}
                                                        {over
                                                            ? t("limitOver", { amount: money(cat.value - limit) })
                                                            : t("limitLeft", { amount: money(limit - cat.value) })}
                                                    </span>
                                                )}
                                            </span>
                                        </button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-auto self-stretch"
                                            aria-label={t("hideCategory")}
                                            title={t("hideCategory")}
                                            onClick={() => onToggle(cat.name)}
                                        >
                                            <EyeOff className="size-4" />
                                        </Button>
                                    </li>
                                </RowMenu>
                                {isOpen && (
                                    <li className="border-rule border-b py-2">
                                        <div className="bg-surface border-l-accent border-l-2 pl-4 sm:ml-6">
                                            <CategoryTrend
                                                transactions={historyTransactions}
                                                category={cat.name}
                                                month={historyMonth}
                                                money={money}
                                            />
                                            <GroupList
                                                transactions={searched}
                                                category={cat.name}
                                                money={money}
                                                categoryLabel={categoryLabel}
                                                onHide={onToggleTransaction}
                                                onHideMany={onHideTransactions}
                                                footer={
                                                    showLimits && (
                                                        <Button
                                                            variant="link"
                                                            size="sm"
                                                            onClick={() => setLimitFor(cat.name)}
                                                        >
                                                            <Gauge />
                                                            {limit ? t("editLimit") : t("setLimit")}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        </div>
                                    </li>
                                )}
                            </Fragment>
                        );
                    })}
                </ul>
            ) : mode === "merchants" ? (
                <ul>
                    {merchants.map((group) => {
                        const isOpen = open === group.key;
                        const items = isOpen
                            ? expenses
                                  .filter((tx) => descriptionKey(tx.description ?? "") === group.key)
                                  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                            : [];
                        return (
                            <Fragment key={group.key}>
                                <li className="border-rule border-b">
                                    <button
                                        type="button"
                                        aria-expanded={isOpen}
                                        onClick={() => toggleOpen(group.key)}
                                        className="hover:bg-wash flex w-full cursor-pointer items-center gap-3 py-3 pr-3 text-left transition-colors"
                                    >
                                        <ChevronDown
                                            className={twMerge(
                                                "text-ink-faint size-3.5 shrink-0 transition-transform",
                                                isOpen && "text-accent rotate-180",
                                            )}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p
                                                className={twMerge(
                                                    "truncate text-sm",
                                                    !group.label && "text-ink-faint",
                                                )}
                                            >
                                                {group.label || t("noDescription")}
                                            </p>
                                            <p className="text-ink-faint mt-0.5 truncate text-xs">
                                                {t("purchases", { count: group.count })} ·{" "}
                                                {group.categories.map(categoryLabel).join(", ")}
                                            </p>
                                        </div>
                                        <span className="text-ink-faint shrink-0 font-mono max-sm:hidden text-2xs tabular-nums">
                                            {group.percent}%
                                        </span>
                                        <span className="shrink-0 sm:w-28 text-right font-mono text-xs tabular-nums">
                                            {money(group.value)}
                                        </span>
                                    </button>
                                </li>
                                {isOpen && (
                                    <li className="border-rule border-b py-2">
                                        <ul className="bg-surface border-l-accent border-l-2 pr-3 pl-4 sm:ml-6">
                                            {items.map((tx) => (
                                                <PurchaseRow
                                                    key={tx.id}
                                                    tx={tx}
                                                    money={money}
                                                    categoryLabel={categoryLabel}
                                                    onHide={onToggleTransaction}
                                                    hideLabel={t("hideTransaction")}
                                                />
                                            ))}
                                        </ul>
                                    </li>
                                )}
                            </Fragment>
                        );
                    })}
                </ul>
            ) : (
                <div>
                    <div className="border-rule flex items-center justify-between gap-3 border-b py-2">
                        <span className="label">{t("purchases", { count: purchases.length })}</span>
                        <ViewSwitcher
                            value={order}
                            onChange={setOrder}
                            options={[
                                { value: "value", label: t("byAmount") },
                                { value: "date", label: t("byDate") },
                            ]}
                        />
                    </div>
                    <ul>
                        {purchases.slice(0, purchaseCount).map((tx) => (
                            <PurchaseRow
                                key={tx.id}
                                tx={tx}
                                money={money}
                                categoryLabel={categoryLabel}
                                onHide={onToggleTransaction}
                                hideLabel={t("hideTransaction")}
                            />
                        ))}
                    </ul>
                    {purchases.length > purchaseCount && (
                        <Button
                            variant="link"
                            size="sm"
                            className="mt-3"
                            onClick={() => setPurchaseCount((count) => count + PURCHASE_PAGE)}
                        >
                            {t("showMore", { count: Math.min(PURCHASE_PAGE, purchases.length - purchaseCount) })}
                        </Button>
                    )}
                </div>
            )}

            {anythingHidden && (
                <HiddenPanel
                    categories={excluded.categories}
                    transactions={hiddenTransactions}
                    total={excluded.total + hiddenSpent}
                    money={money}
                    categoryLabel={categoryLabel}
                    onShowCategory={onToggle}
                    onShowTransaction={onToggleTransaction}
                    onShowEverything={onShowEverything}
                />
            )}

            <CategoryLimitDialog
                category={limitFor}
                label={limitFor ? categoryLabel(limitFor) : ""}
                current={limitFor ? limits[limitFor] : undefined}
                currencySymbol={currencySymbol}
                onClose={() => setLimitFor(null)}
                onSave={onSetLimit}
            />
        </div>
    );
};
