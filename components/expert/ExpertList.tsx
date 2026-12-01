import { FlatList, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingView } from '@/components/ui/LoadingView';
import { ExpertCard } from '@/components/expert/ExpertCard';
import { colors, spacing } from '@/constants/theme';
import type { Expert } from '@/types/user';

export type ExpertListProps = {
  experts: Expert[] | undefined;
  isLoading: boolean;
  /** The list could not be loaded (as opposed to loading fine and being empty). */
  isError?: boolean;
  onRetry?: () => void;
  onPressExpert: (expert: Expert) => void;
  ListHeaderComponent?: React.ReactElement;
  /** Shown when nothing matches. Defaults to a plain "no match" message. */
  ListEmptyComponent?: React.ReactElement;
};

// The list of people on Discover: one person per row, photo on the left.
export const ExpertList = ({
  experts,
  isLoading,
  isError,
  onRetry,
  onPressExpert,
  ListHeaderComponent,
  ListEmptyComponent,
}: ExpertListProps) => {
  if (isLoading && !experts) return <LoadingView label="Finding experts…" />;
  // A failed load is not "nobody matches": say what happened and offer a retry.
  if (isError && !experts) {
    return (
      <View style={styles.failed}>
        <EmptyState
          title="We couldn't load the experts"
          description="Check your connection and try again."
          icon="wifi-off"
        />
        {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
      </View>
    );
  }
  // One list for both cases, so the search box in the header keeps focus
  // when a search stops matching.
  return (
    <FlatList
      data={experts ?? []}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        ListEmptyComponent ?? (
        <EmptyState
          title="No experts match"
          description="Try fewer words, another field, or a wider price range."
          icon="search"
        />
        )
      }
      keyExtractor={(e) => e.id}
      renderItem={({ item }) => (
        <ExpertCard expert={item} onPress={() => onPressExpert(item)} />
      )}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={ListHeaderComponent}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    />
  );
};

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxxl },
  failed: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  separator: { height: 1, backgroundColor: colors.border, marginVertical: spacing.lg },
});
