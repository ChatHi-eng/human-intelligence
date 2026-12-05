import { useRouter } from 'expo-router';
import { useRef } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { colors, fonts, hardShadow, hardShadowPressed, spacing, typography } from '@/constants/theme';
import { useExperts } from '@/hooks/useExperts';
import { canBrowseExperts } from '@/lib/discover';

// The front door for anyone who is not signed in, after the slop.ooo concept
// (November 2026): a headline that says exactly what Palam is, one green
// button, and a dark board of the kind of questions people bring.
//
// Customers and experts launch together, so the page speaks to both: what a
// customer gets first, then the invitation to people who could be experts.
// One account serves both.
//
// On a wide window the headline and the board sit side by side; on a phone
// they stack.
//
// Once enough experts can be booked, a link to the list of them appears
// under the sign-in line. Until then there is no way to browse without an
// account (owner's call, 2026-12-04).

// The kind of thing people bring to a session, one from each corner of the
// fields named further down.
const QUESTIONS = [
  'How do I start my own clothing brand?',
  "Is this contractor's quote fair?",
  'How do I get my first design job?',
];

const FIELDS = [
  'business',
  'entertainment',
  'healthcare',
  'law',
  'design',
  'fashion',
  'contracting',
  'home repair',
];

const WIDE = 850;

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const scroller = useRef<ScrollView>(null);
  const sections = useRef<{ advice: number; experts: number }>({ advice: 0, experts: 0 });
  const { data: listed } = useExperts({});
  const canBrowse = canBrowseExperts(listed);

  const signUp = () => router.push({ pathname: '/(auth)/login', params: { mode: 'signup' } });
  const signIn = () => router.push({ pathname: '/(auth)/login', params: { mode: 'signin' } });
  const jumpTo = (key: 'advice' | 'experts') =>
    scroller.current?.scrollTo({ y: sections.current[key], animated: true });

  const gutter = wide ? 64 : 20;

  return (
    <Screen padded={false}>
      <ScrollView ref={scroller} showsVerticalScrollIndicator={false} contentContainerStyle={styles.page}>
        <View style={[styles.header, { marginHorizontal: gutter, height: wide ? 104 : 84 }]}>
          <View style={styles.brand}>
            <Image
              source={require('../../assets/images/icon.png')}
              style={wide ? styles.logoWide : styles.logo}
              accessibilityIgnoresInvertColors
            />
            <Text style={[styles.wordmark, wide && styles.wordmarkWide]}>palam</Text>
          </View>
          <View style={styles.nav}>
            <Pressable accessibilityRole="link" onPress={() => jumpTo('advice')}>
              <Text style={styles.navLink}>Advice</Text>
            </Pressable>
            <Pressable accessibilityRole="link" onPress={() => jumpTo('experts')}>
              <Text style={styles.navLink}>For experts</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.hero, { paddingHorizontal: gutter }, wide && styles.heroWide]}>
          <View style={[styles.offer, wide && styles.column]}>
            <Text accessibilityRole="header" style={[styles.headline, wide && styles.headlineWide]}>
              {wide ? 'Palam:\n30-minute\nexpert\nvideo calls' : 'Palam: 30-minute expert video calls'}
            </Text>
            <Text style={styles.subline}>
              From starting a clothing brand to checking a contractor&apos;s quote, talk to someone
              who has lived it.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={signUp}
              style={({ pressed }) => [
                styles.primary,
                !wide && styles.primaryFull,
                pressed && styles.primaryPressed,
              ]}
            >
              <Text style={styles.primaryText}>Create account to book</Text>
              <Icon name="arrow-right" size={22} color={colors.onAccent} />
            </Pressable>
            <Text style={styles.accountNote}>
              Use the same account to book calls and apply as an expert.
            </Text>
            <View style={styles.signinRow}>
              <Text style={styles.signin}>Already have an account?</Text>
              <Pressable accessibilityRole="link" onPress={signIn}>
                <Text style={styles.signinLink}>Sign in</Text>
              </Pressable>
            </View>
            {canBrowse ? (
              <Pressable accessibilityRole="link" onPress={() => router.push('/experts')}>
                <Text style={styles.browseLink}>See who you could talk to first</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={wide && styles.column}>
            <Text style={styles.boardTitle}>Questions you could bring to a call</Text>
            <View style={styles.board} accessibilityLabel="Examples of questions people bring">
              {QUESTIONS.map((q, i) => (
                <View
                  key={q}
                  style={[
                    styles.question,
                    i === 0 && styles.questionFirst,
                    i === 1 && (wide ? styles.questionFeaturedWide : styles.questionFeatured),
                  ]}
                >
                  <Text
                    style={[
                      styles.questionText,
                      wide && styles.questionTextWide,
                      i === 1 && { color: colors.onAccent },
                    ]}
                  >
                    {q}
                  </Text>
                </View>
              ))}
              <View style={styles.connection}>
                <Text style={styles.connectionText}>30-minute video calls</Text>
                {/* Two screens and the line between them. */}
                <View style={styles.wire} accessibilityElementsHidden>
                  <View style={styles.wireBox} />
                  <View style={styles.wireLine}>
                    <View style={styles.wireDot} />
                  </View>
                  <View style={styles.wireBox} />
                </View>
              </View>
            </View>
          </View>
        </View>

        <View
          style={[styles.below, { marginHorizontal: gutter }, wide && styles.belowWide]}
          onLayout={(e) => {
            sections.current.advice = e.nativeEvent.layout.y;
            sections.current.experts = e.nativeEvent.layout.y;
          }}
        >
          <View style={wide && styles.column}>
            <Text style={styles.belowTitle}>What do you need advice on?</Text>
            <Text style={styles.fields}>
              {FIELDS.map((f, i) => (
                <Text key={f}>
                  {f}
                  {i < FIELDS.length - 1 ? <Text style={styles.slash}>{'  /  '}</Text> : null}
                </Text>
              ))}
            </Text>
          </View>
          <View
            style={[wide ? styles.expertWide : styles.expert, wide && styles.column]}
            onLayout={(e) => {
              if (!wide) sections.current.experts = sections.current.advice + e.nativeEvent.layout.y;
            }}
          >
            <Text style={styles.belowTitle}>Get paid to share your experience.</Text>
            <Text style={styles.expertBody}>
              If you&apos;re the one people come to for advice, apply as an expert and get paid for
              it.
            </Text>
            <Pressable accessibilityRole="link" onPress={signUp}>
              <Text style={styles.expertLink}>To apply as an expert, create an account.</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.explanation, { marginHorizontal: gutter }]}>
          <Text style={styles.explanationText}>
            Instead of another search, discuss your question with an expert on a 30-minute video
            call.
          </Text>
          <Text style={styles.explanationText}>
            Palam is a direct line to people who have lived it.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1440, alignSelf: 'center', paddingBottom: spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 30, height: 30 },
  logoWide: { width: 38, height: 38 },
  wordmark: {
    fontFamily: fonts.displayBold,
    fontSize: 29,
    lineHeight: 32,
    letterSpacing: -1.8,
    color: colors.textPrimary,
  },
  wordmarkWide: { fontSize: 35, lineHeight: 38, letterSpacing: -2 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  navLink: { fontFamily: fonts.regular, fontSize: 14, color: colors.textPrimary, paddingVertical: 10 },

  hero: { paddingTop: 26, paddingBottom: 32, gap: 34 },
  heroWide: { flexDirection: 'row', gap: 64, paddingTop: 38, paddingBottom: 40 },
  column: { flex: 1 },
  offer: { alignItems: 'flex-start' },
  headline: {
    fontFamily: fonts.display,
    fontSize: 62,
    lineHeight: 61,
    letterSpacing: -4,
    color: colors.textPrimary,
    marginBottom: 22,
  },
  headlineWide: { fontSize: 96, lineHeight: 92, letterSpacing: -6.4, marginBottom: 24 },
  subline: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 26,
    color: colors.textSecondary,
    maxWidth: 465,
    marginBottom: 23,
  },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 42,
    minHeight: 58,
    paddingVertical: 16,
    paddingHorizontal: 23,
    backgroundColor: colors.accent,
    borderWidth: 1,
    borderColor: colors.textPrimary,
    ...hardShadow,
  },
  primaryFull: { alignSelf: 'stretch', gap: 12, paddingHorizontal: 18 },
  primaryPressed: { transform: [{ translateX: 2 }, { translateY: 2 }], ...hardShadowPressed },
  primaryText: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.onAccent },
  accountNote: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.textMuted,
    maxWidth: 370,
    marginTop: 15,
    marginBottom: 9,
  },
  signinRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  signin: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },
  browseLink: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textPrimary,
    textDecorationLine: 'underline',
    paddingVertical: 10,
  },
  signinLink: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.textPrimary, paddingVertical: 6 },

  boardTitle: {
    fontFamily: fonts.medium,
    fontSize: 16,
    lineHeight: 24,
    color: colors.textPrimary,
    marginBottom: 19,
  },
  board: { backgroundColor: colors.textPrimary },
  question: { minHeight: 130, justifyContent: 'center', paddingVertical: 25, paddingHorizontal: 25 },
  questionFirst: { borderBottomWidth: 1, borderBottomColor: colors.inkLine },
  // The middle question steps out of line, in green.
  questionFeatured: {
    backgroundColor: colors.accent,
    marginLeft: -7,
    marginRight: 7,
    paddingLeft: 32,
  },
  questionFeaturedWide: {
    backgroundColor: colors.accent,
    marginLeft: -14,
    marginRight: 14,
    paddingLeft: 46,
  },
  questionText: {
    fontFamily: fonts.display,
    fontSize: 29,
    lineHeight: 34,
    letterSpacing: -1,
    color: '#FFFFFF',
    maxWidth: 470,
  },
  questionTextWide: { fontSize: 35, lineHeight: 41, letterSpacing: -1.3 },
  connection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 18,
    marginHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 22,
    borderTopWidth: 1,
    borderTopColor: colors.inkLine,
  },
  connectionText: { fontFamily: fonts.regular, fontSize: 14, color: colors.onInkMuted },
  wire: { flexDirection: 'row', alignItems: 'center', width: 110 },
  wireBox: { width: 22, height: 19, borderWidth: 1, borderColor: colors.accent, borderRadius: 2 },
  wireLine: { flex: 1, height: 1, backgroundColor: colors.accent, justifyContent: 'center' },
  wireDot: {
    position: 'absolute',
    left: '42%',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },

  below: {
    borderTopWidth: 1,
    borderTopColor: colors.textPrimary,
    paddingTop: 24,
    paddingBottom: 27,
    gap: 26,
  },
  belowWide: { flexDirection: 'row', gap: 64 },
  belowTitle: { fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 24, color: colors.textPrimary, marginBottom: 12 },
  fields: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 30, color: colors.textPrimary, maxWidth: 550 },
  slash: { color: '#8A9790' },
  expert: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 24 },
  expertWide: { borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 30 },
  expertBody: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.textMuted,
    maxWidth: 480,
    marginBottom: 6,
  },
  expertLink: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textPrimary,
    textDecorationLine: 'underline',
    paddingVertical: 4,
  },
  explanation: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 30,
    paddingBottom: 30,
    gap: 10,
  },
  explanationText: {
    ...typography.body,
    fontSize: 16,
    lineHeight: 27,
    color: colors.textMuted,
    maxWidth: 740,
  },
});
