import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { capture } from '@/services/analytics';
import {
  blockUser,
  fetchMyBlocks,
  sendReport,
  unblockUser,
  type SendReportInput,
} from '@/services/api';
import { useAuthStore } from '@/store/authStore';

// Reporting a person or a review to Palam, and blocking someone.

export const useSendReport = () =>
  useMutation({
    mutationFn: (input: SendReportInput) => sendReport(input),
    onSuccess: (_data, input) =>
      capture('report_sent', { reason: input.reason, about: input.reviewId ? 'review' : 'person' }),
  });

// The people the signed-in person has blocked. Empty when signed out.
export const useMyBlocks = () => {
  const userId = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['blocks', userId],
    enabled: Boolean(userId),
    queryFn: fetchMyBlocks,
    staleTime: 60_000,
  });
};

const useRefreshAfterBlock = () => {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['blocks'] });
    void qc.invalidateQueries({ queryKey: ['experts'] });
  };
};

export const useBlockUser = () => {
  const refresh = useRefreshAfterBlock();
  return useMutation({
    mutationFn: (userId: string) => blockUser(userId),
    onSuccess: () => {
      capture('person_blocked');
      refresh();
    },
  });
};

export const useUnblockUser = () => {
  const refresh = useRefreshAfterBlock();
  return useMutation({
    mutationFn: (userId: string) => unblockUser(userId),
    onSuccess: refresh,
  });
};
