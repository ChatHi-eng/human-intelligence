import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingView } from '@/components/ui/LoadingView';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { colors, spacing, typography } from '@/constants/theme';
import { useMyBlocks, useUnblockUser } from '@/hooks/useSafety';
import { formatDay } from '@/lib/date';

// Everyone the signed-in person has blocked, with a way to undo each one.
// Reached from the You tab.
export default function BlockedScreen() {
  const { data: blocks, isLoading } = useMyBlocks();
  const { mutate: unblock, isPending, variables } = useUnblockUser();

  if (isLoading && !blocks) return <LoadingView label="Loading…" />;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <SectionHeader
          level="page"
          title="Blocked people"
          caption="You do not see them on Palam, and neither of you can book the other. They are not told."
        />
        {!blocks || blocks.length === 0 ? (
          <EmptyState
            title="Nobody is blocked"
            description="You can block someone from their profile or from a booking with them."
            icon="slash"
          />
        ) : (
          blocks.map((b) => (
            <View key={b.userId} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{b.name}</Text>
                <Text style={styles.when}>Blocked {formatDay(b.since)}</Text>
              </View>
              <Button
                title="Unblock"
                variant="secondary"
                loading={isPending && variables === b.userId}
                onPress={() =>
                  unblock(b.userId, {
                    onSuccess: () => Toast.show({ type: 'success', text1: `${b.name} is unblocked` }),
                    onError: (err) =>
                      Toast.show({
                        type: 'error',
                        text1: 'Could not unblock',
                        text2: err instanceof Error ? err.message : 'Unknown error',
                      }),
                  })
                }
              />
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  name: { ...typography.bodyStrong, color: colors.textPrimary },
  when: { ...typography.caption, color: colors.textSecondary },
});
