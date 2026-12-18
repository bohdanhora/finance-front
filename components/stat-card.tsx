import { twMerge } from "lib/tw";

import { ApproxAmount } from "./approx-amount";
import { Hint } from "./hint";

export const StatCard = ({
    label,
    value,
    secondary,
    amount,
    action,
    hint,
    tone,
    className,
}: {
    label: string;
    value: React.ReactNode;
    secondary?: React.ReactNode;
    amount?: number;
    action?: React.ReactNode;
    hint?: string;
    tone?: "accent" | "signal" | "warn";
    className?: string;
}) => {
    return (
        <div className={twMerge("relative flex min-w-0 flex-col gap-3 p-4 sm:p-5", className)}>
            <div className="flex min-h-5 items-start justify-between gap-2">
                <p className="label flex min-w-0 items-center gap-1.5">
                    {tone && (
                        <span
                            className={twMerge("tick", tone === "signal" && "bg-signal", tone === "warn" && "bg-warn")}
                        />
                    )}
                    <span className="min-w-0">{label}</span>
                    {hint && <Hint text={hint} />}
                </p>
                {action}
            </div>
            <p
                className={twMerge(
                    "figure figure-light text-figure min-w-0 truncate",
                    tone === "accent" && "text-accent",
                    tone === "signal" && "text-signal",
                    tone === "warn" && "text-warn",
                )}
            >
                {value}
            </p>
            {(secondary || amount !== undefined) && (
                <div className="text-ink-faint flex flex-col gap-0.5 font-mono text-2xs tabular-nums">
                    {amount !== undefined && <ApproxAmount value={amount} />}
                    {secondary && <div>{secondary}</div>}
                </div>
            )}
        </div>
    );
};
