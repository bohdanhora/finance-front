"use client";

import { useCallback, useState } from "react";
import { AxiosError } from "axios";

import { setNewTransaction } from "api/main";
import { isNetworkError } from "lib/offline-queue";
import { showAxiosError } from "lib/utils";
import { ErrorResponse } from "types/other";
import useOfflineStore from "store/offline";
import { NewTransactionPaymentsPayload, NewTransactionResponseType } from "types/transactions";

export type SubmitResult = { queued: true } | { queued: false; response: NewTransactionResponseType };

export const useSubmitTransaction = () => {
    const add = useOfflineStore((state) => state.add);
    const [pending, setPending] = useState(false);

    const submit = useCallback(
        async (payload: NewTransactionPaymentsPayload): Promise<SubmitResult> => {
            setPending(true);
            try {
                return { queued: false, response: await setNewTransaction(payload) };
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
        [add],
    );

    return { submit, pending };
};
