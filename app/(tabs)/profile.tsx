import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { SignOutSheet } from '@/components/account/SignOutSheet';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingView } from '@/components/ui/LoadingView';
import { RatingStars } from '@/components/ui/RatingStars';
import { MIN_REVIEWS_FOR_RATING } from '@/constants/business';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { industryDisplay } from '@/constants/industries';
import { PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/constants/links';
import { colors, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { useMyExpertProfile } from '@/hooks/useExperts';
import { formatCurrency } from '@/lib/format';
import { copyExpertShareLink } from '@/lib/share';

export default function YouScreen() {
  const router = useRouter();
  const { user, email, signOut } = useAuth();
  const { data: expertProfile, isLoading: expertLoading } = useMyExpertProfile();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  if (!user) return <LoadingView label="Loading…" />;

  const expertField = expertProfile
    ? industryDisplay(expertProfile.industryId, expertProfile.industryCustom)
    : null;

  return (
    <Screen>
      <SectionHeader level="page" title="You" />

      {/* ---------- Account card ---------- */}
      <Card>
        <View style={styles.accountRow}>
          <Avatar uri={user.avatarUrl} name={user.displayName} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user.displayName}</Text>
            <Text style={styles.email}>{email ?? `Account #${user.id.slice(0, 6)}`}</Text>
          </View>
        </View>
        {/* Sign out sits beside the name and email it belongs to, in view
            without scrolling. It is repeated at the foot of the page, where
            people also look for it. */}
        <View style={styles.accountActions}>
          <Button
            title="Edit account"
            variant="secondary"
            onPress={() => router.push('/profile-edit')}
            style={{ flex: 1 }}
          />
          <Button
            title="Sign out"
            variant="secondary"
            onPress={() => setConfirmingSignOut(true)}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      {/* ---------- Expert card OR Become an expert ---------- */}
      {expertLoading ? null : expertProfile ? (
        <View style={styles.section}>
          <SectionHeader
            title="Your expert profile"
            caption={
              expertProfile.status === 'approved'
                ? 'Customers see this on Discover.'
                : expertProfile.status === 'pending'
                  ? 'Application under review. Not on Discover yet.'
                  : 'Application closed. Not visible on Discover.'
            }
          />
          <Card>
            <View style={styles.expertHeader}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.expertHeadline}>{expertProfile.headline}</Text>
                <Text style={styles.expertMeta}>
                  {expertProfile.sessionPrice !== null
                    ? `${formatCurrency(expertProfile.sessionPrice)} per session`
                    : 'Price coming soon'}{' '}
                  · {expertProfile.yearsExperience} years of experience
                </Text>
                <View style={styles.expertBadgeRow}>
                  {expertField && (
                    <Badge label={expertField.label} icon={expertField.icon} tone="neutral" />
                  )}
                  {expertProfile.verified && <Badge label="Vetted" icon="check-circle" tone="success" />}
                  <Badge
                    label={
                      expertProfile.stripeConnectPayoutsEnabled ? 'Payouts on' : 'Payouts pending'
                    }
                    tone={expertProfile.stripeConnectPayoutsEnabled ? 'success' : 'warning'}
                  />
                </View>
                {expertProfile.ratingCount >= MIN_REVIEWS_FOR_RATING ? (
                  <RatingStars
                    value={expertProfile.ratingAverage}
                    count={expertProfile.ratingCount}
                  />
                ) : (
                  <Text style={styles.emptyRating}>No reviews yet</Text>
                )}
              </View>
            </View>
            <View style={styles.expertActions}>
              <Button
                title="Edit expert profile"
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/expert/[id]', params: { id: expertProfile.id } })
                }
                style={{ flex: 1 }}
              />
              <Button
                title="Preview"
                variant="ghost"
                onPress={() => router.push(`/expert/${expertProfile.id}`)}
                style={{ flex: 1 }}
              />
            </View>
            {/* Share only works once approved, anon RLS hides other rows. */}
            {expertProfile.status === 'approved' && (
              <Button
                title="Share your profile"
                onPress={() => void copyExpertShareLink(expertProfile.id)}
                style={{ marginTop: spacing.sm }}
              />
            )}
          </Card>
        </View>
      ) : (
        <View style={styles.section}>
          <Card>
            <Text style={styles.becomeTitle}>People pay for what you know</Text>
            <Text style={styles.becomeBody}>
              Years of experience in anything (law, code, pipes, paint) is worth real money to
              someone who is stuck. AI can repeat what other people wrote, but you were there.
              Apply as an expert and get paid for it.
            </Text>
            <Button
              title="Become an expert"
              onPress={() => router.push('/expert-onboarding')}
              style={{ marginTop: spacing.md }}
            />
          </Card>
        </View>
      )}

      {/* ---------- Support & legal ---------- */}
      <View style={styles.section}>
        <SectionHeader title="Support" />
        <Card>
          <View style={styles.supportRow}>
            <Text style={styles.supportLabel}>Help &amp; contact</Text>
            <Text style={styles.supportEmail} selectable>
              {SUPPORT_EMAIL}
            </Text>
          </View>
          <View style={styles.supportDivider} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/blocked')}
            style={({ pressed }) => [styles.supportRow, pressed && styles.supportRowPressed]}
          >
            <Text style={styles.supportLabel}>Blocked people</Text>
            <Text style={styles.supportHint}>›</Text>
          </Pressable>
          <View style={styles.supportDivider} />
          <Pressable
            onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}
            style={({ pressed }) => [styles.supportRow, pressed && styles.supportRowPressed]}
          >
            <Text style={styles.supportLabel}>Terms</Text>
            <Text style={styles.supportHint}>↗</Text>
          </Pressable>
          <View style={styles.supportDivider} />
          <Pressable
            onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}
            style={({ pressed }) => [styles.supportRow, pressed && styles.supportRowPressed]}
          >
            <Text style={styles.supportLabel}>Privacy</Text>
            <Text style={styles.supportHint}>↗</Text>
          </Pressable>
        </Card>
      </View>

      {/* ---------- Sign out / delete ---------- */}
      <View style={styles.section}>
        <Button
          title="Sign out"
          onPress={() => setConfirmingSignOut(true)}
          variant="secondary"
          fullWidth
        />
        <Pressable
          onPress={() => router.push('/delete-account')}
          style={({ pressed }) => [styles.deleteEntry, pressed && styles.deleteEntryPressed]}
        >
          <Text style={styles.deleteText}>Delete account</Text>
        </Pressable>
      </View>

      <SignOutSheet
        visible={confirmingSignOut}
        email={email}
        onClose={() => setConfirmingSignOut(false)}
        onSignOut={signOut}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  name: { ...typography.heading, color: colors.textPrimary },
  email: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  accountActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  section: { marginTop: spacing.xl },
  expertHeader: { gap: spacing.sm },
  expertHeadline: { ...typography.bodyStrong, color: colors.textPrimary },
  expertMeta: { ...typography.caption, color: colors.textSecondary },
  expertBadgeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginTop: spacing.xs,
  },
  emptyRating: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  expertActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  becomeTitle: { ...typography.heading, color: colors.textPrimary },
  becomeBody: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  supportRowPressed: { opacity: 0.6 },
  supportLabel: { ...typography.body, color: colors.textPrimary },
  supportEmail: { ...typography.caption, color: colors.textSecondary },
  supportHint: { ...typography.caption, color: colors.textMuted },
  supportDivider: { height: 1, backgroundColor: colors.border },
  deleteEntry: { alignItems: 'center', paddingVertical: spacing.md, marginTop: spacing.sm },
  deleteEntryPressed: { opacity: 0.6 },
  deleteText: { ...typography.caption, color: colors.danger },
});
