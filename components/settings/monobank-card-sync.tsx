"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";

import { fetchClientInfo, isRateLimited, monobankClientInfoKey } from "api/monobank";
import { useMonobankLinks, useSaveMonobankLinks } from "api/monobank-sync";
import { useCardName } from "components/cards/card-face";
import { Button } from "components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "components/ui/select";
import { accountLabel, currencyNameByCode, fromMinorUnits } from "lib/monobank";
import { guessLinks } from "lib/monobank-sync";
import { twMerge } from "lib/tw";
import { formatCurrency } from "lib/utils";
import useStore from "store/general";
import { MonobankAccount, MonobankClientInfo } from "types/monobank";

const NONE = "none";
const CODES: Record<string, number> = { uah: 980, usd: 840, eur: 978 };

export const MonobankCardSync = ({
    token,
    knownAccounts: providedAccounts,
    startOpen = false,
    bare = false,
}: {
    token: string;
    knownAccounts?: MonobankAccount[];
    startOpen?: boolean;
    bare?: boolean;
}) => {
    const t = useTranslations("monobankSync");
    const queryClient = useQueryClient();
    const cards = useStore((state) => state.cards);
    const currency = useStore((state) => state.userCurrency);
    const applyServerUpdate = useStore((state) => state.applyServerUpdate);
    const cardName = useCardName();
    const { data } = useMonobankLinks(true);
    const save = useSaveMonobankLinks();

    const [editingAccounts, setAccounts] = useState<MonobankAccount[] | null>(null);
    const [draft, setDraft] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [closed, setClosed] = useState(false);

    const mainCode = CODES[currency] ?? 980;
    const cached = queryClient.getQueryData<MonobankClientInfo>(monobankClientInfoKey(token));
    const knownAccounts = editingAccounts ?? providedAccounts ?? cached?.accounts ?? [];
    const savedLinks = Object.fromEntries((data?.links ?? []).map((link) => [link.accountId, link.cardId]));
    const autoOpen = startOpen && !closed && Boolean(data) && !data?.links.length && Boolean(providedAccounts?.length);
    const accounts = editingAccounts ?? (autoOpen ? (providedAccounts ?? null) : null);
    const suggested = accounts ? guessLinks(accounts, cards, mainCode, savedLinks) : {};
    const chosen = (accountId: string) => draft[accountId] ?? suggested[accountId] ?? NONE;
    const labelOf = (accountId: string) => {
        const account = knownAccounts.find((item) => item.id === accountId);
        return account ? accountLabel(account) : `…${accountId.slice(-4)}`;
    };

    const startEditing = async () => {
        if (providedAccounts?.length) {
            setAccounts(providedAccounts);
            setDraft({});
            return;
        }
        setLoading(true);
        try {
            const info = await fetchClientInfo(token);
            queryClient.setQueryData(monobankClientInfoKey(token), info);
            setAccounts(info.accounts ?? []);
            setDraft({});
        } catch (error) {
            toast.error(isRateLimited(error) ? t("rateLimited") : t("loadFailed"));
        } finally {
            setLoading(false);
        }
    };

    const submit = async () => {
        if (!accounts) return;
        const links = accounts
            .filter((account) => account.currencyCode === mainCode && chosen(account.id) !== NONE)
            .map((account) => ({
                accountId: account.id,
                cardId: chosen(account.id),
                currencyCode: account.currencyCode,
                balance: account.balance,
                creditLimit: account.creditLimit,
            }));
        const cardIds = links.map((link) => link.cardId);
        if (new Set(cardIds).size !== cardIds.length) {
            toast.error(t("oneCardOneAccount"));
            return;
        }
        const result = await save.mutateAsync(links);
        if (result.updatedCards) {
            applyServerUpdate({ updatedCards: result.updatedCards, totalAmount: result.totalAmount });
        }
        setAccounts(null);
        setClosed(true);
        toast.success(links.length ? t("saved") : t("stopped"));
    };

    if (data && !data.available) {
        return <p className="text-ink-faint text-xs leading-relaxed">{t("notConfigured")}</p>;
    }

    return (
        <div className={twMerge("grid gap-3", !bare && "border-rule border-t pt-3")}>
            <div>
                <p className="text-sm font-medium">{t("title")}</p>
                <p className="text-ink-muted mt-1 text-xs leading-relaxed">{t("body")}</p>
                {data && !data.links.length && (
                    <p className="text-warn mt-1 text-xs leading-relaxed">{t("notLinkedYet")}</p>
                )}
            </div>

            {!accounts && (
                <>
                    {data?.links.length ? (
                        <ul className="grid gap-1.5 text-sm">
                            {data.links.map((link) => (
                                <li key={link.accountId} className="flex items-center justify-between gap-3">
                                    <span className="truncate">{labelOf(link.accountId)}</span>
                                    <span className="text-ink-muted truncate">
                                        → {cardName(cards.find((card) => card.id === link.cardId) ?? null)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {data?.active && <p className="text-good text-xs">{t("active")}</p>}
                    <Button
                        size="sm"
                        variant="secondary"
                        className="justify-self-start"
                        disabled={loading}
                        onClick={() => void startEditing()}
                    >
                        {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                        {data?.links.length ? t("change") : t("setUp")}
                    </Button>
                </>
            )}

            {accounts && (
                <div className="grid gap-3">
                    {accounts.map((account) => {
                        const usable = account.currencyCode === mainCode;
                        return (
                            <div key={account.id} className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="truncate text-sm">{accountLabel(account)}</p>
                                    <p className="text-ink-faint text-xs">
                                        {usable
                                            ? `${formatCurrency(fromMinorUnits(account.balance - account.creditLimit))} ${currencyNameByCode(account.currencyCode)}`
                                            : t("otherCurrency", {
                                                  currency: currencyNameByCode(account.currencyCode),
                                              })}
                                    </p>
                                </div>
                                <Select
                                    value={usable ? chosen(account.id) : NONE}
                                    disabled={!usable}
                                    onValueChange={(value) =>
                                        setDraft((current) => ({ ...current, [account.id]: value }))
                                    }
                                >
                                    <SelectTrigger className="w-44 shrink-0">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                                        {cards.map((card) => (
                                            <SelectItem key={card.id} value={card.id}>
                                                {cardName(card)}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        );
                    })}
                    <p className="text-ink-muted text-xs leading-relaxed">{t("balanceNote")}</p>
                    <div className="flex gap-2">
                        <Button size="sm" variant="accent" disabled={save.isPending} onClick={() => void submit()}>
                            {save.isPending && <Loader2 className="animate-spin" />}
                            {t("save")}
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setAccounts(null);
                                setClosed(true);
                            }}
                        >
                            {t("cancel")}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
};
