import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingView } from '@/components/ui/LoadingView';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { colors, spacing, typography } from '@/constants/theme';
import { useDailyEarningsSeries, useEarningsBuckets } from '@/hooks/useEarnings';
import { useAppConfig } from '@/hooks/useNotificationPrefs';
import { formatCurrency } from '@/lib/format';
import { DEFAULT_APP_CONFIG } from '@/services/api';

export default function ExpertEarningsScreen() {
  const { data: config = DEFAULT_APP_CONFIG } = useAppConfig();
  const router = useRouter();
  const { data: buckets, isLoading } = useEarningsBuckets();
  const { data: daily } = useDailyEarningsSeries();
  const month = buckets?.find((b) => b.periodLabel === 'This month');

  if (isLoading && !buckets) return <LoadingView label="Loading earnings…" />;

  const chartData =
    daily?.map((cents, i) => ({
      value: cents / 100,
      label: i % 2 === 0 ? `${i + 1}` : '',
      frontColor: colors.accent,
    })) ?? [];

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <SectionHeader level="page" title="Earnings" caption="What you earned from sessions that have taken place." />
        <View style={styles.row}>
          {buckets?.map((b) => (
            <Card key={b.periodLabel} style={{ flex: 1 }}>
              <Text style={styles.label}>{b.periodLabel}</Text>
              <Text style={styles.value}>{formatCurrency(b.payoutCents)}</Text>
              <Text style={styles.meta}>
                {b.bookingCount} session{b.bookingCount === 1 ? '' : 's'}
              </Text>
            </Card>
          ))}
        </View>
        <Card style={{ marginTop: spacing.lg }}>
          <Text style={styles.cardTitle}>Last 14 days</Text>
          <BarChart
            data={chartData}
            barWidth={14}
            spacing={10}
            roundedTop
            roundedBottom
            hideRules
            yAxisThickness={0}
            xAxisThickness={0}
            xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 11 }}
            yAxisTextStyle={{ color: colors.textMuted, fontSize: 11 }}
            noOfSections={4}
          />
        </Card>
        <Card style={{ marginTop: spacing.lg }}>
          <Text style={styles.cardTitle}>Payouts</Text>
          {month ? (
            <View style={styles.payoutRows}>
              <View style={styles.payoutRow}>
                <Text style={styles.cardBody}>Waiting to be paid out</Text>
                <Text style={styles.payoutValue}>{formatCurrency(month.waitingCents)}</Text>
              </View>
              <View style={styles.payoutRow}>
                <Text style={styles.cardBody}>Paid out this month</Text>
                <Text style={styles.payoutValue}>{formatCurrency(month.paidOutCents)}</Text>
              </View>
            </View>
          ) : null}
          <Text style={styles.cardBody}>
            You are paid {config.payoutHoldHours} hours after each session. The money waits in
            your Stripe balance until then, and Stripe sends it to your bank, which usually
            takes 1 to 2 business days more. The amounts above are what you receive. You set
            up and change your bank details in Session settings.
          </Text>
          <Button
            title="Open Session settings"
            variant="secondary"
            onPress={() => router.push('/studio/session-settings')}
            style={{ marginTop: spacing.md }}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  label: { ...typography.caption, color: colors.textSecondary },
  value: { ...typography.heading, color: colors.textPrimary, marginTop: 4 },
  meta: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  cardTitle: { ...typography.bodyStrong, color: colors.textPrimary, marginBottom: spacing.sm },
  cardBody: { ...typography.body, color: colors.textSecondary },
  payoutRows: { marginVertical: spacing.md, borderTopWidth: 1, borderColor: colors.border },
  payoutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  payoutValue: { ...typography.bodyStrong, color: colors.textPrimary },
});
