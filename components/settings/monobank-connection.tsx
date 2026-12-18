"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight, ExternalLink, Eye, EyeOff, Link2Off, Loader2 } from "lucide-react";
import { toast } from "react-toastify";

import { useConnectionsActions } from "api/connections";
import { fetchClientInfo, isRateLimited, isTokenRejected, monobankClientInfoKey } from "api/monobank";
import { MonoMark } from "components/monobank/mono-mark";
import { MonobankCardSync } from "components/settings/monobank-card-sync";
import { ConnectionCard, KeyField } from "components/settings/connection-card";
import { Button } from "components/ui/button";
import { Input } from "components/ui/input";
import { Label } from "components/ui/label";
import { Routes } from "constants/routes";
import { useMonobankToken } from "hooks/use-monobank-token";
import {
    clearMonobankToken,
    type MonobankProfileSnapshot,
    readMonobankProfile,
    saveMonobankProfile,
    saveMonobankToken,
} from "lib/monobank";
import { MonobankClientInfo } from "types/monobank";

const MONOBANK_TOKEN_PAGE = "https://api.monobank.ua/";

const snapshotOf = (info: MonobankClientInfo): MonobankProfileSnapshot => ({
    name: info.name || "",
    accounts: info.accounts?.length || 0,
    jars: info.jars?.length || 0,
});

export const MonobankConnection = () => {
    const t = useTranslations("monobank");
    const queryClient = useQueryClient();
    const { token, connected } = useMonobankToken();
    const { saveMonobankToken: saveTokenToAccount, clearMonobankToken: clearTokenFromAccount } =
        useConnectionsActions();

    const [value, setValue] = useState("");
    const [visible, setVisible] = useState(false);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const cachedProfile = () => {
        const cached = queryClient.getQueryData<MonobankClientInfo>(monobankClientInfoKey(token));
        return cached ? snapshotOf(cached) : readMonobankProfile();
    };
    const [profile, setProfile] = useState<MonobankProfileSnapshot | null>(cachedProfile);
    const [syncedToken, setSyncedToken] = useState(token);
    if (syncedToken !== token) {
        setSyncedToken(token);
        setValue("");
        setVisible(false);
        setError(null);
        setProfile(cachedProfile());
    }

    const connect = async () => {
        const candidate = value.trim();

        if (!candidate) {
            setError(t("emptyToken"));
            return;
        }

        setChecking(true);
        setError(null);

        try {
            const fetched = await fetchClientInfo(candidate);
            const snapshot = snapshotOf(fetched);

            try {
                await saveTokenToAccount(candidate);
            } catch {
                setError(t("syncFailed"));
                return;
            }

            queryClient.setQueryData(monobankClientInfoKey(candidate), fetched);
            saveMonobankToken(candidate);
            saveMonobankProfile(snapshot);
            setProfile(snapshot);
            setValue("");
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

    const disconnect = async () => {
        try {
            await clearTokenFromAccount();
        } catch {
            toast.error(t("syncFailed"));
            return;
        }

        queryClient.removeQueries({ queryKey: ["monobank"] });
        clearMonobankToken();
        setProfile(null);
        setError(null);
        toast.success(t("disconnectedToast"));
    };

    const counter = (label: string, count: number) => (
        <div className="border-rule min-w-0 border-l pl-3">
            <p className="label">{label}</p>
            <p className="figure mt-1 text-lg">{count}</p>
        </div>
    );

    return (
        <ConnectionCard
            mark={<MonoMark />}
            title={t("bankName")}
            status={
                connected ? (profile?.name ? t("connectedAs", { name: profile.name }) : t("connected")) : t("notLinked")
            }
            connected={connected}
            connectedLabel={t("connected")}
            note={t("storedLocally")}
        >
            {connected ? (
                <div className="flex flex-col gap-3">
                    {profile && (
                        <div className="grid grid-cols-2 gap-2">
                            {counter(t("accounts"), profile.accounts)}
                            {counter(t("jars"), profile.jars)}
                        </div>
                    )}
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button asChild className="sm:flex-1">
                            <Link href={Routes.MONOBANK}>
                                {t("openTab")}
                                <ArrowRight />
                            </Link>
                        </Button>
                        <Button variant="secondary" onClick={() => void disconnect()}>
                            <Link2Off />
                            {t("disconnect")}
                        </Button>
                    </div>
                    {token && <MonobankCardSync token={token} />}
                </div>
            ) : (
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
            )}
        </ConnectionCard>
    );
};
