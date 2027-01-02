"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Clock, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import dayjs from "dayjs";

import { setNewTransaction } from "api/main";
import { Button } from "components/ui/button";
import { getCurrencySymbol } from "lib/currency";
import { isNetworkError } from "lib/offline-queue";
import { createTimeString, formatCurrency } from "lib/utils";
import { useMounted, useOnline } from "hooks/use-online";
import useStore from "store/general";
import useOfflineStore, { ownQueueNow, useOwnQueue } from "store/offline";
import { TransactionEnum } from "constants/index";

const RETRY_MS = 30000;

const reasonOf = (error: unknown) => {
    const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
    if (Array.isArray(message)) return message.filter((item) => typeof item === "string").join(", ");
    return typeof message === "string" ? message : "";
};

export const OfflineQueue = () => {
    const t = useTranslations("offline");
    const queue = useOwnQueue();
    const remove = useOfflineStore((state) => state.remove);
    const fail = useOfflineStore((state) => state.fail);
    const userCurrency = useStore((state) => state.userCurrency);
    const symbol = getCurrencySymbol(userCurrency);

    const mounted = useMounted();
    const online = useOnline();
    const [sending, setSending] = useState(false);
    const busy = useRef(false);

    const flush = useCallback(async () => {
        if (busy.current) return;
        const waiting = ownQueueNow().filter((item) => !item.error);
        if (!waiting.length) return;

        busy.current = true;
        setSending(true);
        let sent = 0;
        try {
            for (const item of waiting) {
                try {
                    const response = await setNewTransaction(item.payload);
                    const store = useStore.getState();
                    store.applyServerUpdate(response);
                    store.setTransactions(response.updatedItems);
                    if (response.updatedEssentials) store.setEssentialsArray(response.updatedEssentials);
                    store.setSavingsOperations(response.updatedSavingsOperations);
                    remove(item.id);
                    sent += 1;
                } catch (error) {
                    if (isNetworkError(error)) break;
                    fail(item.id, reasonOf(error) || t("rejected"));
                }
            }
        } finally {
            busy.current = false;
            setSending(false);
        }
        if (sent) toast.success(t("sent", { count: sent }));
    }, [fail, remove, t]);

    useEffect(() => {
        const goOnline = () => void flush();
        window.addEventListener("online", goOnline);
        const first = window.setTimeout(goOnline, 0);
        const timer = window.setInterval(goOnline, RETRY_MS);
        return () => {
            window.removeEventListener("online", goOnline);
            window.clearTimeout(first);
            window.clearInterval(timer);
        };
    }, [flush]);

    if (!mounted || !queue.length) return null;

    return (
        <div className="shell pt-3">
            <div className="border-warn/40 bg-warn-wash rounded-xl border px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Clock className="text-warn size-4 shrink-0" />
                    <span className="min-w-0 flex-1">
                        {t(online ? "pendingTitle" : "offlineWaiting", { count: queue.length })}
                    </span>
                    {online && queue.some((item) => !item.error) && (
                        <Button size="sm" variant="secondary" disabled={sending} onClick={() => void flush()}>
                            <RefreshCw className={sending ? "animate-spin" : undefined} />
                            {t("send")}
                        </Button>
                    )}
                </div>
                {
                    <ul className="border-warn/30 mt-2 grid gap-1.5 border-t pt-2">
                        {queue.map((item) => (
                            <li key={item.id} className="flex items-center gap-3 text-xs">
                                <span className="text-ink-muted shrink-0 font-mono tabular-nums">
                                    {[dayjs(item.payload.date).format("DD.MM"), createTimeString(item.payload.date)]
                                        .filter(Boolean)
                                        .join(" ")}
                                </span>
                                <span className="min-w-0 flex-1 truncate">
                                    {item.payload.description || item.payload.categorie}
                                    {item.error && <span className="text-signal block truncate">{item.error}</span>}
                                </span>
                                <span className="shrink-0 font-mono tabular-nums">
                                    {item.payload.transactionType === TransactionEnum.INCOME ? "+" : "-"}
                                    {formatCurrency(item.payload.value)} {symbol}
                                </span>
                                {item.error && (
                                    <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        aria-label={t("discard")}
                                        onClick={() => remove(item.id)}
                                    >
                                        <Trash2 />
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                }
            </div>
        </div>
    );
};
