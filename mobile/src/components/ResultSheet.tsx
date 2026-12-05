import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ActionButton, AppIcon, AppText, colors, toneColor, withAlpha, type IconName, type Tone } from '@/ui'
import { useReducedMotion } from '@/ui/useReducedMotion'
import { PHONE_PORTAL_ID } from '@/ui/WebPhoneFrame'
import { domainOf, fetchLinkPreview, type LinkPreview } from '@/lib/linkPreview'
import type { ScanResult, Verdict } from '@/types/api'

const VERDICT: Record<Verdict, { tone: Tone; icon: IconName; title: string; subtitle: string; risk: string; advice: string }> = {
  SAFE: {
    tone: 'success',
    icon: 'safe',
    title: 'Safe to open',
    subtitle: 'We found no signs of danger in this QR code.',
    risk: 'Low risk',
    advice: 'You can open it. Still, only type passwords or card details on sites you trust.',
  },
  SUSPICIOUS: {
    tone: 'warning',
    icon: 'warning',
    title: 'Be careful',
    subtitle: 'Some signs look unusual. Check it before you continue.',
    risk: 'Medium risk',
    advice: 'Only continue if you know who made this QR code. Do not enter personal information.',
  },
  DANGEROUS: {
    tone: 'danger',
    icon: 'danger',
    title: 'Do not open',
    subtitle: 'This looks like a scam built to steal your data.',
    risk: 'High risk',
    advice: 'Do not open or share it. If you already typed a password there, change it now.',
  },
}

type Props = {
  result: ScanResult | null
  payload: string
  visible: boolean
  isDark: boolean
  onClose: () => void
  onOpen: () => void
  onCopy: () => void
}

type Palette = { text: string; muted: string; surface: string; hairline: string }

// Only SAFE links are fetched on the device: loading a suspicious page just to preview it would defeat the scanner
function useLinkPreview(url: string | null) {
  const [state, setState] = useState<{ url: string | null; preview: LinkPreview | null; loading: boolean }>({
    url: null,
    preview: null,
    loading: false,
  })

  useEffect(() => {
    if (!url) return
    let active = true
    setState({ url, preview: null, loading: true })
    fetchLinkPreview(url)
      .then((preview) => active && setState({ url, preview, loading: false }))
      .catch(() => active && setState({ url, preview: null, loading: false }))
    return () => {
      active = false
    }
  }, [url])

  return state.url === url ? state : { url, preview: null, loading: Boolean(url) }
}

// Rendered by thum.io's servers, so the phone never loads the scanned page.
// shortcut: free thum.io tier sends the scanned URL to a third party, swap for our own backend renderer before launch
function screenshotUrl(url: string) {
  return `https://image.thum.io/get/width/800/crop/750/noanimate/${url}`
}

export function ResultSheet({ result, payload, visible, isDark, onClose, onOpen, onCopy }: Props) {
  const { bottom } = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const target = result?.resolvedUrl || payload
  const isLink = /^https?:\/\//i.test(target)
  const { preview, loading } = useLinkPreview(visible && isLink && result?.verdict === 'SAFE' ? target : null)

  if (!result) return null

  const v = VERDICT[result.verdict]
  const tint = toneColor[v.tone]
  const palette: Palette = {
    text: isDark ? '#F2F5FF' : '#0F172A',
    muted: isDark ? 'rgba(235,240,255,0.62)' : 'rgba(71,85,105,0.95)',
    surface: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)',
    hairline: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)',
  }
  const enter = (step: number) => (reduced ? undefined : FadeInDown.delay(180 + step * 90).duration(420))

  return (
    <SheetLayer visible={visible} onClose={onClose}>
      <Animated.View entering={reduced ? undefined : FadeIn.duration(220)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close result" />
        <Animated.View
          entering={reduced ? undefined : SlideInDown.springify().damping(20).stiffness(160)}
          style={[
            styles.sheet,
            { paddingBottom: bottom + 16, backgroundColor: isDark ? '#0B1226' : '#FFFFFF', borderColor: palette.hairline },
          ]}
        >
          <LinearGradient
            colors={[withAlpha(tint, isDark ? 0.3 : 0.18), withAlpha(tint, 0)]}
            style={styles.glow}
            pointerEvents="none"
          />
          <View style={[styles.handle, { backgroundColor: isDark ? 'rgba(255,255,255,0.22)' : '#CBD5E1' }]} />
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close" style={[styles.close, { backgroundColor: palette.surface }]}>
            <AppIcon name="close" size={20} color={palette.muted} />
          </Pressable>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <Hero verdict={result.verdict} score={result.score} palette={palette} reduced={reduced} />

            <Animated.View entering={enter(1)} style={[styles.advice, { backgroundColor: withAlpha(tint, 0.1), borderColor: withAlpha(tint, 0.3) }]}>
              <AppIcon name="info" size={20} color={tint} />
              <View style={styles.flex}>
                <AppText variant="caption" color={tint} style={styles.adviceLabel}>
                  WHAT SHOULD I DO?
                </AppText>
                <AppText variant="body" color={palette.text} style={styles.adviceText}>
                  {v.advice}
                </AppText>
              </View>
            </Animated.View>

            <Animated.View entering={enter(2)} style={styles.section}>
              <SectionLabel text={isLink ? 'Website preview' : 'QR code content'} palette={palette} />
              {isLink ? (
                <SitePreview
                  key={target}
                  url={target}
                  verdict={result.verdict}
                  meta={preview}
                  metaLoading={loading}
                  palette={palette}
                  reduced={reduced}
                  onCopy={onCopy}
                />
              ) : (
                <PayloadCard payload={payload} palette={palette} onCopy={onCopy} />
              )}
            </Animated.View>

            <Animated.View entering={enter(3)} style={styles.section}>
              <SectionLabel text="Why we think so" palette={palette} />
              {!!result.summary && (
                <AppText variant="body" color={palette.muted} style={styles.summary}>
                  {result.summary}
                </AppText>
              )}
              <Checks result={result} palette={palette} enter={enter} />
            </Animated.View>
          </ScrollView>

          <Animated.View entering={enter(5)} style={styles.actions}>
            <View style={styles.actionSecondary}>
              <ActionButton icon="copy" title="Copy" secondary onPress={onCopy} />
            </View>
            <View style={styles.actionPrimary}>
              {result.verdict === 'DANGEROUS' ? (
                <ActionButton icon="shield" title="Block link" onPress={onOpen} />
              ) : (
                <ActionButton icon="open" title={isLink ? 'Open link' : 'View'} onPress={onOpen} />
              )}
            </View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </SheetLayer>
  )
}

// On web the app lives inside WebPhoneFrame; a Modal portals to <body> and would escape the frame, so portal into the frame
function SheetLayer({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  if (Platform.OS !== 'web') {
    return (
      <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
        {children}
      </Modal>
    )
  }
  if (!visible) return null
  const { createPortal } = require('react-dom') as typeof import('react-dom')
  const host = document.getElementById(PHONE_PORTAL_ID)
  return createPortal(<View style={host ? styles.webLayer : styles.webLayerFixed}>{children}</View>, host ?? document.body)
}

function SectionLabel({ text, palette }: { text: string; palette: Palette }) {
  return (
    <AppText variant="caption" color={palette.muted} style={styles.sectionLabel}>
      {text.toUpperCase()}
    </AppText>
  )
}

function Hero({ verdict, score, palette, reduced }: { verdict: Verdict; score: number; palette: Palette; reduced: boolean }) {
  const v = VERDICT[verdict]
  const tint = toneColor[v.tone]
  const clamped = Math.max(0, Math.min(100, score))
  const pulse = useSharedValue(0)
  const fill = useSharedValue(reduced ? clamped : 0)

  useEffect(() => {
    if (reduced) {
      fill.value = clamped
      return
    }
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false)
    fill.value = withDelay(350, withTiming(clamped, { duration: 900, easing: Easing.out(Easing.cubic) }))
  }, [clamped, fill, pulse, reduced])

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.55 }],
  }))
  const fillStyle = useAnimatedStyle(() => ({ width: `${Math.max(fill.value, 3)}%` }))

  return (
    <View style={styles.hero}>
      <View style={styles.iconWrap}>
        {!reduced && <Animated.View style={[styles.ring, { borderColor: tint }, ringStyle]} />}
        <View style={[styles.verdictIcon, { backgroundColor: withAlpha(tint, 0.18), borderColor: withAlpha(tint, 0.5) }]}>
          <AppIcon name={v.icon} size={40} color={tint} />
        </View>
      </View>
      <AppText variant="title" color={palette.text} style={styles.heroTitle}>
        {v.title}
      </AppText>
      <AppText variant="body" color={palette.muted} style={styles.heroSubtitle}>
        {v.subtitle}
      </AppText>

      <View style={styles.meter}>
        <View style={styles.meterHead}>
          <AppText variant="caption" color={tint} style={styles.riskLabel}>
            {v.risk}
          </AppText>
          <AppText variant="caption" color={palette.muted}>
            Risk score {clamped}/100
          </AppText>
        </View>
        <View style={[styles.scoreTrack, { backgroundColor: palette.surface }]}>
          <Animated.View style={[styles.scoreFill, { backgroundColor: tint }, fillStyle]} />
        </View>
      </View>
    </View>
  )
}

function SitePreview({
  url,
  verdict,
  meta,
  metaLoading,
  palette,
  reduced,
  onCopy,
}: {
  url: string
  verdict: Verdict
  meta: LinkPreview | null
  metaLoading: boolean
  palette: Palette
  reduced: boolean
  onCopy: () => void
}) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [revealed, setRevealed] = useState(verdict === 'SAFE')
  const secure = /^https:\/\//i.test(url)
  const shimmer = useSharedValue(0.4)

  useEffect(() => {
    if (!reduced) shimmer.value = withRepeat(withTiming(1, { duration: 800 }), -1, true)
  }, [reduced, shimmer])
  const shimmerStyle = useAnimatedStyle(() => ({ opacity: shimmer.value }))

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.hairline }]}>
      {/* Browser chrome so the preview reads as "this is the website" */}
      <View style={[styles.browserBar, { borderBottomColor: palette.hairline }]}>
        <View style={styles.dots}>
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
            <View key={c} style={[styles.dot, { backgroundColor: c }]} />
          ))}
        </View>
        <View style={[styles.address, { backgroundColor: palette.surface }]}>
          <AppIcon name={secure ? 'lock' : 'alert'} size={12} color={secure ? toneColor.success : toneColor.danger} />
          <AppText variant="caption" color={palette.text} numberOfLines={1} style={styles.addressText}>
            {domainOf(url)}
          </AppText>
        </View>
      </View>

      <View style={styles.shot}>
        {status !== 'failed' && (
          <Image
            source={{ uri: screenshotUrl(url) }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            blurRadius={revealed ? 0 : 18}
            onLoad={() => setStatus('ready')}
            onError={() => setStatus('failed')}
            accessibilityLabel={`Screenshot of ${domainOf(url)}`}
          />
        )}
        {status === 'loading' && (
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: palette.surface }, shimmerStyle]}>
            <ActivityIndicator color={colors.accent} />
            <AppText variant="caption" color={palette.muted}>
              Taking a safe snapshot…
            </AppText>
          </Animated.View>
        )}
        {status === 'failed' && (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <AppIcon name="globe" size={30} color={palette.muted} />
            <AppText variant="caption" color={palette.muted}>
              Preview not available for this site
            </AppText>
          </View>
        )}
        {status === 'ready' && !revealed && (
          <Pressable
            onPress={() => setRevealed(true)}
            style={[StyleSheet.absoluteFill, styles.center, styles.veil]}
            accessibilityLabel="Show blurred preview"
          >
            <AppIcon name="shield" size={26} color="#FFFFFF" />
            <AppText variant="body" color="#FFFFFF" style={styles.veilTitle}>
              Hidden for your safety
            </AppText>
            <AppText variant="caption" color="rgba(255,255,255,0.8)">
              Tap to see what the page looks like
            </AppText>
          </Pressable>
        )}
      </View>

      <View style={styles.cardBody}>
        {metaLoading && (
          <AppText variant="caption" color={palette.muted}>
            Loading page details…
          </AppText>
        )}
        {meta?.title && (
          <AppText variant="body" color={palette.text} style={styles.previewTitle} numberOfLines={2}>
            {meta.title}
          </AppText>
        )}
        {meta?.description && (
          <AppText variant="caption" color={palette.muted} numberOfLines={3}>
            {meta.description}
          </AppText>
        )}
        <Pressable onPress={onCopy} style={styles.raw} accessibilityLabel="Copy link">
          <AppText selectable variant="caption" color={palette.muted} style={styles.rawText} numberOfLines={2}>
            {url}
          </AppText>
          <AppIcon name="copy" size={16} color={colors.accent} />
        </Pressable>
      </View>
    </View>
  )
}

function PayloadCard({ payload, palette, onCopy }: { payload: string; palette: Palette; onCopy: () => void }) {
  const wifi = /^WIFI:/i.test(payload)
  return (
    <Pressable
      onPress={onCopy}
      style={[styles.card, styles.payloadCard, { backgroundColor: palette.surface, borderColor: palette.hairline }]}
      accessibilityLabel="Copy QR content"
    >
      <View style={[styles.payloadIcon, { backgroundColor: withAlpha(colors.accent, 0.14) }]}>
        <AppIcon name={wifi ? 'wifi' : 'document'} size={22} color={colors.accent} />
      </View>
      <View style={styles.flex}>
        <AppText variant="body" color={palette.text} style={styles.previewTitle}>
          {wifi ? 'Wi-Fi network' : 'Text'}
        </AppText>
        <AppText selectable variant="caption" color={palette.muted} style={styles.rawText} numberOfLines={4}>
          {payload}
        </AppText>
      </View>
      <AppIcon name="copy" size={16} color={colors.accent} />
    </Pressable>
  )
}

function Checks({ result, palette, enter }: { result: ScanResult; palette: Palette; enter: (step: number) => FadeInDown | undefined }) {
  // Values come from services/api.ts and mock.ts; 'N/A' and local payloads stay neutral
  const na = (value: string) => /^n\/a$/i.test(value)
  const encrypted = /valid|tls|https/i.test(result.ssl) && !/insecure/i.test(result.ssl)
  const rows: { label: string; value: string; hint: string; state: 'good' | 'bad' | 'neutral' }[] = [
    {
      label: 'Secure connection',
      value: na(result.ssl) ? 'N/A' : encrypted ? 'Encrypted' : 'Not encrypted',
      hint: na(result.ssl) ? 'Not a website.' : encrypted ? 'What you send stays private.' : 'Others on the network can read what you send.',
      state: na(result.ssl) ? 'neutral' : encrypted ? 'good' : 'bad',
    },
    {
      label: 'Website age',
      value: result.domainAge,
      hint: /recent|raw ip|day/i.test(result.domainAge) ? 'Brand new sites are often used by scammers.' : 'How long this website has existed.',
      state: /recent|raw ip|day/i.test(result.domainAge) ? 'bad' : /unavailable|unverified/i.test(result.domainAge) ? 'neutral' : 'good',
    },
    {
      label: 'Redirects',
      value: result.redirects,
      hint: /short|suspicious/i.test(result.redirects) ? 'The link hides where it really goes.' : 'Whether the link sends you somewhere else.',
      state: na(result.redirects) || /not checked/i.test(result.redirects) ? 'neutral' : /short|suspicious/i.test(result.redirects) ? 'bad' : 'good',
    },
    {
      label: 'Scam lists',
      value: result.reputation,
      hint: /flag|black|caution|open|untrusted/i.test(result.reputation) ? 'Reported as harmful by security lists.' : 'Checked against known scam lists.',
      state: /flag|black|caution|open|untrusted/i.test(result.reputation) ? 'bad' : /demo/i.test(result.reputation) ? 'neutral' : 'good',
    },
  ]
  const look = {
    good: { icon: 'checkmark' as IconName, color: toneColor.success },
    bad: { icon: 'alert' as IconName, color: toneColor.danger },
    neutral: { icon: 'info' as IconName, color: palette.muted },
  }

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.hairline }]}>
      {rows.map((row, i) => (
        <Animated.View
          key={row.label}
          entering={enter(3.5 + i * 0.5)}
          style={[styles.checkRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.hairline }]}
        >
          <View style={[styles.checkIcon, { backgroundColor: withAlpha(row.state === 'neutral' ? '#94A3B8' : look[row.state].color, 0.15) }]}>
            <AppIcon name={look[row.state].icon} size={18} color={look[row.state].color} />
          </View>
          <View style={styles.flex}>
            <View style={styles.checkHead}>
              <AppText variant="body" color={palette.text} style={styles.checkLabel}>
                {row.label}
              </AppText>
              <AppText
                variant="caption"
                color={row.state === 'bad' ? toneColor.danger : palette.text}
                style={styles.checkValue}
                numberOfLines={1}
              >
                {row.value}
              </AppText>
            </View>
            <AppText variant="caption" color={palette.muted}>
              {row.hint}
            </AppText>
          </View>
        </Animated.View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  webLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  webLayerFixed: { position: 'fixed' as ViewStyle['position'], top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '92%',
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 260 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 8 },
  close: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 2,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { gap: 22, paddingTop: 12, paddingBottom: 20 },
  hero: { alignItems: 'center', gap: 6 },
  iconWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  ring: { position: 'absolute', width: 84, height: 84, borderRadius: 42, borderWidth: 2 },
  verdictIcon: { width: 84, height: 84, borderRadius: 42, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: 28, fontWeight: '800', textAlign: 'center' },
  heroSubtitle: { fontSize: 16, lineHeight: 22, textAlign: 'center', paddingHorizontal: 12 },
  meter: { alignSelf: 'stretch', gap: 8, marginTop: 14 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  riskLabel: { fontWeight: '800', fontSize: 13 },
  scoreTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  scoreFill: { height: '100%', borderRadius: 5 },
  advice: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 20, borderWidth: 1 },
  adviceLabel: { fontWeight: '800', letterSpacing: 0.8, marginBottom: 4 },
  adviceText: { fontSize: 15, lineHeight: 21 },
  section: { gap: 10 },
  sectionLabel: { fontWeight: '800', letterSpacing: 0.8 },
  summary: { fontSize: 15, lineHeight: 21 },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  browserBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  address: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  addressText: { flex: 1, fontWeight: '600' },
  shot: { width: '100%', aspectRatio: 1.6, overflow: 'hidden' },
  veil: { backgroundColor: 'rgba(15,23,42,0.55)' },
  veilTitle: { fontWeight: '800' },
  cardBody: { padding: 14, gap: 6 },
  previewTitle: { fontWeight: '700', fontSize: 15, lineHeight: 20 },
  raw: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  rawText: { flex: 1, fontFamily: 'monospace', fontSize: 11, lineHeight: 16 },
  payloadCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  payloadIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  checkIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  checkHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  checkLabel: { flex: 1, fontSize: 15, fontWeight: '700' },
  checkValue: { fontWeight: '700', maxWidth: '55%', textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 8 },
  actionSecondary: { flex: 1 },
  actionPrimary: { flex: 2 },
})
