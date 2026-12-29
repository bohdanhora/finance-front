"use client";

import { useTranslations } from "next-intl";
import { CloudOff, RefreshCw } from "lucide-react";

import { Button } from "components/ui/button";

export const LoadError = ({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) => {
    const t = useTranslations("loadError");

    return (
        <div role="alert" className="flex min-h-dvh items-center justify-center p-6">
            <div className="panel flex max-w-sm flex-col items-center gap-3 p-6 text-center">
                <CloudOff className="text-warn size-8" />
                <h1 className="text-lg font-semibold">{t("title")}</h1>
                <p className="text-ink-muted text-sm">{t("hint")}</p>
                <Button className="mt-2" disabled={retrying} onClick={onRetry}>
                    <RefreshCw className={retrying ? "animate-spin" : undefined} />
                    {t("retry")}
                </Button>
            </div>
        </div>
    );
};
