import { MAIN_MONOBANK_TOKEN } from "lib/monobank";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { transactionsAxios } from "config/axios.instances";
import { showAxiosError } from "lib/utils";
import useStore from "store/general";
import { MonobankStatementItem } from "types/monobank";
import { Card, TransactionType } from "types/transactions";

export type MonobankLinkView = { accountId: string; cardId: string; tokenId?: string };

export type MonobankLinksResponse = {
    links: MonobankLinkView[];
    dismissed?: string[];
    active: boolean;
    available: boolean;
    updatedCards?: Card[];
    totalAmount?: number;
};

export type MonobankLinkPayload = Omit<MonobankLinkView, "tokenId"> & {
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
        mutationFn: async ({
            links,
            tokenId,
        }: {
            links: MonobankLinkPayload[];
            tokenId: string;
        }): Promise<MonobankLinksResponse> =>
            (
                await transactionsAxios.put("monobank/links", {
                    links,
                    ...(tokenId === MAIN_MONOBANK_TOKEN ? {} : { tokenId }),
                })
            ).data,
        onSuccess: (data) => queryClient.setQueryData(KEY, data),
        onError: showAxiosError,
    });
};

export type BankItemPayload = Pick<MonobankStatementItem, "id" | "time" | "amount" | "balance"> &
    Partial<
        Pick<
            MonobankStatementItem,
            | "description"
            | "comment"
            | "mcc"
            | "operationAmount"
            | "currencyCode"
            | "cashbackAmount"
            | "commissionRate"
            | "receiptId"
            | "counterName"
        >
    >;

export const bankItemPayload = (item: MonobankStatementItem): BankItemPayload => ({
    id: item.id,
    time: item.time,
    amount: item.amount,
    balance: item.balance,
    description: item.description,
    comment: item.comment,
    mcc: item.mcc,
    operationAmount: item.operationAmount,
    currencyCode: item.currencyCode,
    cashbackAmount: item.cashbackAmount,
    commissionRate: item.commissionRate,
    receiptId: item.receiptId,
    counterName: item.counterName,
});

export const sendBankDetails = async (
    items: BankItemPayload[],
): Promise<{ updated: number; updatedTransactions: TransactionType[] }> =>
    (await transactionsAxios.post("monobank/details", { items })).data;

export type MonobankImportPayload = {
    accountId: string;
    balance: number;
    items: BankItemPayload[];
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

export const useDismissBankOperations = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationKey: ["monobank-links", "dismiss"],
        mutationFn: async (payload: { ids: string[]; restore?: boolean }): Promise<{ dismissed: string[] }> =>
            (await transactionsAxios.post("monobank/dismiss", payload)).data,
        onSuccess: ({ dismissed }) =>
            queryClient.setQueryData<MonobankLinksResponse>(KEY, (current) => current && { ...current, dismissed }),
        onError: showAxiosError,
    });
};

export const useMatchBankOperation = () =>
    useMutation({
        mutationKey: ["monobank-links", "match"],
        mutationFn: async (payload: {
            accountId: string;
            item: BankItemPayload;
            transactionIds: string[];
        }): Promise<{ updatedTransactions: TransactionType[] }> =>
            (await transactionsAxios.post("monobank/match", payload)).data,
        onSuccess: ({ updatedTransactions }) => useStore.getState().setTransactions(updatedTransactions),
        onError: showAxiosError,
    });
