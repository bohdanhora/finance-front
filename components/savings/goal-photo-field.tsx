"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { Button } from "components/ui/button";
import { Label } from "components/ui/label";
import { readGoalPhoto } from "lib/goal-photo";
import { twMerge } from "lib/tw";

type Props = {
    value: string;
    onChange: (value: string) => void;
};

export const useGoalPhotoReader = (onChange: (value: string) => void) => {
    const t = useTranslations("savings");
    const [busy, setBusy] = useState(false);

    const read = async (file?: File | null) => {
        if (!file) return;
        setBusy(true);
        try {
            onChange(await readGoalPhoto(file));
        } catch (error) {
            const code = error instanceof Error ? error.message : "";
            toast.error(
                t(code === "notImage" ? "photoNotImage" : code === "tooBig" ? "photoTooBig" : "photoUnreadable"),
            );
        } finally {
            setBusy(false);
        }
    };

    return { busy, read };
};

export const pastedImage = (event: React.ClipboardEvent) =>
    Array.from(event.clipboardData.items)
        .find((item) => item.kind === "file" && item.type.startsWith("image/"))
        ?.getAsFile() ?? null;

export const GoalPhotoField = ({ value, onChange }: Props) => {
    const t = useTranslations("savings");
    const input = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const { busy, read } = useGoalPhotoReader(onChange);

    return (
        <div className="space-y-2">
            <Label>{t("photo")}</Label>
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => input.current?.click()}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(event) => {
                        event.preventDefault();
                        setDragging(false);
                        void read(event.dataTransfer.files?.[0]);
                    }}
                    className={twMerge(
                        "border-rule text-ink-faint hover:border-accent hover:text-accent bg-wash relative flex size-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed transition-colors",
                        value && "border-solid",
                        dragging && "border-accent text-accent",
                    )}
                    aria-label={value ? t("photoChange") : t("photoUpload")}
                >
                    {busy ? (
                        <Loader2 className="size-5 animate-spin" />
                    ) : value ? (
                        <img src={value} alt="" className="size-full object-contain p-1" />
                    ) : (
                        <ImagePlus className="size-6" />
                    )}
                </button>
                <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => input.current?.click()}
                        >
                            <ImagePlus />
                            {value ? t("photoChange") : t("photoUpload")}
                        </Button>
                        {value && (
                            <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
                                <X />
                                {t("photoRemove")}
                            </Button>
                        )}
                    </div>
                    <p className="text-ink-faint text-xs">{t("photoHint")}</p>
                </div>
            </div>
            <input
                ref={input}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/heic"
                className="hidden"
                onChange={(event) => {
                    void read(event.target.files?.[0]);
                    event.target.value = "";
                }}
            />
        </div>
    );
};
