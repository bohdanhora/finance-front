"use client";

import { useCallback, useState } from "react";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { setNewTransaction } from "api/main";
import { isNetworkError } from "lib/offline-queue";
import { showAxiosError } from "lib/utils";
import { ErrorResponse } from "types/other";
import useOfflineStore from "store/offline";
import { NewTransactionPaymentsPayload, NewTransactionResponseType } from "types/transactions";

const MERGED_WITH_BANK = "Transaction already came from the bank";

export type SubmitResult = { queued: true } | { queued: false; response: NewTransactionResponseType };

export const useSubmitTransaction = () => {
    const t = useTranslations("toasts");
    const add = useOfflineStore((state) => state.add);
    const [pending, setPending] = useState(false);

    const submit = useCallback(
        async (payload: NewTransactionPaymentsPayload): Promise<SubmitResult> => {
            setPending(true);
            try {
                const response = await setNewTransaction(payload);
                if (response.message === MERGED_WITH_BANK) toast.info(t("mergedWithBank"));
                return { queued: false, response };
            } catch (error) {
                if (isNetworkError(error)) {
                    add(payload);
                    return { queued: true };
                }
                showAxiosError(error as AxiosError<ErrorResponse>);
                throw error;
            } finally {
                setPending(false);
            }
        },
        [add, t],
    );

    return { submit, pending };
};
