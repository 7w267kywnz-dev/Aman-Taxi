import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { NativeTabs } from 'expo-router/native-tabs';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { txt } from '@/components/ui';
import { useApp } from '@/context/app-context';
import { useColors } from '@/hooks/useColors';

function GlassTabs() {
  const { lang } = useApp();
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="book">
        <NativeTabs.Trigger.Icon sf={{ default: 'car.side', selected: 'car.side.fill' }} />
        <NativeTabs.Trigger.Label>{txt(lang, 'حجز', 'Book')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="history">
        <NativeTabs.Trigger.Icon sf={{ default: 'clock', selected: 'clock.fill' }} />
        <NativeTabs.Trigger.Label>{txt(lang, 'رحلاتي', 'Trips')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="places">
        <NativeTabs.Trigger.Icon sf={{ default: 'bookmark', selected: 'bookmark.fill' }} />
        <NativeTabs.Trigger.Label>{txt(lang, 'أماكني', 'Places')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="support">
        <NativeTabs.Trigger.Icon sf={{ default: 'questionmark.circle', selected: 'questionmark.circle.fill' }} />
        <NativeTabs.Trigger.Label>{txt(lang, 'الدعم', 'Support')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabs() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { lang } = useApp();
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';
  const labels = {
    book: txt(lang, 'حجز', 'Book'),
    history: txt(lang, 'رحلاتي', 'Trips'),
    places: txt(lang, 'أماكني', 'Places'),
    support: txt(lang, 'الدعم', 'Support'),
  };
  const icons = {
    book: 'car-outline',
    history: 'time-outline',
    places: 'bookmark-outline',
    support: 'help-circle-outline',
  } as const;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: isIOS ? 'transparent' : colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          paddingTop: 5,
          paddingBottom: isWeb ? 0 : insets.bottom,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () => isIOS ? (
          <BlurView intensity={85} tint="light" style={StyleSheet.absoluteFill} />
        ) : isWeb ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.card }]} />
        ) : null,
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: lang === 'ar' ? 'NotoSansArabic_500Medium' : 'Inter_500Medium',
        },
      }}
    >
      {(['book', 'history', 'places', 'support'] as const).map((name) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: labels[name],
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={icons[name]}
                size={size}
                color={focused ? colors.primary : colors.mutedForeground}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

export default function RiderTabsLayout() {
  return isLiquidGlassAvailable() ? <GlassTabs /> : <ClassicTabs />;
}
