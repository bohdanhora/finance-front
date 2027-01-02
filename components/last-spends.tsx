"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { TransactionType, UpdateTransactionPayload } from "types/transactions";
import { createDateString, createTimeString, formatCurrency } from "lib/utils";
import { TransactionEnum } from "constants/index";
import useStore from "store/general";

import { ArrowDownUp, ArrowLeftRight, CalendarDays, Download, Pencil, Search, Trash2, X } from "lucide-react";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { twMerge } from "lib/tw";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "./ui/button";
import Cookies from "js-cookie";
import { useClearData, useDeleteTransaction, useRestoreTransaction, useUpdateTransaction } from "api/main";
import { UndoToast } from "components/undo-toast";
import { PendingOperations } from "components/pending-operations";
import { toast } from "react-toastify";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "./ui/dialog";
import { Checkbox } from "./ui/checkbox";
import { CheckedState } from "@radix-ui/react-checkbox";
import { EditTransactionDialog } from "./dialogs/edit-transaction";
import { BankDetailsDialog } from "./bank-details";
import { RowMenu } from "./row-menu";
import { isEssentialTransaction } from "lib/essential-category";
import { toMoneyInput } from "lib/money";
import { ExportReportDialog } from "./dialogs/export-report";
import { getCurrencySymbol } from "lib/currency";
import { CategoryBadge } from "components/categories/category-icon";
import { getCategoryLabel } from "constants/categories";
import {
    ALL_CARDS,
    cardIdOf,
    findCardById,
    isTransfer,
    resolveCardFilter,
    transactionsForCard,
    transferDirection,
} from "lib/cards";
import { CardFilter } from "components/cards/card-filter";
import {
    EMPTY_OPERATION_FILTERS,
    OperationFilters,
    OperationFiltersButton,
    countOperationFilters,
    matchesOperationFilters,
} from "./operation-filters";
import { CardSwatch, useCardName } from "components/cards/card-face";
import { listMonths, toMonthKey } from "lib/statistics";
import { cardsKeptByBank } from "lib/monobank-sync";
import { formatDayHeading, formatMonthKey } from "lib/date-locale";

const TYPE_FILTERS = ["all", TransactionEnum.EXPENSE, TransactionEnum.INCOME, TransactionEnum.TRANSFER] as const;
const SORT_ORDERS = ["newest", "oldest", "largest", "smallest"] as const;

type TypeFilter = (typeof TYPE_FILTERS)[number];
type SortOrder = (typeof SORT_ORDERS)[number];

const compareBy: Record<SortOrder, (a: TransactionType, b: TransactionType) => number> = {
    newest: (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    oldest: (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    largest: (a, b) => b.value - a.value,
    smallest: (a, b) => a.value - b.value,
};

export const LastSpends = ({ limit }: { limit?: number } = {}) => {
    const compact = limit !== undefined;
    const store = useStore();
    const userCurrency = store.userCurrency;

    const userId = Cookies.get("userId") || "";

    const locale = useLocale();
    const t = useTranslations("transactions");
    const tCategory = useTranslations("categories");
    const tErr = useTranslations("errors");
    const tCards = useTranslations("cards");
    const cardName = useCardName();
    const categoryLabel = useCallback((category: string) => getCategoryLabel(category, tCategory), [tCategory]);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [selectedMonth, setSelectedMonth] = useState("all");
    const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
    const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
    const [advancedFilters, setAdvancedFilters] = useState<OperationFilters>(EMPTY_OPERATION_FILTERS);
    const [currentPage, setCurrentPage] = useState(1);
    const [clearTotalsChck, setClearTotalsChck] = useState<CheckedState>(false);
    const [clearDialogOpen, setClearDialogOpen] = useState(false);
    const [reportDialogOpen, setReportDialogOpen] = useState(false);

    const [editingTx, setEditingTx] = useState<TransactionType | null>(null);
    const [detailsTx, setDetailsTx] = useState<TransactionType | null>(null);
    const [editOpen, setEditOpen] = useState(false);

    const { mutateAsync: clearDataMutation, isPending: clearDataPending } = useClearData();
    const { mutateAsync: deleteTransaction } = useDeleteTransaction();
    const { mutateAsync: restoreTransaction } = useRestoreTransaction();
    const { mutateAsync: updateTransaction } = useUpdateTransaction();

    const ITEMS_PER_PAGE = 20;

    const cardTransactions = useMemo(
        () => transactionsForCard(store.transactions, store.selectedCardId, store.cards),
        [store.cards, store.selectedCardId, store.transactions],
    );
    const showCardColumn = store.cards.length > 1;

    const transferLabel = useCallback(
        (tx: TransactionType) =>
            `${cardName(findCardById(store.cards, tx.cardId))} → ${cardName(findCardById(store.cards, tx.toCardId))}`,
        [cardName, store.cards],
    );

    const months = useMemo(() => listMonths(cardTransactions), [cardTransactions]);

    const scopedTransactions = useMemo(
        () =>
            cardTransactions.filter(
                (tx) =>
                    (selectedMonth === "all" || toMonthKey(tx.date) === selectedMonth) &&
                    (typeFilter === "all" || tx.transactionType === typeFilter) &&
                    matchesOperationFilters(tx, advancedFilters),
            ),
        [advancedFilters, cardTransactions, selectedMonth, typeFilter],
    );

    const filteredTransactions = useMemo(() => {
        const normalized = searchTerm.toLocaleLowerCase();
        return scopedTransactions
            .filter((tx: TransactionType) => {
                if (isTransfer(tx)) {
                    return (
                        selectedCategory === "all" &&
                        (tx.description.toLocaleLowerCase().includes(normalized) ||
                            transferLabel(tx).toLocaleLowerCase().includes(normalized))
                    );
                }
                const matchesCategory = selectedCategory === "all" || tx.categorie === selectedCategory;
                const matchesSearch =
                    tx.description.toLocaleLowerCase().includes(normalized) ||
                    [tx.bankDetails?.description, tx.bankDetails?.counterName, tx.bankDetails?.comment].some((part) =>
                        part?.toLocaleLowerCase().includes(normalized),
                    ) ||
                    categoryLabel(tx.categorie).toLocaleLowerCase().includes(normalized);
                return matchesCategory && matchesSearch;
            })
            .map((tx, index) => ({ tx, index }))
            .sort(
                (a, b) =>
                    compareBy[sortOrder](a.tx, b.tx) ||
                    (sortOrder === "oldest" ? b.index - a.index : a.index - b.index),
            )
            .map(({ tx }) => tx);
    }, [categoryLabel, scopedTransactions, searchTerm, selectedCategory, sortOrder, transferLabel]);

    const uniqueCategories = [
        ...new Set(scopedTransactions.filter((tx) => !isTransfer(tx)).map((tx) => tx.categorie)),
    ].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b)));
    const essentialPaymentTransactionIds = useMemo(
        () =>
            new Set(
                [...store.essentialsArray, ...store.nextMonthEssentialsArray]
                    .map((item) => item.paymentTransactionId)
                    .filter((id): id is string => Boolean(id)),
            ),
        [store.essentialsArray, store.nextMonthEssentialsArray],
    );

    const cardFilterActive = resolveCardFilter(store.selectedCardId, store.cards) !== ALL_CARDS;
    const filtersActive =
        selectedMonth !== "all" ||
        typeFilter !== "all" ||
        selectedCategory !== "all" ||
        searchTerm !== "" ||
        cardFilterActive ||
        countOperationFilters(advancedFilters) > 0;

    const filteredTotals = useMemo(
        () =>
            filteredTransactions.reduce(
                (acc, tx) => {
                    if (tx.transactionType === TransactionEnum.INCOME) acc.income += tx.value;
                    if (tx.transactionType === TransactionEnum.EXPENSE) acc.expense += tx.value;
                    return acc;
                },
                { income: 0, expense: 0 },
            ),
        [filteredTransactions],
    );

    const totalPages = Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE);

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchTerm(e.target.value);
        setCurrentPage(1);
    };

    const handleCategoryChange = (val: string) => {
        setSelectedCategory(val);
        setCurrentPage(1);
    };

    const handleMonthChange = (val: string) => {
        setSelectedMonth(val);
        setSelectedCategory("all");
        setCurrentPage(1);
    };

    const handleTypeChange = (val: TypeFilter) => {
        setTypeFilter(val);
        setSelectedCategory("all");
        setCurrentPage(1);
    };

    const handleAdvancedChange = (val: OperationFilters) => {
        setAdvancedFilters(val);
        setSelectedCategory("all");
        setCurrentPage(1);
    };

    const handleSortChange = (val: string) => {
        setSortOrder(val as SortOrder);
        setCurrentPage(1);
    };

    const resetFilters = () => {
        setSearchTerm("");
        setSelectedCategory("all");
        setSelectedMonth("all");
        setTypeFilter("all");
        setSortOrder("newest");
        setAdvancedFilters(EMPTY_OPERATION_FILTERS);
        if (cardFilterActive) store.setSelectedCardId(ALL_CARDS);
        setCurrentPage(1);
    };

    const clearDataHandle = async () => {
        if (!userId) {
            toast.error(tErr("noUserId"));
            return;
        }
        const res = await clearDataMutation({ clearTotals: Boolean(clearTotalsChck) });

        if (res.clearedTransactions) {
            store.setTransactions([]);
        }

        if (res.clearedTotals) {
            store.setTotalAmount(0);
            store.setTotalIncome(0);
            store.setTotalSpend(0);
            store.setNextMonthTotalAmount(0);
            if (res.essentialsArray) store.setEssentialsArray(res.essentialsArray);
            if (res.nextMonthEssentialsArray) store.setNextMonthEssentialsArray(res.nextMonthEssentialsArray);
            if (res.expectedIncomes) store.setExpectedIncomes(res.expectedIncomes);
        }
        if (res.updatedSavingsOperations) {
            store.setSavingsOperations(res.updatedSavingsOperations);
        }
        if (res.updatedCards) store.setCards(res.updatedCards);

        if (clearTotalsChck) {
            localStorage.removeItem("currency");
        }

        if (res.message) {
            toast.success(res.message);
        }

        setClearTotalsChck(false);
        setClearDialogOpen(false);
    };

    const paginatedTransactions = useMemo(() => {
        if (limit !== undefined) return filteredTransactions.slice(0, limit);
        return filteredTransactions.slice(0, currentPage * ITEMS_PER_PAGE);
    }, [filteredTransactions, currentPage, limit]);

    const hasMore = !compact && currentPage < totalPages;
    const sentinelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!hasMore || !sentinel) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setCurrentPage((page) => Math.min(page + 1, totalPages));
                }
            },
            { rootMargin: "600px 0px" },
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, currentPage, totalPages]);

    const handleDeleteTransaction = async (transactionId: string) => {
        const deleted = store.transactions.find((tx) => tx.id === transactionId);
        const cardsBefore = store.cards;
        const res = await deleteTransaction({ transactionId: transactionId });
        const keptByBank = cardsKeptByBank(deleted, cardsBefore, res.updatedCards ?? []);
        if (res.updatedItems) {
            store.setTransactions(res.updatedItems);
        }

        store.applyServerUpdate(res);
        store.setSavingsOperations(res.updatedSavingsOperations);

        const undo = async () => {
            const restored = await restoreTransaction({ transactionId });
            store.setTransactions(restored.updatedItems);
            store.applyServerUpdate(restored);
            store.setSavingsOperations(restored.updatedSavingsOperations);
            toast.success(t("restoredToast"));
        };

        toast(
            ({ closeToast }) => (
                <UndoToast
                    message={
                        keptByBank.length
                            ? t("deletedBankToast", { cards: keptByBank.map(cardName).join(", ") })
                            : t("deletedToast")
                    }
                    action={t("undo")}
                    onUndo={() => void undo().catch(() => undefined)}
                    closeToast={closeToast}
                />
            ),
            { autoClose: 8000 },
        );
    };

    if (!store.transactions.length || (compact && !cardTransactions.length)) {
        return (
            <>
                <PendingOperations className="mt-0 mb-4" />
                <div className="panel border-dashed px-4 py-10 text-center">
                    <p className="text-sm font-medium">{t("noSpends")}</p>
                    <p className="text-ink-faint mx-auto mt-1.5 max-w-sm text-sm">{t("noTransactionsHint")}</p>
                </div>
            </>
        );
    }

    const symbol = getCurrencySymbol(userCurrency);
    const groupByDay = sortOrder === "newest" || sortOrder === "oldest";
    const daySpend = new Map<string, number>();
    filteredTransactions.forEach((tx) => {
        if (tx.transactionType !== TransactionEnum.EXPENSE) return;
        const key = createDateString(new Date(tx.date));
        daySpend.set(key, (daySpend.get(key) ?? 0) + tx.value);
    });
    const rows = paginatedTransactions.map((tx, index) => {
        const day = createDateString(new Date(tx.date));
        const previous = paginatedTransactions[index - 1];
        return {
            tx,
            day,
            dayHeading: formatDayHeading(tx.date, locale),
            daySpent: daySpend.get(day) ?? 0,
            showDay: groupByDay && (!previous || createDateString(new Date(previous.date)) !== day),
        };
    });

    return (
        <div className="w-full">
            {!compact && (
                <>
                    <div className="flex flex-col gap-2 md:flex-row md:items-center">
                        <div className="relative min-w-0 flex-1">
                            <Search className="text-ink-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                            <Input
                                type="search"
                                enterKeyHint="search"
                                placeholder={t("searchPlaceholder")}
                                value={searchTerm}
                                onChange={handleSearchChange}
                                className="pl-9"
                            />
                        </div>
                        <div className="flex gap-2">
                            <Select
                                value={selectedCategory}
                                onValueChange={handleCategoryChange}
                                disabled={typeFilter === TransactionEnum.TRANSFER}
                            >
                                <SelectTrigger className="min-w-0 flex-1 md:w-48 md:flex-none">
                                    <SelectValue placeholder={t("allCategories")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{t("allCategories")}</SelectItem>
                                    {uniqueCategories.map((cat) => (
                                        <SelectItem key={cat} value={cat}>
                                            {categoryLabel(cat)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <OperationFiltersButton value={advancedFilters} onChange={handleAdvancedChange} />
                            <Button
                                variant="outline"
                                onClick={() => setReportDialogOpen(true)}
                                className="h-11 sm:h-10"
                                aria-label={t("exportPdf")}
                                title={t("exportPdf")}
                            >
                                <Download className="size-3.5" />
                                <span className="hidden lg:inline">{t("exportPdf")}</span>
                            </Button>
                            <ExportReportDialog open={reportDialogOpen} onOpenChange={setReportDialogOpen} />
                            <Dialog
                                open={clearDialogOpen}
                                onOpenChange={(nextOpen) => {
                                    if (!nextOpen) setClearTotalsChck(false);
                                    setClearDialogOpen(nextOpen);
                                }}
                            >
                                <DialogTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        className="hover:bg-signal-wash hover:text-signal h-11 sm:h-10"
                                        aria-label={t("clearDataTitle")}
                                        title={t("clearDataTitle")}
                                    >
                                        <Trash2 className="size-3.5" />
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>{t("clearDataConfirmation")}</DialogTitle>
                                        <DialogDescription>{t("clearDataWarning")}</DialogDescription>
                                    </DialogHeader>
                                    <label className="border-rule flex cursor-pointer items-start gap-3 rounded-xl border p-3">
                                        <Checkbox
                                            id="clearTotals"
                                            checked={clearTotalsChck}
                                            className="mt-0.5"
                                            onCheckedChange={(checked) => setClearTotalsChck(checked)}
                                        />
                                        <span className="text-sm leading-relaxed">{t("clearTotalsLabel")}</span>
                                    </label>
                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button variant="secondary">{t("cancel")}</Button>
                                        </DialogClose>
                                        <Button
                                            variant="destructive"
                                            disabled={clearDataPending}
                                            onClick={clearDataHandle}
                                        >
                                            {t("clearDataTitle")}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 md:flex md:items-center">
                        <CardFilter className="min-w-0 sm:w-full md:w-48" />
                        <Select value={selectedMonth} onValueChange={handleMonthChange}>
                            <SelectTrigger
                                className="w-full min-w-0 *:data-[slot=select-value]:flex-1 md:w-48"
                                aria-label={t("month")}
                            >
                                <CalendarDays className="size-3.5" />
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("allMonths")}</SelectItem>
                                {months.map((month) => (
                                    <SelectItem key={month} value={month}>
                                        {formatMonthKey(month, locale)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={sortOrder} onValueChange={handleSortChange}>
                            <SelectTrigger
                                className={twMerge(
                                    "w-full min-w-0 *:data-[slot=select-value]:flex-1 md:order-last md:w-48",
                                    showCardColumn && "col-span-2",
                                )}
                                aria-label={t("sort")}
                            >
                                <ArrowDownUp className="size-3.5" />
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {SORT_ORDERS.map((order) => (
                                    <SelectItem key={order} value={order}>
                                        {t(`sorts.${order}`)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <div
                            role="radiogroup"
                            className="bg-wash col-span-2 flex h-11 min-w-0 gap-1 rounded-xl p-1 sm:h-10 md:flex-1"
                        >
                            {TYPE_FILTERS.map((type) => (
                                <button
                                    key={type}
                                    type="button"
                                    role="radio"
                                    aria-checked={typeFilter === type}
                                    onClick={() => handleTypeChange(type)}
                                    className={twMerge(
                                        "text-ink-muted hover:text-ink min-w-0 flex-1 truncate rounded-lg px-2 text-xs transition-colors",
                                        typeFilter === type && "bg-surface text-ink shadow-lg",
                                    )}
                                >
                                    {t(`types.${type}`)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filtersActive && (
                        <div className="border-rule mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b pb-3">
                            <span className="label">{t("count", { count: filteredTransactions.length })}</span>
                            {filteredTotals.income > 0 && (
                                <span className="font-mono text-sm tabular-nums">
                                    <span className="label mr-2">{t("totalIncome")}</span>
                                    <span className="text-good">+{formatCurrency(filteredTotals.income)}</span>{" "}
                                    <span className="text-ink-faint">{symbol}</span>
                                </span>
                            )}
                            {filteredTotals.expense > 0 && (
                                <span className="font-mono text-sm tabular-nums">
                                    <span className="label mr-2">{t("totalSpend")}</span>-
                                    {formatCurrency(filteredTotals.expense)}{" "}
                                    <span className="text-ink-faint">{symbol}</span>
                                </span>
                            )}
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="label hover:text-accent ml-auto inline-flex items-center gap-1 transition-colors"
                            >
                                <X className="size-3" />
                                {t("resetFilters")}
                            </button>
                        </div>
                    )}
                </>
            )}

            <PendingOperations />
            <ul className={compact ? undefined : "mt-4"}>
                {rows.map(({ tx, day, dayHeading, daySpent, showDay }) => {
                    const transfer = isTransfer(tx);
                    const income = !transfer && tx.transactionType === TransactionEnum.INCOME;
                    const locked = essentialPaymentTransactionIds.has(tx.id) || Boolean(tx.savingsOperationId);
                    const editable = !transfer && !locked;
                    const deletable = transfer || !essentialPaymentTransactionIds.has(tx.id);
                    const sign = transfer
                        ? { in: "+", out: "-", between: "" }[transferDirection(tx, store.selectedCardId, store.cards)]
                        : income
                          ? "+"
                          : "-";
                    const time = createTimeString(tx.date);
                    const cardSkin = findCardById(store.cards, transfer ? tx.cardId : cardIdOf(tx, store.cards))?.skin;

                    return (
                        <li key={tx.id}>
                            {showDay && (
                                <div className="mt-6 mb-1 flex items-baseline justify-between gap-3 px-2">
                                    <p className="text-ink-muted text-sm font-medium first-letter:uppercase">
                                        {dayHeading}
                                    </p>
                                    {daySpent > 0 && (
                                        <p className="text-ink-faint pr-11 font-mono text-xs tabular-nums md:pr-10">
                                            -{formatCurrency(daySpent)} {symbol}
                                        </p>
                                    )}
                                </div>
                            )}
                            <RowMenu
                                title={
                                    transfer
                                        ? tx.description || transferLabel(tx)
                                        : tx.description || categoryLabel(tx.categorie)
                                }
                                onEdit={
                                    editable
                                        ? () => {
                                              setEditingTx(tx);
                                              setEditOpen(true);
                                          }
                                        : undefined
                                }
                                onRemove={deletable ? () => handleDeleteTransaction(tx.id) : undefined}
                                copyValue={toMoneyInput(tx.value)}
                            >
                                <div className="group hover:bg-surface data-[state=open]:bg-surface flex items-center gap-2 rounded-2xl py-2 pl-2 transition-colors">
                                    <button
                                        type="button"
                                        disabled={!editable && !tx.bankDetails}
                                        onClick={() => {
                                            if (!editable) {
                                                setDetailsTx(tx);
                                                return;
                                            }
                                            setEditingTx(tx);
                                            setEditOpen(true);
                                        }}
                                        aria-label={editable ? t("edit") : undefined}
                                        className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
                                    >
                                        <CategoryBadge
                                            category={transfer ? "transfers" : tx.categorie}
                                            icon={transfer ? <ArrowLeftRight className="size-4.5" /> : undefined}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">
                                                {transfer
                                                    ? tx.description || transferLabel(tx)
                                                    : tx.description || categoryLabel(tx.categorie)}
                                            </span>
                                            <span className="text-ink-faint mt-0.5 flex min-w-0 items-center gap-1.5 text-xs">
                                                {(showCardColumn || transfer) && (
                                                    <CardSwatch skin={cardSkin} className="size-2" />
                                                )}
                                                <span className="truncate">
                                                    {transfer ? tCards("betweenCards") : categoryLabel(tx.categorie)}
                                                    {!transfer &&
                                                        isEssentialTransaction(tx) &&
                                                        ` · ${t("essentialMark")}`}
                                                    {tx.source === "monobank" && ` · ${t("monobankMark")}`}
                                                </span>
                                                {(!groupByDay || time) && (
                                                    <span className="shrink-0 tabular-nums">
                                                        · {[!groupByDay && day, time].filter(Boolean).join(" ")}
                                                    </span>
                                                )}
                                                {editable && (
                                                    <Pencil className="size-2.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                                                )}
                                            </span>
                                        </span>
                                        <span
                                            className={twMerge(
                                                "shrink-0 text-right font-mono text-sm font-medium tabular-nums",
                                                income && "text-good",
                                                transfer && "text-ink-muted",
                                            )}
                                        >
                                            {sign}
                                            {formatCurrency(tx.value)} <span className="text-ink-faint">{symbol}</span>
                                        </span>
                                    </button>
                                    {deletable ? (
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteTransaction(tx.id)}
                                            aria-label={t("delete")}
                                            className="text-ink-faint hover:bg-signal-wash hover:text-signal inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors md:size-8 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    ) : (
                                        <span className="size-9 shrink-0 md:size-8" />
                                    )}
                                </div>
                            </RowMenu>
                        </li>
                    );
                })}
            </ul>

            {filteredTransactions.length === 0 && (
                <p className="text-ink-faint border-rule border-b py-8 text-center text-sm">{t("noMatchingTx")}</p>
            )}

            {hasMore && (
                <div ref={sentinelRef} className="flex justify-center py-6" aria-hidden="true">
                    <span className="border-rule border-t-accent size-5 animate-spin rounded-full border-2" />
                </div>
            )}
            <BankDetailsDialog transaction={detailsTx} onClose={() => setDetailsTx(null)} />
            <EditTransactionDialog
                transaction={editingTx}
                open={editOpen}
                onOpenChange={setEditOpen}
                onSubmit={async (data) => {
                    if (!editingTx) return;

                    const payload: UpdateTransactionPayload = {
                        transactionId: editingTx.id,
                        value: Number(data.value),
                        categorie: data.categories,
                        date: data.date.toISOString(),
                        description: data.description || "",
                        transactionType: editingTx.transactionType,
                        savingsStorage: data.categories === "savings" ? data.savingsStorage : undefined,
                        savingsCurrency: data.categories === "savings" ? data.savingsCurrency : undefined,
                        savingsAmount: data.savingsAmount,
                        cardId: data.cardId,
                        countsTransferLimit: data.countsTransferLimit,
                        essentialId: data.essentialId,
                    };

                    const res = await updateTransaction(payload);

                    store.setTransactions(res.updatedItems);
                    if (res.updatedEssentials) store.setEssentialsArray(res.updatedEssentials);
                    store.applyServerUpdate(res);
                    store.setSavingsOperations(res.updatedSavingsOperations);

                    toast.success(data.essentialId ? t("essentialLinkedToast") : res.message);

                    setEditOpen(false);
                }}
            />
        </div>
    );
};
