import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { transactionsAxios } from "config/axios.instances";
import { showAxiosError } from "lib/utils";

export type NotificationSettings = { evening: boolean; streak: boolean; time: string };

export type NotificationsResponse = {
    publicKey: string | null;
    settings: NotificationSettings;
    devices: string[];
};

export type PushSubscribePayload = {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    timeZone: string;
    locale: string;
};

const KEY = ["notifications"];

export const useNotificationsQuery = () =>
    useQuery({
        queryKey: KEY,
        queryFn: async (): Promise<NotificationsResponse> => (await transactionsAxios.get("notifications")).data,
    });

const useNotificationsMutation = <T>(key: string, request: (payload: T) => Promise<NotificationsResponse>) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationKey: ["notifications", key],
        mutationFn: request,
        onSuccess: (data) => queryClient.setQueryData(KEY, data),
        onError: showAxiosError,
    });
};

export const usePushSubscribe = () =>
    useNotificationsMutation<PushSubscribePayload>(
        "subscribe",
        async (payload) => (await transactionsAxios.post("notifications/subscribe", payload)).data,
    );

export const usePushUnsubscribe = () =>
    useNotificationsMutation<{ endpoint: string }>(
        "unsubscribe",
        async (payload) => (await transactionsAxios.delete("notifications/subscribe", { data: payload })).data,
    );

export const useNotificationSettings = () =>
    useNotificationsMutation<Partial<NotificationSettings>>(
        "settings",
        async (payload) => (await transactionsAxios.put("notifications/settings", payload)).data,
    );

export const usePushTest = () =>
    useMutation({
        mutationKey: ["notifications", "test"],
        mutationFn: async (): Promise<{ sent: number }> => (await transactionsAxios.post("notifications/test")).data,
        onError: showAxiosError,
    });
