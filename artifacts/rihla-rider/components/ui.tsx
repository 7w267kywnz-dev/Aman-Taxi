import { Ionicons } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useApp } from '@/context/app-context';
import type { Locale } from '@/constants/ride';

type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold';
type IconName = keyof typeof Ionicons.glyphMap;

const fontFamilies: Record<Locale, Record<FontWeight, string>> = {
  ar: {
    regular: 'NotoSansArabic_400Regular',
    medium: 'NotoSansArabic_500Medium',
    semibold: 'NotoSansArabic_600SemiBold',
    bold: 'NotoSansArabic_700Bold',
  },
  en: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
};

export function txt(locale: Locale, arabic: string, english: string) {
  return locale === 'ar' ? arabic : english;
}

export function AppText({
  weight = 'regular',
  color,
  style,
  ...props
}: TextProps & { weight?: FontWeight; color?: string }) {
  const { lang } = useApp();
  const colors = useColors();
  return (
    <Text
      {...props}
      style={[
        {
          color: color ?? colors.foreground,
          fontFamily: fontFamilies[lang][weight],
          writingDirection: lang === 'ar' ? 'rtl' : 'ltr',
          textAlign: lang === 'ar' ? 'right' : 'left',
        },
        style,
      ]}
    />
  );
}

export function Panel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderWidth: StyleSheet.hairlineWidth,
          borderRadius: colors.radius * 2,
          padding: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled = false,
  loading = false,
  testID,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'soft' | 'danger' | 'gold';
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  compact?: boolean;
}) {
  const colors = useColors();
  const palette = {
    primary: { background: colors.primary, foreground: colors.primaryForeground },
    soft: { background: colors.muted, foreground: colors.foreground },
    danger: { background: colors.destructive, foreground: colors.destructiveForeground },
    gold: { background: colors.secondary, foreground: colors.secondaryForeground },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: compact ? 42 : 50,
        paddingHorizontal: compact ? 12 : 16,
        borderRadius: colors.radius + 6,
        backgroundColor: palette.background,
        opacity: disabled || loading ? 0.55 : pressed ? 0.82 : 1,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
      })}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.foreground} />
      ) : icon ? (
        <Ionicons name={icon} size={18} color={palette.foreground} />
      ) : null}
      <AppText weight="semibold" color={palette.foreground} style={{ fontSize: 14 }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => ({ padding: 8, opacity: pressed ? 0.55 : 1 })}
    >
      <Ionicons name={icon} size={21} color={colors.primary} />
    </Pressable>
  );
}

export function ScreenFrame({
  title,
  subtitle,
  children,
  settings = false,
  tabbed = true,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  settings?: boolean;
  tabbed?: boolean;
}) {
  const colors = useColors();
  const { lang } = useApp();
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'web' ? 67 : insets.top;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          paddingTop: top + 4,
          paddingHorizontal: 20,
          paddingBottom: 8,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
          backgroundColor: colors.background,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', direction: lang === 'ar' ? 'rtl' : 'ltr' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="navigate" size={18} color={colors.primary} />
            </View>
            <AppText weight="bold" style={{ fontSize: 18, letterSpacing: -0.4 }}>Aman Taxi</AppText>
          </View>
          <IconButton
            icon={settings ? 'arrow-back' : 'settings-outline'}
            label={settings ? txt(lang, 'رجوع', 'Back') : txt(lang, 'الإعدادات', 'Settings')}
            testID={settings ? 'button-back-settings' : 'button-open-settings'}
            onPress={() => settings ? router.back() : router.push('/settings')}
          />
        </View>
      </View>
      <KeyboardAwareScrollViewCompat
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 18,
          paddingBottom: Platform.OS === 'web'
            ? tabbed ? 112 : 34
            : tabbed ? Math.max(96, insets.bottom + 78) : insets.bottom + 28,
          gap: 14,
        }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={72}
      >
        <View style={{ gap: 5, marginBottom: 2 }}>
          <AppText weight="bold" style={{ fontSize: 25, letterSpacing: -0.6 }}>{title}</AppText>
          {subtitle ? <AppText color={colors.mutedForeground} style={{ fontSize: 13, lineHeight: 20 }}>{subtitle}</AppText> : null}
        </View>
        {children}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

export function AppInput({
  label,
  ...props
}: TextInputProps & { label: string }) {
  const colors = useColors();
  const { lang } = useApp();
  return (
    <View style={{ gap: 7 }}>
      <AppText weight="semibold" style={{ fontSize: 12 }}>{label}</AppText>
      <TextInput
        {...props}
        placeholderTextColor={colors.mutedForeground}
        textAlign={lang === 'ar' ? 'right' : 'left'}
        style={[
          {
            minHeight: props.multiline ? 104 : 48,
            borderColor: colors.input,
            borderWidth: 1,
            borderRadius: colors.radius,
            backgroundColor: colors.card,
            color: colors.foreground,
            paddingHorizontal: 13,
            paddingVertical: props.multiline ? 12 : 0,
            fontSize: 14,
            fontFamily: fontFamilies[lang].regular,
            writingDirection: lang === 'ar' ? 'rtl' : 'ltr',
          },
          props.style,
        ]}
      />
    </View>
  );
}

export function StatusMessage({
  title,
  detail,
  onRetry,
  testID,
}: {
  title: string;
  detail?: string;
  onRetry?: () => void;
  testID?: string;
}) {
  const colors = useColors();
  const { lang } = useApp();
  return (
    <Panel style={{ alignItems: 'center', gap: 9, paddingVertical: 24 }}>
      {onRetry ? <Ionicons name="cloud-offline-outline" size={25} color={colors.mutedForeground} /> : <ActivityIndicator color={colors.primary} />}
      <AppText weight="semibold" style={{ textAlign: 'center', fontSize: 15 }} testID={testID}>{title}</AppText>
      {detail ? <AppText color={colors.mutedForeground} style={{ textAlign: 'center', fontSize: 12, lineHeight: 19 }}>{detail}</AppText> : null}
      {onRetry ? <ActionButton compact variant="soft" label={txt(lang, 'إعادة المحاولة', 'Try again')} onPress={onRetry} icon="refresh" testID="button-retry" /> : null}
    </Panel>
  );
}

export function SectionHeading({ title, detail }: { title: string; detail?: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4, marginBottom: 4 }}>
      <AppText weight="bold" style={{ fontSize: 16 }}>{title}</AppText>
      {detail ? <AppText color={colors.mutedForeground} style={{ fontSize: 12, lineHeight: 18 }}>{detail}</AppText> : null}
    </View>
  );
}

export function Pill({
  label,
  tone = 'muted',
}: {
  label: string;
  tone?: 'success' | 'warning' | 'muted' | 'accent';
}) {
  const colors = useColors();
  const palette = {
    success: { bg: `${colors.success}20`, fg: colors.success },
    warning: { bg: `${colors.warning}20`, fg: colors.warning },
    muted: { bg: colors.muted, fg: colors.mutedForeground },
    accent: { bg: `${colors.accent}22`, fg: colors.accent },
  }[tone];
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: palette.bg }}>
      <AppText weight="semibold" color={palette.fg} style={{ fontSize: 11 }}>{label}</AppText>
    </View>
  );
}
