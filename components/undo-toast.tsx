"use client";

import { Button } from "components/ui/button";

export const UndoToast = ({
    message,
    action,
    onUndo,
    closeToast,
}: {
    message: string;
    action: string;
    onUndo: () => void;
    closeToast?: () => void;
}) => (
    <div className="flex w-full items-center justify-between gap-3">
        <span className="text-sm">{message}</span>
        <Button
            size="sm"
            variant="secondary"
            className="shrink-0"
            onClick={() => {
                closeToast?.();
                onUndo();
            }}
        >
            {action}
        </Button>
    </div>
);
