import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ExpertList } from '@/components/expert/ExpertList';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { spacing } from '@/constants/theme';
import { useExperts } from '@/hooks/useExperts';
import { isBookable, sortExperts } from '@/lib/discover';
import { useAuthStore } from '@/store/authStore';

// Who is on Palam, for someone who has not made an account yet. Reached from
// the welcome screen. Each person opens their public profile, where "Sign up
// to book" takes over. Someone already signed in is better served by the
// home screen, so the button at the top sends them there.
export default function BrowseExpertsScreen() {
  const router = useRouter();
  const signedIn = useAuthStore((s) => Boolean(s.user));
  const { data, isLoading, isError, refetch } = useExperts({});
  const experts = useMemo(
    () => (data ? sortExperts(data.filter((e) => isBookable(e)), 'recommended') : undefined),
    [data],
  );
  const nobodyYet = !isLoading && !isError && experts !== undefined && experts.length === 0;

  const header = (
    <View style={styles.header}>
      <SectionHeader
        level="page"
        title="Who you could talk to"
        caption="Every expert here was read and approved by a person at Palam. Sessions are 30-minute video calls."
      />
      <Button
        title={signedIn ? 'Go to home' : 'Create account to book'}
        onPress={() =>
          signedIn
            ? router.replace('/(tabs)')
            : router.push({ pathname: '/(auth)/login', params: { mode: 'signup' } })
        }
      />
    </View>
  );

  return (
    <Screen>
      {nobodyYet ? (
        <View style={styles.empty}>
          {header}
          <EmptyState
            title="Experts are joining now"
            description="Nobody has open times this week. Create an account and tell us what you need, and a person at Palam will look for someone."
            icon="users"
          />
        </View>
      ) : (
        <ExpertList
          experts={experts}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onPressExpert={(e) => router.push(`/expert/${e.id}`)}
          ListHeaderComponent={header}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: spacing.lg, paddingBottom: spacing.lg, gap: spacing.lg },
  empty: { flex: 1, gap: spacing.md },
});
