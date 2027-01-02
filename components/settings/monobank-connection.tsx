"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight, ExternalLink, Eye, EyeOff, Link2Off, Loader2, Plus } from "lucide-react";
import { toast } from "react-toastify";

import { useConnectionsActions } from "api/connections";
import { fetchClientInfo, isRateLimited, isTokenRejected, monobankClientInfoKey } from "api/monobank";
import { useMonobankLinks } from "api/monobank-sync";
import { MonoMark } from "components/monobank/mono-mark";
import { MonobankCardSync } from "components/settings/monobank-card-sync";
import { ConnectionCard, KeyField } from "components/settings/connection-card";
import { Button } from "components/ui/button";
import { Input } from "components/ui/input";
import { Label } from "components/ui/label";
import { Routes } from "constants/routes";
import { useMonobankTokens } from "hooks/use-monobank-token";
import {
    clearMonobankToken,
    MAIN_MONOBANK_TOKEN,
    monobankTokenName,
    saveMonobankExtras,
    saveMonobankProfile,
    saveMonobankToken,
} from "lib/monobank";
import { MonobankClientInfo } from "types/monobank";
import { MonobankExtraToken } from "types/transactions";

const MONOBANK_TOKEN_PAGE = "https://api.monobank.ua/";

export const MonobankConnection = () => {
    const t = useTranslations("monobank");
    const queryClient = useQueryClient();
    const { tokens, connected } = useMonobankTokens();
    const { data: linkData, refetch: refetchLinks } = useMonobankLinks(connected);
    const actions = useConnectionsActions();

    const [value, setValue] = useState("");
    const [visible, setVisible] = useState(false);
    const [checking, setChecking] = useState(false);
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const closeForm = () => {
        setValue("");
        setVisible(false);
        setAdding(false);
        setError(null);
    };

    const belongsToConnectedClient = (info: MonobankClientInfo) => {
        const linked = new Set((linkData?.links ?? []).map((link) => link.accountId));
        return (
            (info.accounts ?? []).some((account) => linked.has(account.id)) ||
            tokens.some((item) => {
                const known = queryClient.getQueryData<MonobankClientInfo>(monobankClientInfoKey(item.token));
                return Boolean(known?.clientId) && known?.clientId === info.clientId;
            })
        );
    };

    const connect = async () => {
        const candidate = value.trim();

        if (!candidate) {
            setError(t("emptyToken"));
            return;
        }
        if (tokens.some((item) => item.token === candidate)) {
            setError(t("tokenAlreadyAdded"));
            return;
        }

        setChecking(true);
        setError(null);

        try {
            const fetched = await fetchClientInfo(candidate);
            if (connected && belongsToConnectedClient(fetched)) {
                setError(t("sameClient"));
                return;
            }

            try {
                if (connected) {
                    saveMonobankExtras(await actions.addMonobankExtra(candidate, fetched.name || ""));
                } else {
                    await actions.saveMonobankToken(candidate);
                    saveMonobankProfile({
                        name: fetched.name || "",
                        accounts: fetched.accounts?.length || 0,
                        jars: fetched.jars?.length || 0,
                    });
                    saveMonobankToken(candidate);
                }
            } catch {
                setError(t("syncFailed"));
                return;
            }

            queryClient.setQueryData(monobankClientInfoKey(candidate), fetched);
            closeForm();
            toast.success(t("connectedToast"));
        } catch (requestError) {
            if (isTokenRejected(requestError)) {
                setError(t("invalidToken"));
            } else if (isRateLimited(requestError)) {
                setError(t("rateLimited"));
            } else {
                setError(t("requestFailed"));
            }
        } finally {
            setChecking(false);
        }
    };

    const disconnect = async (item: MonobankExtraToken) => {
        setRemoving(item.id);
        try {
            if (item.id === MAIN_MONOBANK_TOKEN) {
                await actions.clearMonobankToken();
                clearMonobankToken();
            } else {
                saveMonobankExtras(await actions.removeMonobankExtra(item.id));
            }
        } catch {
            toast.error(t("syncFailed"));
            return;
        } finally {
            setRemoving(null);
        }

        queryClient.removeQueries({ queryKey: monobankClientInfoKey(item.token) });
        void refetchLinks();
        setError(null);
        toast.success(t("disconnectedToast"));
    };

    const form = (
        <div className="flex flex-col gap-2.5">
            <Label htmlFor="monobank-token">{t("tokenLabel")}</Label>
            <KeyField>
                <div className="relative flex-1">
                    <Input
                        id="monobank-token"
                        name="monobank-token"
                        type={visible ? "text" : "password"}
                        autoComplete="new-password"
                        data-1p-ignore
                        data-lpignore="true"
                        spellCheck={false}
                        className="pr-10"
                        placeholder={t("tokenPlaceholder")}
                        value={value}
                        disabled={checking}
                        onChange={(event) => setValue(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") void connect();
                        }}
                    />
                    <button
                        type="button"
                        aria-label={visible ? t("hideToken") : t("showToken")}
                        className="text-ink-faint hover:text-ink absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer"
                        onClick={() => setVisible((current) => !current)}
                    >
                        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                </div>
                <Button disabled={checking} onClick={() => void connect()}>
                    {checking && <Loader2 className="animate-spin" />}
                    {checking ? t("checking") : t("connect")}
                </Button>
            </KeyField>

            {error && <p className="text-sm text-signal">{error}</p>}

            <a
                href={MONOBANK_TOKEN_PAGE}
                target="_blank"
                rel="noreferrer"
                className="flex w-fit items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
                {t("getToken")}
                <ExternalLink className="size-3.5" />
            </a>
        </div>
    );

    return (
        <ConnectionCard
            mark={<MonoMark />}
            title={t("bankName")}
            status={connected ? t("connectedAs", { name: tokens.map(monobankTokenName).join(", ") }) : t("notLinked")}
            connected={connected}
            connectedLabel={t("connected")}
            note={t("storedLocally")}
        >
            {connected ? (
                <div className="flex flex-col gap-4">
                    <Button asChild>
                        <Link href={Routes.MONOBANK}>
                            {t("openTab")}
                            <ArrowRight />
                        </Link>
                    </Button>
                    {tokens.map((item) => (
                        <div key={item.id} className="border-rule grid gap-3 rounded-2xl border p-4">
                            <div className="flex items-center justify-between gap-3">
                                <p className="min-w-0 truncate text-sm font-medium">{monobankTokenName(item)}</p>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={removing !== null}
                                    onClick={() => void disconnect(item)}
                                >
                                    {removing === item.id ? <Loader2 className="animate-spin" /> : <Link2Off />}
                                    {t("disconnect")}
                                </Button>
                            </div>
                            <MonobankCardSync token={item.token} tokenId={item.id} />
                        </div>
                    ))}
                    {adding ? (
                        <div className="border-rule grid gap-3 rounded-2xl border border-dashed p-4">
                            <p className="text-ink-muted text-xs leading-relaxed">{t("addTokenHint")}</p>
                            {form}
                            <Button
                                size="sm"
                                variant="ghost"
                                className="justify-self-start"
                                disabled={checking}
                                onClick={closeForm}
                            >
                                {t("cancelAdd")}
                            </Button>
                        </div>
                    ) : (
                        <Button variant="secondary" onClick={() => setAdding(true)}>
                            <Plus />
                            {t("addToken")}
                        </Button>
                    )}
                </div>
            ) : (
                form
            )}
        </ConnectionCard>
    );
};
