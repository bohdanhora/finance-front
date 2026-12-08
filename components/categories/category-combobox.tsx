"use client";

import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { twMerge } from "lib/tw";

import { CATEGORY_KEYS, CategoryKey, EXPENSE_CATEGORY_KEYS, getCategoryLabel } from "constants/categories";
import { Button } from "components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "components/ui/dialog";
import { Input } from "components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import { useIsMobile } from "hooks/use-is-mobile";
import { CategoryBadge } from "./category-icon";

type Props = {
    value: string;
    onChange: (value: string) => void;
    includeIncome?: boolean;
    allowCustom?: boolean;
    excludedKeys?: CategoryKey[];
    className?: string;
};

export const CategoryCombobox = ({
    value,
    onChange,
    includeIncome = false,
    allowCustom = true,
    excludedKeys = [],
    className,
}: Props) => {
    const tCategories = useTranslations("categories");
    const tDialogs = useTranslations("dialogs");
    const isMobile = useIsMobile();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const keys = (includeIncome ? CATEGORY_KEYS : EXPENSE_CATEGORY_KEYS).filter((key) => !excludedKeys.includes(key));

    const options = useMemo(() => keys.map((key) => ({ key, label: tCategories(key) })), [keys, tCategories]);
    const normalizedQuery = query.trim().replace(/\s+/g, " ");
    const filtered = options.filter(
        ({ key, label }) =>
            key.toLowerCase().includes(normalizedQuery.toLowerCase()) ||
            label.toLocaleLowerCase().includes(normalizedQuery.toLocaleLowerCase()),
    );
    const exactMatch = options.some(
        ({ key, label }) =>
            key.toLocaleLowerCase() === normalizedQuery.toLocaleLowerCase() ||
            label.toLocaleLowerCase() === normalizedQuery.toLocaleLowerCase(),
    );
    const selectedLabel = value ? getCategoryLabel(value, tCategories) : tDialogs("chooseCategory");

    const select = (nextValue: string) => {
        onChange(nextValue);
        setQuery("");
        setOpen(false);
    };

    const changeOpen = (nextOpen: boolean) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery("");
    };

    const submitQuery = () => {
        if (!normalizedQuery) return;

        const exactOption = options.find(
            ({ key, label }) =>
                key.toLocaleLowerCase() === normalizedQuery.toLocaleLowerCase() ||
                label.toLocaleLowerCase() === normalizedQuery.toLocaleLowerCase(),
        );

        if (!allowCustom && !exactOption) return;

        select(exactOption?.key ?? normalizedQuery);
    };

    const trigger = (
        <Button
            type="button"
            variant="popover"
            role="combobox"
            aria-expanded={open}
            className={twMerge("h-11 w-full justify-between px-3 font-normal", !value && "text-ink-faint", className)}
        >
            <span className="flex min-w-0 items-center gap-2">
                {value && <CategoryBadge category={value} className="size-6 rounded-md" iconClassName="size-3.5" />}
                <span className="truncate">{selectedLabel}</span>
            </span>
            <ChevronsUpDown className="text-ink-faint size-4" />
        </Button>
    );

    const search = (
        <div className="relative shrink-0">
            <Search className="text-ink-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
                autoFocus={isMobile === false}
                enterKeyHint="done"
                maxLength={40}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key !== "Enter" || !normalizedQuery) return;
                    event.preventDefault();
                    submitQuery();
                }}
                placeholder={tDialogs("categorySearch")}
                className="pl-9"
            />
        </div>
    );

    const list = (
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain">
            {filtered.map(({ key, label }) => (
                <button
                    key={key}
                    type="button"
                    onClick={() => select(key)}
                    className="hover:bg-wash flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm"
                >
                    <CategoryBadge category={key} className="size-8 rounded-lg" iconClassName="size-4" />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    {value === key && <Check className="size-4 text-accent" />}
                </button>
            ))}

            {allowCustom && normalizedQuery && !exactMatch && (
                <button
                    type="button"
                    onClick={() => select(normalizedQuery)}
                    className="hover:bg-wash flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-dashed px-2.5 py-2.5 text-left text-sm"
                >
                    <Plus className="size-4 text-accent" />
                    <span className="truncate">{tDialogs("createCategory", { name: normalizedQuery })}</span>
                </button>
            )}

            {filtered.length === 0 && (!allowCustom || !normalizedQuery) && (
                <p className="text-ink-faint px-3 py-6 text-center text-sm">{tDialogs("noCategories")}</p>
            )}
        </div>
    );

    if (isMobile) {
        return (
            <Dialog open={open} onOpenChange={changeOpen}>
                <DialogTrigger asChild>{trigger}</DialogTrigger>
                <DialogContent
                    showCloseButton={false}
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    className="flex flex-col gap-3"
                >
                    <span aria-hidden="true" className="bg-rule mx-auto h-1 w-10 shrink-0 rounded-full" />
                    <DialogTitle className="shrink-0 text-base">{tDialogs("category")}</DialogTitle>
                    {search}
                    {list}
                </DialogContent>
            </Dialog>
        );
    }

    return (
        <Popover modal open={open} onOpenChange={changeOpen}>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            <PopoverContent
                align="start"
                collisionPadding={12}
                className="flex max-h-96 w-(--radix-popover-trigger-width) flex-col gap-2 p-2"
            >
                {search}
                {list}
            </PopoverContent>
        </Popover>
    );
};
