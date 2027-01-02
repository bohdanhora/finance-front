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
import { useMonobankTokens } from "hooks/use-monobank-token";
import { accountLabel, currencyNameByCode, fromMinorUnits, MAIN_MONOBANK_TOKEN, monobankTokenName } from "lib/monobank";
import { guessLinks, linksByToken } from "lib/monobank-sync";
import { twMerge } from "lib/tw";
import { formatSignedCurrency } from "lib/utils";
import useStore from "store/general";
import { MonobankAccount, MonobankClientInfo } from "types/monobank";

const NONE = "none";
const CODES: Record<string, number> = { uah: 980, usd: 840, eur: 978 };

export const MonobankCardSync = ({
    token,
    tokenId,
    knownAccounts: providedAccounts,
    startOpen = false,
    bare = false,
}: {
    token: string;
    tokenId: string;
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

    const { tokens } = useMonobankTokens();
    const { own, other } = linksByToken(data?.links ?? [], tokenId, MAIN_MONOBANK_TOKEN);
    const mainCode = CODES[currency] ?? 980;
    const cached = queryClient.getQueryData<MonobankClientInfo>(monobankClientInfoKey(token));
    const knownAccounts = editingAccounts ?? providedAccounts ?? cached?.accounts ?? [];
    const savedLinks = Object.fromEntries(own.map((link) => [link.accountId, link.cardId]));
    const autoOpen = startOpen && !closed && Boolean(data) && !own.length && Boolean(providedAccounts?.length);
    const accounts = editingAccounts ?? (autoOpen ? (providedAccounts ?? null) : null);
    const freeCards = cards.filter((card) => !other.some((link) => link.cardId === card.id));
    const suggested = accounts ? guessLinks(accounts, freeCards, mainCode, savedLinks) : {};
    const chosen = (accountId: string) => draft[accountId] ?? suggested[accountId] ?? NONE;
    const labelOf = (accountId: string) => {
        const account = knownAccounts.find((item) => item.id === accountId);
        return account ? accountLabel(account) : t("unknownAccount");
    };

    const takenBy = (cardId: string, accountId: string) => {
        const foreign = other.find((link) => link.cardId === cardId);
        if (foreign) {
            const owner = tokens.find((item) => item.id === (foreign.tokenId ?? MAIN_MONOBANK_TOKEN));
            return owner ? monobankTokenName(owner) : labelOf(foreign.accountId);
        }
        const sibling = accounts?.find(
            (account) => account.id !== accountId && account.currencyCode === mainCode && chosen(account.id) === cardId,
        );
        return sibling ? accountLabel(sibling) : null;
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
        const result = await save.mutateAsync({ links, tokenId });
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
                {data && !own.length && <p className="text-warn mt-1 text-xs leading-relaxed">{t("notLinkedYet")}</p>}
            </div>

            {!accounts && (
                <>
                    {own.length ? (
                        <ul className="grid gap-1.5 text-sm">
                            {own.map((link) => (
                                <li key={link.accountId} className="flex items-center justify-between gap-3">
                                    <span className="truncate">{labelOf(link.accountId)}</span>
                                    <span className="text-ink-muted truncate">
                                        → {cardName(cards.find((card) => card.id === link.cardId) ?? null)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {data?.active && own.length > 0 && <p className="text-good text-xs">{t("active")}</p>}
                    <Button
                        size="sm"
                        variant="secondary"
                        className="justify-self-start"
                        disabled={loading}
                        onClick={() => void startEditing()}
                    >
                        {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                        {own.length ? t("change") : t("setUp")}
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
                                            ? `${formatSignedCurrency(fromMinorUnits(account.balance - account.creditLimit))} ${currencyNameByCode(account.currencyCode)}`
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
                                        {cards.map((card) => {
                                            const owner = takenBy(card.id, account.id);
                                            return (
                                                <SelectItem key={card.id} value={card.id} disabled={owner !== null}>
                                                    {cardName(card)}
                                                    {owner !== null && (
                                                        <span className="text-ink-faint text-xs">
                                                            {t("cardTaken", { owner })}
                                                        </span>
                                                    )}
                                                </SelectItem>
                                            );
                                        })}
                                    </SelectContent>
                                </Select>
                            </div>
                        );
                    })}
                    {cards.length > 0 && freeCards.length === 0 && (
                        <p className="text-warn text-xs leading-relaxed">{t("allCardsTaken")}</p>
                    )}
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
