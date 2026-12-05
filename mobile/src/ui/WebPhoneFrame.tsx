import type { ReactNode } from 'react'
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { SafeAreaFrameContext, SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { AppIcon } from './AppIcon'

// iPhone 16 in points, with its real safe areas so layouts match the device
const W = 393
const H = 852
const BEZEL = 12
const INSETS = { top: 59, bottom: 34, left: 0, right: 0 }
const FRAME = { x: 0, y: 0, width: W, height: H }

// Overlays (ResultSheet on web) portal here so they cover the tab bar but stay inside the screen
export const PHONE_PORTAL_ID = 'phone-portal'

// Web only: on a desktop-sized window, run the app inside a phone so it can be tested like the real thing.
// Narrow windows (a real phone browser) get the app full screen.
export function WebPhoneFrame({ isDark, children }: { isDark: boolean; children: ReactNode }) {
  const { width, height } = useWindowDimensions()
  if (Platform.OS !== 'web' || width < W + 2 * BEZEL + 40) return <>{children}</>

  const scale = Math.min(1, (height - 40) / (H + 2 * BEZEL))
  const ink = isDark ? '#FFFFFF' : '#000000'

  return (
    <View style={styles.stage}>
      <View style={[styles.device, { transform: [{ scale }] }]}>
        <View style={[styles.button, { left: -3, top: 150, height: 34 }]} />
        <View style={[styles.button, { left: -3, top: 205, height: 62 }]} />
        <View style={[styles.button, { left: -3, top: 280, height: 62 }]} />
        <View style={[styles.button, { right: -3, top: 230, height: 96 }]} />
        <View style={styles.screen}>
          <SafeAreaFrameContext.Provider value={FRAME}>
            <SafeAreaInsetsContext.Provider value={INSETS}>{children}</SafeAreaInsetsContext.Provider>
          </SafeAreaFrameContext.Provider>
          <View nativeID={PHONE_PORTAL_ID} style={styles.portal} pointerEvents="box-none" />

          <View style={styles.statusBar} pointerEvents="none">
            <Text style={[styles.time, { color: ink }]}>9:41</Text>
            <View style={styles.island} />
            <View style={styles.statusIcons}>
              <AppIcon name="wifi" size={15} color={ink} />
              <View style={[styles.battery, { borderColor: ink }]}>
                <View style={[styles.batteryLevel, { backgroundColor: ink }]} />
              </View>
            </View>
          </View>
          <View style={[styles.homeIndicator, { backgroundColor: ink }]} pointerEvents="none" />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1C22', overflow: 'hidden' },
  device: {
    width: W + 2 * BEZEL,
    height: H + 2 * BEZEL,
    padding: BEZEL,
    borderRadius: 68,
    backgroundColor: '#050507',
    borderWidth: 2,
    borderColor: '#4A4A52',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 24 },
  },
  button: { position: 'absolute', width: 3, borderRadius: 2, backgroundColor: '#4A4A52' },
  screen: { flex: 1, borderRadius: 56, overflow: 'hidden', backgroundColor: '#000' },
  portal: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1500 },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 34,
    paddingTop: 6,
    zIndex: 2000,
  },
  time: { fontSize: 16, fontWeight: '600', width: 54 },
  island: { position: 'absolute', top: 11, left: W / 2 - 62, width: 124, height: 36, borderRadius: 18, backgroundColor: '#000' },
  statusIcons: { flexDirection: 'row', alignItems: 'center', gap: 6, width: 54, justifyContent: 'flex-end' },
  battery: { width: 25, height: 12, borderRadius: 4, borderWidth: 1, padding: 1.5, opacity: 0.9 },
  batteryLevel: { flex: 1, borderRadius: 2 },
  homeIndicator: { position: 'absolute', bottom: 8, left: W / 2 - 67, width: 134, height: 5, borderRadius: 3, zIndex: 2000 },
})
