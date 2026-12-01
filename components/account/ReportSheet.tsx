import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { colors, spacing, typography } from '@/constants/theme';
import { useBlockUser, useMyBlocks, useSendReport, useUnblockUser } from '@/hooks/useSafety';
import type { ReportReason } from '@/services/api';

export type ReportSheetProps = {
  visible: boolean;
  onClose: () => void;
  // Who this is about. For a review, the person who wrote it.
  person: { id: string; name: string } | null;
  // Set when the report is about one review, or came from one booking.
  reviewId?: string;
  bookingId?: string;
  // Runs after a block, for a screen that should not stay on someone who has
  // just been blocked.
  onBlocked?: () => void;
};

const REASONS: { id: ReportReason; label: string }[] = [
  { id: 'harassment', label: 'Rude, abusive or harassing' },
  { id: 'inappropriate', label: 'Inappropriate or offensive content' },
  { id: 'scam', label: 'A scam, or asked to pay outside Palam' },
  { id: 'safety', label: 'I felt unsafe' },
  { id: 'other', label: 'Something else' },
];

// Tell Palam about a person or a review, and block the person if you want
// nothing more to do with them. Reachable from an expert's profile, from each
// review, and from a booking.
export const ReportSheet = ({
  visible,
  onClose,
  person,
  reviewId,
  bookingId,
  onBlocked,
}: ReportSheetProps) => {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const { mutate: send, isPending: sending } = useSendReport();
  const { data: blocks } = useMyBlocks();
  const { mutate: block, isPending: blocking } = useBlockUser();
  const { mutate: unblock, isPending: unblocking } = useUnblockUser();

  const name = person?.name ?? 'this person';
  const isBlocked = Boolean(person && blocks?.some((b) => b.userId === person.id));
  const aboutReview = Boolean(reviewId);

  const close = () => {
    if (sending) return;
    setReason(null);
    setDetails('');
    setSent(false);
    onClose();
  };

  const onSend = () => {
    if (!reason) return;
    send(
      {
        reportedUserId: person?.id ?? null,
        reviewId: reviewId ?? null,
        bookingId: bookingId ?? null,
        reason,
        details,
      },
      {
        onSuccess: () => setSent(true),
        onError: (err) =>
          Toast.show({
            type: 'error',
            text1: 'Could not send your report',
            text2: err instanceof Error ? err.message : 'Unknown error',
          }),
      },
    );
  };

  const onToggleBlock = () => {
    if (!person) return;
    const failed = (err: unknown) =>
      Toast.show({
        type: 'error',
        text1: isBlocked ? 'Could not unblock' : 'Could not block',
        text2: err instanceof Error ? err.message : 'Unknown error',
      });
    if (isBlocked) {
      unblock(person.id, {
        onSuccess: () => Toast.show({ type: 'success', text1: `${name} is unblocked` }),
        onError: failed,
      });
      return;
    }
    block(person.id, {
      onSuccess: () => {
        Toast.show({ type: 'success', text1: `${name} is blocked` });
        close();
        onBlocked?.();
      },
      onError: failed,
    });
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
      <View style={styles.sheet} accessibilityViewIsModal>
        <ScrollView
          contentContainerStyle={styles.content}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          {sent ? (
            <>
              <Text style={styles.title} accessibilityRole="header">
                Report received
              </Text>
              <Text style={styles.body}>
                Thank you. A person at Palam reads every report and decides what to do. We do not
                tell {name} who sent it.
              </Text>
              <Button title="Done" variant="secondary" onPress={close} />
            </>
          ) : (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {aboutReview ? 'Report this review' : `Report ${name}`}
              </Text>
              <Text style={styles.body}>
                What is wrong? A person at Palam reads every report. We do not tell {name} who
                sent it.
              </Text>
              <View accessibilityRole="radiogroup" style={styles.reasons}>
                {REASONS.map((r) => {
                  const chosen = reason === r.id;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => setReason(r.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: chosen }}
                      style={[styles.reason, chosen && styles.reasonChosen]}
                    >
                      <View style={[styles.mark, chosen && styles.markChosen]}>
                        {chosen ? <Icon name="check" size={14} color={colors.onAccent} /> : null}
                      </View>
                      <Text style={styles.reasonLabel}>{r.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={details}
                onChangeText={setDetails}
                placeholder="Anything that would help us understand (optional)"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="More detail, optional"
                multiline
                maxLength={1000}
                style={styles.input}
              />
              <Button title="Send report" onPress={onSend} disabled={!reason} loading={sending} />
            </>
          )}

          {person ? (
            <View style={styles.blockBox}>
              <Text style={styles.blockTitle}>
                {isBlocked ? `You have blocked ${name}` : `Block ${name}`}
              </Text>
              <Text style={styles.body}>
                {isBlocked
                  ? 'Unblock them to see them on Palam again and allow bookings between you.'
                  : `You will stop seeing ${name} on Palam, and neither of you will be able to book the other. They are not told.`}
              </Text>
              <Button
                title={isBlocked ? `Unblock ${name}` : `Block ${name}`}
                variant={isBlocked ? 'secondary' : 'dangerQuiet'}
                onPress={onToggleBlock}
                loading={blocking || unblocking}
              />
            </View>
          ) : null}

          {!sent ? <Button title="Cancel" variant="ghost" onPress={close} /> : null}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.textPrimary,
    maxHeight: '90%',
  },
  content: { padding: spacing.xl, gap: spacing.md },
  title: { ...typography.title, color: colors.textPrimary },
  body: { ...typography.body, color: colors.textSecondary },
  reasons: { gap: spacing.sm },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reasonChosen: { borderColor: colors.textPrimary, backgroundColor: colors.surface },
  mark: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markChosen: { backgroundColor: colors.accent },
  reasonLabel: { ...typography.body, color: colors.textPrimary, flex: 1 },
  input: {
    ...typography.body,
    color: colors.textPrimary,
    minHeight: 84,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    textAlignVertical: 'top',
  },
  blockBox: {
    marginTop: spacing.sm,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  blockTitle: { ...typography.heading, color: colors.textPrimary },
});
