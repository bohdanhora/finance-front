"use client";

import * as React from "react";
import { CalendarDays } from "lucide-react";
import { enUS, ru, uk } from "date-fns/locale";
import { useLocale } from "next-intl";

import { Button } from "components/ui/button";
import { Calendar } from "components/ui/calendar";
import { Input } from "components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import { twMerge } from "lib/tw";

const copy = {
    en: { placeholder: "Choose a date", clear: "Clear", today: "Today", time: "Time" },
    ru: { placeholder: "Выберите дату", clear: "Очистить", today: "Сегодня", time: "Время" },
    ua: { placeholder: "Оберіть дату", clear: "Очистити", today: "Сьогодні", time: "Час" },
} as const;

const parseDateValue = (value?: string) => {
    if (!value) return undefined;

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    if (
        !year ||
        !month ||
        !day ||
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return undefined;
    }

    return date;
};

const toDateValue = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

type DatePickerProps = Omit<React.ComponentProps<typeof Button>, "value" | "onChange"> & {
    value?: string;
    placeholder?: string;
    onChange: (value: string) => void;
    disabledDates?: React.ComponentProps<typeof Calendar>["disabled"];
};

type DateObjectPickerProps = Omit<React.ComponentProps<typeof Button>, "value" | "onChange"> & {
    value?: Date;
    onChange: (value: Date) => void;
    disabledDates?: React.ComponentProps<typeof Calendar>["disabled"];
};

type DatePickerShellProps = Omit<React.ComponentProps<typeof Button>, "value" | "onChange"> & {
    selectedDate?: Date;
    onSelectDate: (value?: Date) => void;
    disabledDates?: React.ComponentProps<typeof Calendar>["disabled"];
    clearable?: boolean;
    placeholder?: string;
};

const DatePickerShell = React.forwardRef<HTMLButtonElement, DatePickerShellProps>(
    (
        {
            selectedDate,
            onSelectDate,
            disabledDates,
            clearable = false,
            placeholder,
            className,
            disabled,
            ...triggerProps
        },
        ref,
    ) => {
        const locale = useLocale() as keyof typeof copy;
        const currentCopy = copy[locale] ?? copy.en;
        const dateLocale = locale === "ru" ? ru : locale === "ua" ? uk : enUS;
        const intlLocale = locale === "ru" ? "ru-RU" : locale === "ua" ? "uk-UA" : "en-US";
        const [open, setOpen] = React.useState(false);
        const today = React.useMemo(() => new Date(), []);

        const selectDate = (date?: Date) => {
            if (!date) return;
            onSelectDate(date);
            setOpen(false);
        };

        return (
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        ref={ref}
                        type="button"
                        variant="popover"
                        disabled={disabled}
                        className={twMerge(
                            "h-11 w-full justify-start px-3 text-left font-sans text-sm normal-case tracking-normal hover:border-ink-faint sm:h-10",
                            !selectedDate && "text-ink-faint",
                            className,
                        )}
                        {...triggerProps}
                    >
                        <CalendarDays className="text-ink-faint mr-1 size-4" />
                        <span className="min-w-0 flex-1 truncate">
                            {selectedDate
                                ? new Intl.DateTimeFormat(intlLocale, {
                                      day: "numeric",
                                      month: "long",
                                      year: "numeric",
                                  }).format(selectedDate)
                                : (placeholder ?? currentCopy.placeholder)}
                        </span>
                    </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={8} className="w-auto overflow-hidden p-0">
                    <Calendar
                        mode="single"
                        selected={selectedDate}
                        defaultMonth={selectedDate}
                        onSelect={selectDate}
                        disabled={disabledDates}
                        locale={dateLocale}
                        weekStartsOn={locale === "en" ? 0 : 1}
                        captionLayout="dropdown"
                        startMonth={new Date(1900, 0, 1)}
                        endMonth={new Date(today.getFullYear() + 30, 11, 31)}
                        footer={
                            <div className="border-rule mt-3 flex items-center justify-between border-t pt-3">
                                {clearable ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={!selectedDate}
                                        onClick={() => {
                                            onSelectDate(undefined);
                                            setOpen(false);
                                        }}
                                    >
                                        {currentCopy.clear}
                                    </Button>
                                ) : (
                                    <span />
                                )}
                                <Button type="button" variant="secondary" size="sm" onClick={() => selectDate(today)}>
                                    {currentCopy.today}
                                </Button>
                            </div>
                        }
                    />
                </PopoverContent>
            </Popover>
        );
    },
);

DatePickerShell.displayName = "DatePickerShell";

const DatePicker = React.forwardRef<HTMLButtonElement, DatePickerProps>(({ value, onChange, ...props }, ref) => (
    <DatePickerShell
        ref={ref}
        selectedDate={parseDateValue(value)}
        onSelectDate={(date) => onChange(date ? toDateValue(date) : "")}
        clearable
        {...props}
    />
));

DatePicker.displayName = "DatePicker";

const toTimeValue = (date: Date) =>
    `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

const formatTimeDraft = (raw: string) => {
    let digits = raw.replace(/\D/g, "");
    if (digits.length > 0 && Number(digits[0]) > 2) digits = `0${digits}`;
    if (digits.length > 1 && Number(digits.slice(0, 2)) > 23) digits = `0${digits}`;
    if (digits.length > 2 && Number(digits[2]) > 5) digits = `${digits.slice(0, 2)}0${digits.slice(2)}`;
    digits = digits.slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
};

const parseTimeValue = (value: string) => {
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    if (!match) return undefined;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return undefined;
    return { hours, minutes };
};

const isValidDate = (date?: Date): date is Date => !!date && !Number.isNaN(date.getTime());

type TimeInputProps = {
    value: Date;
    onChange: (value: Date) => void;
    disabled?: boolean;
    label: string;
};

const TimeInput = ({ value, onChange, disabled, label }: TimeInputProps) => {
    const [draft, setDraft] = React.useState<string | null>(null);

    const commit = (hours: number, minutes: number) => {
        const next = new Date(value);
        next.setHours(hours, minutes, 0, 0);
        onChange(next);
    };

    const changeDraft = (raw: string) => {
        const formatted = formatTimeDraft(raw);
        setDraft(formatted);
        const parsed = parseTimeValue(formatted);
        if (parsed) commit(parsed.hours, parsed.minutes);
    };

    const step = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const caret = event.currentTarget.selectionStart ?? 0;
        const delta = event.key === "ArrowUp" ? 1 : -1;
        const total = value.getHours() * 60 + value.getMinutes() + (caret < 3 ? delta * 60 : delta);
        const wrapped = (total + 24 * 60) % (24 * 60);
        setDraft(null);
        commit(Math.floor(wrapped / 60), wrapped % 60);
        const input = event.currentTarget;
        requestAnimationFrame(() => input.setSelectionRange(caret, caret));
    };

    return (
        <Input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="00:00"
            maxLength={5}
            aria-label={label}
            value={draft ?? toTimeValue(value)}
            onChange={(event) => changeDraft(event.target.value)}
            onKeyDown={step}
            onFocus={(event) => event.currentTarget.select()}
            onBlur={() => setDraft(null)}
            disabled={disabled}
            className="w-20 shrink-0 text-center font-mono sm:h-10"
        />
    );
};

const DateObjectPicker = React.forwardRef<HTMLButtonElement, DateObjectPickerProps>(
    ({ value, onChange, className, ...props }, ref) => {
        const locale = useLocale() as keyof typeof copy;
        const current = isValidDate(value) ? value : new Date();

        const changeDay = (date?: Date) => {
            if (!date) return;
            const next = new Date(current);
            next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
            onChange(next);
        };

        return (
            <div className="flex gap-2">
                <DatePickerShell
                    ref={ref}
                    selectedDate={isValidDate(value) ? value : undefined}
                    onSelectDate={changeDay}
                    className={twMerge("min-w-0 flex-1", className)}
                    {...props}
                />
                <TimeInput
                    value={current}
                    onChange={onChange}
                    disabled={props.disabled}
                    label={(copy[locale] ?? copy.en).time}
                />
            </div>
        );
    },
);

DateObjectPicker.displayName = "DateObjectPicker";

export { DateObjectPicker, DatePicker, formatTimeDraft };
