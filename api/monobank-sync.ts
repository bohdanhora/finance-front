import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { transactionsAxios } from "config/axios.instances";
import { showAxiosError } from "lib/utils";
import { Card } from "types/transactions";

export type MonobankLinkView = { accountId: string; cardId: string };

export type MonobankLinksResponse = {
    links: MonobankLinkView[];
    dismissed?: string[];
    active: boolean;
    available: boolean;
    updatedCards?: Card[];
    totalAmount?: number;
};

export type MonobankLinkPayload = MonobankLinkView & {
    currencyCode: number;
    balance: number;
    creditLimit: number;
};

const KEY = ["monobank-links"];

export const useMonobankLinks = (enabled: boolean) =>
    useQuery({
        queryKey: KEY,
        enabled,
        queryFn: async (): Promise<MonobankLinksResponse> => (await transactionsAxios.get("monobank/links")).data,
    });

export const useSaveMonobankLinks = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationKey: ["monobank-links", "save"],
        mutationFn: async (links: MonobankLinkPayload[]): Promise<MonobankLinksResponse> =>
            (await transactionsAxios.put("monobank/links", { links })).data,
        onSuccess: (data) => queryClient.setQueryData(KEY, data),
        onError: showAxiosError,
    });
};

export type MonobankImportPayload = {
    accountId: string;
    balance: number;
    items: {
        id: string;
        time: number;
        description?: string;
        comment?: string;
        mcc?: number;
        amount: number;
        balance: number;
    }[];
};

export const useImportMonobankOperations = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationKey: ["monobank-links", "import"],
        mutationFn: async (payload: MonobankImportPayload): Promise<{ added: number; linked: number }> =>
            (await transactionsAxios.post("monobank/import", payload)).data,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["all-info"] }),
        onError: showAxiosError,
    });
};
