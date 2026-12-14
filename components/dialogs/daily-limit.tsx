"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Edit2Icon } from "lucide-react";

import { Button } from "ui/button";
import { Input } from "ui/input";
import { Label } from "ui/label";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "ui/dialog";
import { twMerge } from "lib/tw";
import { formatCurrency } from "lib/utils";
import { toMoneyInput } from "lib/money";
import { PaydayTarget } from "lib/daily-plan";

export const DailyLimit = ({
    limit,
    targets,
    recommended,
    balanced,
    symbol,
    onSave,
}: {
    limit: number | null;
    targets: PaydayTarget[];
    recommended: PaydayTarget | null;
    balanced: number | null;
    symbol: string;
    onSave: (limit: number | null) => void;
}) => {
    const t = useTranslations("possible.dailyLimit");
    const tDialogs = useTranslations("dialogs");
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState("");

    const isRecommended = (target: PaydayTarget) =>
        Boolean(recommended && target.date.isSame(recommended.date, "day") && target.safe === recommended.safe);
    const options = [
        ...targets.filter((target, index) => target.safe > 0 && index < 3),
        ...(recommended && !targets.some(isRecommended) ? [recommended] : []),
        ...targets.filter((target, index) => index >= 3 && isRecommended(target)),
    ]
        .filter((target, index, list) => list.findIndex((item) => item.safe === target.safe) === index)
        .sort((a, b) => a.date.valueOf() - b.date.valueOf());
    const amount = Number(value.replace(",", "."));
    const valid = value.trim() !== "" && Number.isFinite(amount) && amount > 0;

    const handleOpenChange = (next: boolean) => {
        if (next) setValue(limit ? toMoneyInput(limit) : recommended ? toMoneyInput(recommended.safe) : "");
        setOpen(next);
    };

    const save = (next: number | null) => {
        onSave(next);
        setOpen(false);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon-sm" className="-m-1.5 size-7" aria-label={t("title")}>
                    <Edit2Icon className="size-3" />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <form
                    className="space-y-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (valid) save(amount);
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>{t("title")}</DialogTitle>
                        <DialogDescription>{t("description")}</DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2">
                        <Label htmlFor="daily-limit">{t("label", { symbol })}</Label>
                        <Input
                            id="daily-limit"
                            inputMode="decimal"
                            value={value}
                            onChange={(event) => setValue(event.target.value.replace(/[^\d.,]/g, ""))}
                            placeholder={t("placeholder")}
                        />
                    </div>

                    {options.length > 0 && (
                        <div className="space-y-2">
                            <p className="label">{t("options")}</p>
                            <ul className="grid gap-1.5">
                                {options.map((target) => {
                                    const active = valid && Math.abs(amount - target.safe) < 0.01;
                                    return (
                                        <li key={target.date.valueOf()}>
                                            <button
                                                type="button"
                                                onClick={() => setValue(toMoneyInput(target.safe))}
                                                className={twMerge(
                                                    "border-rule hover:border-rule-strong hover:bg-wash flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
                                                    active && "border-accent bg-accent-wash hover:border-accent",
                                                )}
                                            >
                                                <span className="flex min-w-0 flex-col">
                                                    <span className="flex flex-wrap items-center gap-x-2">
                                                        {t("until", { date: target.date.format("DD.MM") })}
                                                        {isRecommended(target) && (
                                                            <span className="text-accent text-xs">
                                                                {t("recommended")}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="text-ink-faint text-xs">
                                                        {t("days", { days: target.days })}
                                                    </span>
                                                </span>
                                                <span className="shrink-0 font-mono tabular-nums">
                                                    {formatCurrency(target.safe)} {symbol}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                            {balanced !== null && balanced > 0 && (
                                <p className="text-ink-faint text-xs">
                                    {t("balanced", { amount: `${formatCurrency(balanced)} ${symbol}` })}
                                </p>
                            )}
                        </div>
                    )}

                    {options.length === 0 && <p className="text-ink-faint text-sm">{t("noOptions")}</p>}

                    <DialogFooter>
                        {limit !== null && (
                            <Button type="button" variant="ghost" className="sm:mr-auto" onClick={() => save(null)}>
                                {t("reset")}
                            </Button>
                        )}
                        <DialogClose asChild>
                            <Button type="button" variant="secondary">
                                {tDialogs("cancel")}
                            </Button>
                        </DialogClose>
                        <Button type="submit" disabled={!valid}>
                            {tDialogs("submit")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
