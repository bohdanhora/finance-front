"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bell, BellOff, Send } from "lucide-react";
import { toast } from "react-toastify";

import {
    useNotificationSettings,
    useNotificationsQuery,
    usePushSubscribe,
    usePushTest,
    usePushUnsubscribe,
} from "api/notifications";
import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "components/ui/select";
import { pushSupport, REMINDER_TIMES, urlBase64ToUint8Array } from "lib/push";

const subscribeNothing = () => () => {};

export const NotificationsCard = () => {
    const t = useTranslations("notifications");
    const locale = useLocale();
    const support = useSyncExternalStore(subscribeNothing, pushSupport, () => "unsupported" as const);
    const { data } = useNotificationsQuery();
    const subscribe = usePushSubscribe();
    const unsubscribe = usePushUnsubscribe();
    const update = useNotificationSettings();
    const test = usePushTest();

    const [endpoint, setEndpoint] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (support !== "supported") return;
        let alive = true;
        void navigator.serviceWorker.ready
            .then((registration) => registration.pushManager.getSubscription())
            .then((subscription) => {
                if (alive) setEndpoint(subscription?.endpoint ?? null);
            });
        return () => {
            alive = false;
        };
    }, [support]);

    const enabledHere = Boolean(endpoint && data?.devices.includes(endpoint));
    const settings = data?.settings ?? { evening: true, streak: true, time: "21:00" };

    const enable = async () => {
        if (!data?.publicKey) return;
        setBusy(true);
        try {
            const permission = await Notification.requestPermission();
            if (permission !== "granted") {
                toast.info(t("denied"));
                return;
            }
            const registration = await navigator.serviceWorker.ready;
            const subscription =
                (await registration.pushManager.getSubscription()) ??
                (await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(data.publicKey),
                }));
            const json = subscription.toJSON();
            await subscribe.mutateAsync({
                endpoint: subscription.endpoint,
                keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                locale,
            });
            setEndpoint(subscription.endpoint);
            toast.success(t("enabled"));
        } catch {
            toast.error(t("failed"));
        } finally {
            setBusy(false);
        }
    };

    const disable = async () => {
        setBusy(true);
        try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) {
                await unsubscribe.mutateAsync({ endpoint: subscription.endpoint });
                await subscription.unsubscribe();
            }
            setEndpoint(null);
        } finally {
            setBusy(false);
        }
    };

    const toggle = (key: "evening" | "streak", value: boolean) => update.mutate({ [key]: value });

    return (
        <section className="panel min-w-0 p-5">
            <div className="flex items-center gap-3 pb-4">
                <span className="bg-accent-wash text-accent flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <Bell className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="font-display text-lg leading-tight font-medium tracking-tight">{t("title")}</h2>
                    <p className="text-ink-faint mt-1 text-xs break-words">{t("subtitle")}</p>
                </div>
                {enabledHere && (
                    <span className="label text-accent flex shrink-0 items-center gap-1.5">
                        <span className="tick" />
                        {t("on")}
                    </span>
                )}
            </div>

            <div className="border-rule grid min-w-0 gap-4 border-t pt-4">
                {support === "install" && <p className="text-ink-muted text-sm leading-relaxed">{t("installHint")}</p>}
                {support === "unsupported" && (
                    <p className="text-ink-muted text-sm leading-relaxed">{t("unsupported")}</p>
                )}
                {support === "supported" && data && !data.publicKey && (
                    <p className="text-ink-muted text-sm leading-relaxed">{t("notConfigured")}</p>
                )}

                {support === "supported" && data?.publicKey && (
                    <>
                        <div className="grid gap-3">
                            <label className="flex items-start gap-3 text-sm">
                                <Checkbox
                                    className="mt-0.5"
                                    checked={settings.streak}
                                    onCheckedChange={(value) => toggle("streak", value === true)}
                                />
                                <span>
                                    {t("streak")}
                                    <span className="text-ink-muted block text-xs">{t("streakHint")}</span>
                                </span>
                            </label>
                            <label className="flex items-start gap-3 text-sm">
                                <Checkbox
                                    className="mt-0.5"
                                    checked={settings.evening}
                                    onCheckedChange={(value) => toggle("evening", value === true)}
                                />
                                <span>
                                    {t("evening")}
                                    <span className="text-ink-muted block text-xs">{t("eveningHint")}</span>
                                </span>
                            </label>
                            <div className="flex items-center justify-between gap-3 text-sm">
                                <span>{t("time")}</span>
                                <Select value={settings.time} onValueChange={(time) => update.mutate({ time })}>
                                    <SelectTrigger className="w-28">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {REMINDER_TIMES.map((time) => (
                                            <SelectItem key={time} value={time}>
                                                {time}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {enabledHere ? (
                                <>
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        disabled={test.isPending}
                                        onClick={() =>
                                            test.mutate(undefined, {
                                                onSuccess: ({ sent }) =>
                                                    sent ? toast.success(t("testSent")) : toast.error(t("failed")),
                                            })
                                        }
                                    >
                                        <Send />
                                        {t("test")}
                                    </Button>
                                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void disable()}>
                                        <BellOff />
                                        {t("disable")}
                                    </Button>
                                </>
                            ) : (
                                <Button size="sm" variant="accent" disabled={busy} onClick={() => void enable()}>
                                    <Bell />
                                    {t("enable")}
                                </Button>
                            )}
                        </div>
                    </>
                )}
            </div>
        </section>
    );
};
