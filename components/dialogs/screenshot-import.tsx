"use client";

import { OfflineNote } from "components/offline-status";
import { useRef, useState } from "react";
import Link from "next/link";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, ScanText, X } from "lucide-react";
import { toast } from "react-toastify";
import { v4 as uuidv4 } from "uuid";

import { useCardName } from "components/cards/card-face";
import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "components/ui/dialog";
import { EssentialLinkField } from "components/essential-link-field";
import { formatTimeDraft } from "components/ui/date-picker";
import { Input } from "components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "components/ui/select";
import { TransactionEnum } from "constants/index";
import { getCategoryLabel } from "constants/categories";
import { Routes } from "constants/routes";
import { useAssistantSettings } from "hooks/use-assistant-settings";
import { useExchangeRates } from "hooks/use-exchange-rates";
import { useSubmitTransaction } from "hooks/use-submit-transaction";
import { defaultCardId } from "lib/cards";
import { getCurrencySymbol } from "lib/currency";
import { currentForeignAmount } from "lib/foreign-amount";
import { readScreenshot, ScreenshotImage } from "lib/screenshot-image";
import {
    buildRows,
    guessCard,
    IMPORT_CATEGORIES,
    ImportRow,
    learnMerchants,
    MAX_SCREENSHOTS,
    MERCHANT_MEMORY_KEY,
    MerchantMemory,
    normalizeTime,
    operationDate,
    parseMemory,
    savingOrder,
    screenshotGroups,
    suggestBills,
    withBill,
} from "lib/screenshot-import";
import { twMerge } from "lib/tw";
import { createTimeString, formatCurrency } from "lib/utils";
import useStore from "store/general";
import { ownQueueNow } from "store/offline";
import { EssentialType } from "types/transactions";

type Stage = "pick" | "reading" | "review";

const readMemory = () => {
    try {
        return parseMemory(window.localStorage.getItem(MERCHANT_MEMORY_KEY));
    } catch {
        return {};
    }
};

const writeMemory = (memory: MerchantMemory) => {
    try {
        window.localStorage.setItem(MERCHANT_MEMORY_KEY, JSON.stringify(memory));
    } catch {}
};

export const ScreenshotImportDialog = () => {
    const t = useTranslations("screenshotImport");
    const tCategory = useTranslations("categories");
    const cardName = useCardName();
    const { provider, apiKey, model, baseURL, connected } = useAssistantSettings();
    const cards = useStore((state) => state.cards);
    const currency = useStore((state) => state.userCurrency);
    const cardFilter = useStore((state) => state.selectedCardId);
    const { submit } = useSubmitTransaction();
    const rates = useExchangeRates("sell");

    const [open, setOpen] = useState(false);
    const [stage, setStage] = useState<Stage>("pick");
    const [images, setImages] = useState<ScreenshotImage[]>([]);
    const [rows, setRows] = useState<ImportRow[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const abortRef = useRef<AbortController | null>(null);

    const today = dayjs().format("YYYY-MM-DD");
    const fallbackCard = defaultCardId(cardFilter, cards);
    const symbol = getCurrencySymbol(currency);

    const reset = () => {
        abortRef.current?.abort();
        setStage("pick");
        setImages([]);
        setRows([]);
        setError(null);
    };

    const addFiles = async (files: File[]) => {
        const room = MAX_SCREENSHOTS - images.length;
        const picked = files.filter((file) => file.type.startsWith("image/")).slice(0, room);
        if (files.length > room) toast.info(t("tooMany", { count: MAX_SCREENSHOTS }));
        const read = await Promise.allSettled(picked.map(readScreenshot));
        const ok = read.flatMap((item) => (item.status === "fulfilled" ? [item.value] : []));
        if (ok.length < picked.length) toast.error(t("unreadable"));
        setImages((current) => [...current, ...ok].slice(0, MAX_SCREENSHOTS));
    };

    const scan = async () => {
        if (!images.length || !apiKey || !model) return;
        setStage("reading");
        setError(null);
        const controller = new AbortController();
        abortRef.current = controller;
        try {
            const { scanScreenshots } = await import("api/assistant");
            const operations = await scanScreenshots({
                connection: { provider, apiKey, model, baseURL: baseURL || undefined },
                images: images.map((image) => image.data),
                today,
                signal: controller.signal,
            });
            if (controller.signal.aborted) return;
            const pending = ownQueueNow().map(({ payload }) => ({
                ...payload,
                date: new Date(payload.date).toISOString(),
            }));
            const built = buildRows(operations, [...useStore.getState().transactions, ...pending], {
                today,
                currency,
                memory: readMemory(),
                cardFor: (screenshot) => {
                    const first = operations.find((operation) => operation.screenshot === screenshot);
                    return first ? guessCard(first, cards, fallbackCard) : fallbackCard;
                },
            });
            if (!built.length) {
                setError(t("nothingFound"));
                setStage("pick");
                return;
            }
            setRows(
                suggestBills(built, useStore.getState().essentialsArray, {
                    today,
                    plannedOf,
                }),
            );
            setStage("review");
        } catch (scanError) {
            if (controller.signal.aborted) return;
            const kind = (scanError as { kind?: string })?.kind;
            setError(t(kind === "auth" ? "errorAuth" : kind === "rate" ? "errorRate" : "errorGeneric"));
            setStage("pick");
        }
    };

    const update = (key: string, patch: Partial<ImportRow>) =>
        setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

    const plannedOf = (bill: EssentialType) => currentForeignAmount(bill, currency, rates);

    const setIncluded = (row: ImportRow, include: boolean) => {
        if (!include) {
            update(row.key, { include: false, essentialId: "" });
            return;
        }
        const taken = new Set(rows.map((other) => other.essentialId).filter(Boolean));
        const free = useStore.getState().essentialsArray.filter((bill) => !taken.has(bill.id));
        const [next] = suggestBills([{ ...row, include: true }], free, { today, plannedOf });
        update(row.key, next);
    };

    const toggleType = (row: ImportRow) =>
        update(
            row.key,
            row.type === "income"
                ? { type: "expense", category: "other" }
                : { type: "income", category: "income", essentialId: "" },
        );

    const setScreenshotCard = (screenshot: number, cardId: string) =>
        setRows((current) => current.map((row) => (row.screenshot === screenshot ? { ...row, cardId } : row)));

    const chosen = rows.filter((row) => row.include && row.amount > 0 && row.date <= today && !row.foreign);

    const save = async () => {
        setSaving(true);
        let added = 0;
        let queued = 0;
        const store = useStore.getState();
        writeMemory(learnMerchants(readMemory(), chosen));
        try {
            for (const row of savingOrder(chosen)) {
                const result = await submit({
                    transactionType: row.type === "income" ? TransactionEnum.INCOME : TransactionEnum.EXPENSE,
                    id: uuidv4(),
                    value: row.amount,
                    date: operationDate(row),
                    categorie: row.type === "income" ? "income" : row.category,
                    description: row.description.trim(),
                    cardId: row.cardId || undefined,
                    essentialId: (row.type === "expense" && row.essentialId) || undefined,
                });
                if (result.queued) {
                    queued += 1;
                } else {
                    store.applyServerUpdate(result.response);
                    store.setTransactions(result.response.updatedItems);
                    if (result.response.updatedEssentials) {
                        store.setEssentialsArray(result.response.updatedEssentials);
                    }
                    store.setSavingsOperations(result.response.updatedSavingsOperations);
                    added += 1;
                }
                setRows((current) => current.filter((item) => item.key !== row.key));
            }
            toast.success(t("added", { count: added + queued }));
            if (queued) toast.info(t("queued", { count: queued }));
            setOpen(false);
            reset();
        } catch {
            if (added) toast.info(t("partlyAdded", { count: added }));
        } finally {
            setSaving(false);
        }
    };

    const groups = screenshotGroups(rows);
    const savedCount = rows.filter((row) => row.match?.kind === "same").length;
    const checkCount = rows.filter((row) => row.match?.kind === "maybe").length;

    const matchNote = (row: ImportRow) => {
        if (!row.match) return t("repeated");
        const values = {
            name: row.match.description || getCategoryLabel(row.match.categorie || "other", tCategory),
            date: [dayjs(row.match.date).format("DD.MM"), createTimeString(row.match.date)].filter(Boolean).join(" "),
            amount: `${formatCurrency(row.match.value)} ${symbol}`,
        };
        return row.match.kind === "same" ? t("alreadySaved", values) : t("maybeSaved", values);
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next && !saving) reset();
            }}
        >
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full">
                    <ScanText />
                    {t("open")}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-dialog-wide">
                <DialogHeader>
                    <DialogTitle>{t("title")}</DialogTitle>
                    <DialogDescription>{stage === "review" ? t("reviewHint") : t("subtitle")}</DialogDescription>
                </DialogHeader>

                {!connected && (
                    <p className="text-ink-muted text-sm leading-relaxed">
                        {t("needAssistant")}{" "}
                        <Link href={Routes.SETTINGS} className="text-accent font-medium hover:underline">
                            {t("openSettings")}
                        </Link>
                    </p>
                )}

                {connected && stage !== "review" && (
                    <div
                        className="grid gap-3"
                        onPaste={(event) => void addFiles([...event.clipboardData.files])}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                            event.preventDefault();
                            void addFiles([...event.dataTransfer.files]);
                        }}
                    >
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                            {images.map((image, index) => (
                                <div
                                    key={`${image.name}-${index}`}
                                    className="border-rule relative aspect-9/16 overflow-hidden rounded-xl border"
                                >
                                    <img src={image.preview} alt="" className="size-full object-cover object-top" />
                                    <span className="label bg-surface absolute top-1.5 left-1.5 rounded-md px-1.5">
                                        {index + 1}
                                    </span>
                                    {stage === "pick" && (
                                        <button
                                            type="button"
                                            aria-label={t("remove")}
                                            className="bg-surface text-ink-muted hover:text-ink absolute top-1.5 right-1.5 flex size-6 cursor-pointer items-center justify-center rounded-full"
                                            onClick={() =>
                                                setImages((current) => current.filter((_, i) => i !== index))
                                            }
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    )}
                                </div>
                            ))}
                            {images.length < MAX_SCREENSHOTS && stage === "pick" && (
                                <button
                                    type="button"
                                    className="border-rule-strong text-ink-muted hover:text-ink hover:border-accent flex aspect-9/16 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-xs"
                                    onClick={() => inputRef.current?.click()}
                                >
                                    <ImagePlus className="size-5" />
                                    {t("add")}
                                </button>
                            )}
                        </div>
                        <input
                            ref={inputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            hidden
                            onChange={(event) => {
                                void addFiles([...(event.target.files ?? [])]);
                                event.target.value = "";
                            }}
                        />
                        <p className="text-ink-faint text-xs leading-relaxed">{t("privacy")}</p>
                        {error && <p className="text-signal text-sm">{error}</p>}
                    </div>
                )}

                {stage === "review" && (
                    <div className="grid gap-6">
                        <p className="text-ink-muted text-sm">
                            {[
                                t("found", { count: rows.length }),
                                savedCount > 0 && t("savedCount", { count: savedCount }),
                                checkCount > 0 && t("checkCount", { count: checkCount }),
                            ]
                                .filter(Boolean)
                                .join(" · ")}
                        </p>
                        {groups.map(([screenshot, group]) => (
                            <section key={screenshot} className="grid gap-3">
                                <div className="border-rule flex flex-wrap items-center justify-between gap-3 border-b pb-2">
                                    <p className="text-sm font-medium">
                                        {t("screenshot", { number: screenshot })}
                                        <span className="text-ink-muted font-normal">
                                            {[group.bank, group.card].filter(Boolean).map((part) => ` · ${part}`)}
                                        </span>
                                    </p>
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="text-ink-muted">{t("allToCard")}</span>
                                        <Select
                                            value={
                                                rows.find((row) => row.screenshot === screenshot)?.cardId ||
                                                fallbackCard
                                            }
                                            onValueChange={(cardId) => setScreenshotCard(screenshot, cardId)}
                                        >
                                            <SelectTrigger className="w-44">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {cards.map((card) => (
                                                    <SelectItem key={card.id} value={card.id}>
                                                        {cardName(card)}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {rows
                                    .filter((row) => row.screenshot === screenshot)
                                    .map((row) => {
                                        const blocked = row.date > today || row.amount <= 0 || row.foreign;
                                        return (
                                            <div
                                                key={row.key}
                                                className={twMerge(
                                                    "border-rule grid gap-2 rounded-2xl border p-3",
                                                    !row.include && "opacity-60",
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <Checkbox
                                                        checked={row.include && !blocked}
                                                        disabled={blocked}
                                                        aria-label={t("include")}
                                                        onCheckedChange={(value) => setIncluded(row, value === true)}
                                                    />
                                                    <Input
                                                        value={row.description}
                                                        placeholder={t("descriptionPlaceholder")}
                                                        className="min-w-0 flex-1"
                                                        onChange={(event) =>
                                                            update(row.key, { description: event.target.value })
                                                        }
                                                    />
                                                    <button
                                                        type="button"
                                                        title={t(row.type === "income" ? "makeExpense" : "makeIncome")}
                                                        aria-label={t(
                                                            row.type === "income" ? "makeExpense" : "makeIncome",
                                                        )}
                                                        className={twMerge(
                                                            "figure hover:bg-wash shrink-0 cursor-pointer rounded-lg px-1.5 py-1 text-sm whitespace-nowrap transition-colors",
                                                            row.type === "income" && "text-good",
                                                        )}
                                                        onClick={() => toggleType(row)}
                                                    >
                                                        {row.type === "income" ? "+" : "−"}
                                                        {formatCurrency(row.amount)}{" "}
                                                        {row.foreign ? row.currency : symbol}
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-12 sm:pl-7">
                                                    <div className="col-span-2 flex gap-2 sm:col-span-4">
                                                        <Input
                                                            type="date"
                                                            max={today}
                                                            value={row.date}
                                                            className="min-w-0 flex-1 sm:h-10"
                                                            onChange={(event) =>
                                                                update(row.key, {
                                                                    date: event.target.value,
                                                                    future: event.target.value > today,
                                                                })
                                                            }
                                                        />
                                                        <Input
                                                            type="text"
                                                            inputMode="numeric"
                                                            autoComplete="off"
                                                            maxLength={5}
                                                            placeholder="--:--"
                                                            aria-label={t("time")}
                                                            title={row.time ? undefined : t("noTime")}
                                                            value={row.time}
                                                            className="w-20 shrink-0 text-center font-mono sm:h-10"
                                                            onFocus={(event) => event.currentTarget.select()}
                                                            onChange={(event) =>
                                                                update(row.key, {
                                                                    time: formatTimeDraft(event.target.value),
                                                                })
                                                            }
                                                            onBlur={() =>
                                                                update(row.key, { time: normalizeTime(row.time) })
                                                            }
                                                        />
                                                    </div>
                                                    <div className="flex min-w-0 items-center sm:col-span-3">
                                                        {row.type === "income" ? (
                                                            <span className="text-ink-muted px-3 text-sm">
                                                                {getCategoryLabel("income", tCategory)}
                                                            </span>
                                                        ) : (
                                                            <Select
                                                                value={row.category}
                                                                onValueChange={(category) =>
                                                                    update(row.key, { category })
                                                                }
                                                            >
                                                                <SelectTrigger className="w-full min-w-0">
                                                                    <SelectValue />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    {IMPORT_CATEGORIES.map((key) => (
                                                                        <SelectItem key={key} value={key}>
                                                                            {getCategoryLabel(key, tCategory)}
                                                                        </SelectItem>
                                                                    ))}
                                                                </SelectContent>
                                                            </Select>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0 sm:col-span-2">
                                                        <Select
                                                            value={row.cardId || fallbackCard}
                                                            onValueChange={(cardId) => update(row.key, { cardId })}
                                                        >
                                                            <SelectTrigger className="w-full min-w-0">
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {cards.map((card) => (
                                                                    <SelectItem key={card.id} value={card.id}>
                                                                        <span className="truncate">
                                                                            {cardName(card)}
                                                                        </span>
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    {row.type === "expense" && row.include && !blocked && (
                                                        <div className="col-span-2 min-w-0 sm:col-span-3">
                                                            <EssentialLinkField
                                                                compact
                                                                value={row.essentialId}
                                                                amount={row.amount}
                                                                taken={rows
                                                                    .filter((other) => other.key !== row.key)
                                                                    .map((other) => other.essentialId)
                                                                    .filter(Boolean)}
                                                                onChange={(bill) =>
                                                                    update(row.key, withBill(row, bill))
                                                                }
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                                {(row.duplicate || row.foreign || row.future || row.remembered) && (
                                                    <p
                                                        className={twMerge(
                                                            "text-ink-faint pl-7 text-xs",
                                                            row.match?.kind === "maybe" && "text-warn",
                                                        )}
                                                    >
                                                        {[
                                                            row.duplicate && matchNote(row),
                                                            row.foreign && t("foreign", { currency: row.currency }),
                                                            row.future && t("future"),
                                                            row.remembered &&
                                                                t("remembered", { merchant: row.merchant }),
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" · ")}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                            </section>
                        ))}
                    </div>
                )}

                {connected && <OfflineNote />}
                {connected && (
                    <DialogFooter>
                        {stage === "review" ? (
                            <>
                                <Button variant="ghost" disabled={saving} onClick={reset}>
                                    {t("again")}
                                </Button>
                                <Button
                                    variant="accent"
                                    disabled={saving || !chosen.length}
                                    onClick={() => void save()}
                                >
                                    {saving && <Loader2 className="animate-spin" />}
                                    {t("addCount", { count: chosen.length })}
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="accent"
                                disabled={!images.length || stage === "reading"}
                                onClick={() => void scan()}
                            >
                                {stage === "reading" ? <Loader2 className="animate-spin" /> : <ScanText />}
                                {stage === "reading" ? t("reading") : t("read")}
                            </Button>
                        )}
                    </DialogFooter>
                )}
            </DialogContent>
        </Dialog>
    );
};
