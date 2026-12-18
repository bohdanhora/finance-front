import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { transactionsAxios } from "config/axios.instances";
import { showAxiosError } from "lib/utils";
import { Card } from "types/transactions";

export type MonobankLinkView = { accountId: string; cardId: string };

export type MonobankLinksResponse = {
    links: MonobankLinkView[];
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
