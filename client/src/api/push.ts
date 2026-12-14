import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  PushStatusResponseDto,
  PushTestResponseDto,
  SubscribePushInput,
} from '@oruva/shared';
import { apiFetch } from './http';

export const PUSH_STATUS_QUERY_KEY = ['push', 'status'] as const;

export function usePushStatus() {
  return useQuery({
    queryKey: PUSH_STATUS_QUERY_KEY,
    queryFn: () => apiFetch<PushStatusResponseDto>('/api/v1/push/status'),
  });
}

export function useSubscribePush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubscribePushInput) =>
      apiFetch<PushStatusResponseDto>('/api/v1/push/subscribe', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (status) => {
      queryClient.setQueryData(PUSH_STATUS_QUERY_KEY, status);
    },
  });
}

export function useUnsubscribePush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (endpoint?: string) =>
      apiFetch<PushStatusResponseDto>('/api/v1/push/subscribe', {
        method: 'DELETE',
        body: endpoint ? JSON.stringify({ endpoint }) : undefined,
      }),
    onSuccess: (status) => {
      queryClient.setQueryData(PUSH_STATUS_QUERY_KEY, status);
    },
  });
}

export function useSendTestPush() {
  return useMutation({
    mutationFn: () =>
      apiFetch<PushTestResponseDto>('/api/v1/push/test', {
        method: 'POST',
      }),
  });
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
