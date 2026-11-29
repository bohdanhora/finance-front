"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Info } from "lucide-react";

const GAP = 8;
const MARGIN = 12;

type Position = { top: number; left: number; maxWidth: number };

export const Hint = ({ text }: { text: string }) => {
    const id = useId();
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState<Position | null>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const tipRef = useRef<HTMLSpanElement>(null);

    const touchRef = useRef(false);

    const place = useCallback(() => {
        const button = buttonRef.current;
        const tip = tipRef.current;
        if (!button || !tip) return;

        const anchor = button.getBoundingClientRect();
        const viewportWidth = document.documentElement.clientWidth;
        const viewportHeight = window.innerHeight;
        const maxWidth = viewportWidth - MARGIN * 2;
        const width = Math.min(tip.offsetWidth, maxWidth);
        const height = tip.offsetHeight;

        const centered = anchor.left + anchor.width / 2 - width / 2;
        const left = Math.max(MARGIN, Math.min(centered, viewportWidth - MARGIN - width));

        const below = anchor.bottom + GAP;
        const above = anchor.top - GAP - height;
        const fitsBelow = below + height <= viewportHeight - MARGIN;
        const top = fitsBelow || above < MARGIN ? below : above;

        setPosition((prev) =>
            prev && prev.top === top && prev.left === left && prev.maxWidth === maxWidth
                ? prev
                : { top, left, maxWidth },
        );
    }, []);

    useLayoutEffect(() => {
        if (!open) {
            setPosition(null);
            return;
        }
        place();
    }, [open, place, text]);

    useEffect(() => {
        if (!open) return;

        const onPointerDown = (event: PointerEvent) => {
            if (!buttonRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false);
        };

        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKey);
        window.addEventListener("scroll", place, true);
        window.addEventListener("resize", place);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("scroll", place, true);
            window.removeEventListener("resize", place);
        };
    }, [open, place]);

    return (
        <span className="relative inline-flex">
            <button
                ref={buttonRef}
                type="button"
                aria-label={text}
                aria-expanded={open}
                aria-describedby={open ? id : undefined}
                onPointerDown={(event) => {
                    touchRef.current = event.pointerType !== "mouse";
                }}
                onMouseEnter={() => !touchRef.current && setOpen(true)}
                onMouseLeave={() => !touchRef.current && setOpen(false)}
                onFocus={() => !touchRef.current && setOpen(true)}
                onBlur={() => !touchRef.current && setOpen(false)}
                onClick={() => touchRef.current && setOpen((prev) => !prev)}
                className="text-ink-faint hover:text-accent aria-expanded:text-accent -m-1.5 inline-flex size-7 shrink-0 cursor-help items-center justify-center transition-colors"
            >
                <Info className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {open &&
                createPortal(
                    <span
                        ref={tipRef}
                        id={id}
                        role="tooltip"
                        style={{
                            top: position?.top ?? 0,
                            left: position?.left ?? 0,
                            maxWidth: position?.maxWidth,
                            visibility: position ? "visible" : "hidden",
                        }}
                        className="border-rule-strong bg-surface text-ink pointer-events-none fixed z-100 w-tip rounded-xl border p-3 font-sans text-xs leading-relaxed font-normal tracking-normal normal-case shadow-xl"
                    >
                        {text}
                    </span>,
                    document.body,
                )}
        </span>
    );
};
