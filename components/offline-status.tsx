"use client";

import { useTranslations } from "next-intl";
import { CloudOff } from "lucide-react";

import { useMounted, useOnline } from "hooks/use-online";
import { twMerge } from "lib/tw";
import { useOwnQueue } from "store/offline";

export const OfflineStatus = () => {
    const t = useTranslations("offline");
    const mounted = useMounted();
    const online = useOnline();
    const waiting = useOwnQueue().length;

    if (!mounted || (online && !waiting)) return null;

    return (
        <div role="status" className="bg-warn-wash border-warn/30 border-t">
            <div className="shell text-warn flex h-8 items-center gap-2 text-xs font-medium">
                <CloudOff className="size-3.5 shrink-0" />
                <span className="truncate">
                    {online
                        ? t("waiting", { count: waiting })
                        : waiting
                          ? t("noConnectionWaiting", { count: waiting })
                          : t("noConnection")}
                </span>
            </div>
        </div>
    );
};

export const OfflineNote = ({ className }: { className?: string }) => {
    const t = useTranslations("offline");
    const mounted = useMounted();
    const online = useOnline();

    if (!mounted || online) return null;

    return (
        <p
            className={twMerge(
                "border-warn/40 bg-warn-wash text-warn flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed",
                className,
            )}
        >
            <CloudOff className="mt-0.5 size-3.5 shrink-0" />
            {t("dialogNote")}
        </p>
    );
};
