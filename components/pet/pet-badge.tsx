"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { usePet } from "hooks/use-pet";
import { useStreak } from "hooks/use-streak";
import { getStreakTier, isStreakUnprotected, toDayKey } from "lib/streak";
import { twMerge } from "lib/tw";
import { PetReward } from "types/pet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "ui/dialog";

import { StreakMeter } from "../streak/streak-meter";
import { StreakDetails } from "../streak/streak-dialog";
import { Coin } from "./coin";
import { PetArt } from "./pet-art";
import { PetHome } from "./pet-home";
import { PetPicker } from "./pet-picker";
import { PetShop } from "./pet-shop";
import { PetAchievements } from "./pet-achievements";

type View = "home" | "shop" | "achievements" | "streak";

const VIEWS: View[] = ["home", "shop", "achievements", "streak"];

export const PetBadge = () => {
    const t = useTranslations("pet");
    const tStreak = useTranslations("streak");
    const format = useFormatter();
    const { record, reached, frozen, clearMilestone } = useStreak();

    const onGranted = useCallback(
        (rewards: PetReward[]) => {
            const total = rewards.reduce((sum, reward) => sum + reward.amount, 0);
            const reasons = rewards
                .map((reward) =>
                    reward.kind === "achievement" && reward.achievement
                        ? t("rewards.achievement", {
                              name: t(`achievements.items.${reward.achievement}.name`),
                              tier: t(`achievements.tiers.${reward.tier ?? 1}`),
                          })
                        : t(`rewards.${reward.kind}`, { days: reward.days ?? 0 }),
                )
                .join(", ");
            toast.success(t("grantedToast", { amount: total, reasons }));
        },
        [t],
    );

    const onRevoked = useCallback(
        (rewards: PetReward[]) => {
            const amount = rewards.reduce((sum, reward) => sum + reward.amount, 0);
            const days = rewards
                .map((reward) => (reward.day ? new Date(`${reward.day}T12:00:00`) : null))
                .filter((date): date is Date => date !== null)
                .map((date) => format.dateTime(date, { day: "numeric", month: "long" }))
                .join(", ");
            toast.info(t("revokedToast", { amount, days, count: rewards.length }));
        },
        [format, t],
    );

    const { pet, catalog, freeze, mood, achievements, achievementRewards } = usePet(onGranted, onRevoked);

    const [open, setOpen] = useState(false);
    const [view, setView] = useState<View>("home");
    const [shopTab, setShopTab] = useState<"head" | "extras">("head");
    const [picking, setPicking] = useState(false);

    useEffect(() => {
        if (!reached) return;
        toast.success(tStreak("milestoneToast", { days: reached }));
        clearMilestone();
    }, [clearMilestone, reached, tStreak]);

    useEffect(() => {
        if (!frozen) return;
        toast.info(t("frozenToast", { count: frozen }));
        clearMilestone();
    }, [clearMilestone, frozen, t]);

    if (!record) return null;

    const tier = getStreakTier(record.current);
    const visitedToday = record.history.includes(toDayKey());
    const unprotected = Boolean(pet) && isStreakUnprotected(record, pet?.freezes ?? 0);
    const species = pet?.species ?? null;
    const choosing = Boolean(pet) && (!species || picking);

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                setOpen(value);
                if (!value) setPicking(false);
            }}
        >
            <DialogTrigger asChild>
                <button
                    type="button"
                    data-tour="streak"
                    aria-label={[
                        tStreak("badgeLabel", { days: record.current }),
                        unprotected ? t("freeze.atRiskBadge") : null,
                    ]
                        .filter(Boolean)
                        .join(". ")}
                    title={unprotected ? t("freeze.atRiskBadge") : undefined}
                    className="border-rule hover:border-rule-strong relative flex h-9 shrink-0 items-center gap-1.5 rounded-full border pr-2.5 pl-1 sm:gap-2 sm:pr-3 transition-colors"
                >
                    {unprotected && (
                        <span className="bg-warn ring-paper absolute -top-0.5 left-6 size-2.5 rounded-full ring-2" />
                    )}
                    <span
                        className={twMerge(
                            "bg-wash relative flex size-7 items-center justify-center overflow-hidden rounded-full",
                            !species && "pet-nudge",
                        )}
                    >
                        {species ? (
                            <PetArt
                                species={species}
                                mood={mood}
                                equipped={pet?.equipped}
                                scene={false}
                                className="size-9"
                            />
                        ) : (
                            <span className="text-sm">?</span>
                        )}
                    </span>
                    <StreakMeter tier={tier.key} live={visitedToday} className="h-3.5 max-sm:hidden" />
                    <span className="font-mono text-xs tabular-nums">{record.current}</span>
                    {pet && (
                        <span className="border-rule flex items-center gap-1 border-l pl-2 font-mono text-xs tabular-nums">
                            <Coin className="size-3.5" />
                            {pet.coins}
                        </span>
                    )}
                </button>
            </DialogTrigger>

            <DialogContent
                className="dialog-tall sm:max-w-dialog-wide"
                onOpenAutoFocus={(event) => event.preventDefault()}
            >
                {choosing && pet ? (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("pickTitle")}</DialogTitle>
                            <DialogDescription>{t("pickSubtitle")}</DialogDescription>
                        </DialogHeader>
                        <PetPicker current={species} name={pet.name} onDone={() => setPicking(false)} />
                    </>
                ) : (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("title")}</DialogTitle>
                            <DialogDescription>{t("subtitle")}</DialogDescription>
                        </DialogHeader>

                        <div className="bg-wash flex gap-1 rounded-xl p-1">
                            {VIEWS.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    onClick={() => {
                                        setShopTab("head");
                                        setView(item);
                                    }}
                                    aria-pressed={view === item}
                                    className={twMerge(
                                        "text-ink-muted h-9 flex-1 rounded-lg text-sm font-medium transition-colors",
                                        view === item ? "bg-surface text-ink shadow-lg" : "hover:text-ink",
                                    )}
                                >
                                    {t(`views.${item}`)}
                                </button>
                            ))}
                        </div>

                        {pet && species && view === "home" && (
                            <PetHome
                                pet={pet}
                                species={species}
                                mood={mood}
                                freezeLimit={freeze.limit}
                                streak={record}
                                onChangeCharacter={() => setPicking(true)}
                                onOpenShop={() => {
                                    setShopTab("extras");
                                    setView("shop");
                                }}
                            />
                        )}
                        {pet && species && view === "shop" && (
                            <PetShop
                                pet={pet}
                                species={species}
                                catalog={catalog}
                                freeze={freeze}
                                initialTab={shopTab}
                            />
                        )}
                        {view === "achievements" && (
                            <PetAchievements achievements={achievements} rewards={achievementRewards} />
                        )}
                        {view === "streak" && <StreakDetails record={record} withHeader={false} />}
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
};
