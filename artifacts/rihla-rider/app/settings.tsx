import { Ionicons } from '@expo/vector-icons';
import { Switch, View } from 'react-native';
import { AppText, Panel, ScreenFrame, txt } from '@/components/ui';
import { useApp } from '@/context/app-context';
import { useColors } from '@/hooks/useColors';

export default function SettingsScreen() {
  const colors = useColors();
  const { lang, setLang, rider, tripUpdates, setTripUpdates } = useApp();
  return (
    <ScreenFrame
      title={txt(lang, 'الإعدادات', 'Settings')}
      subtitle={txt(lang, 'عدّل تفضيلات تطبيق الراكب.', 'Manage your rider app preferences.')}
      settings
      tabbed={false}
    >
      <Panel style={{ gap: 15 }}>
        <AppText weight="bold" style={{ fontSize: 15 }}>{txt(lang, 'الملف الشخصي', 'Profile')}</AppText>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted }}>
            <Ionicons name="person-outline" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <AppText weight="semibold" style={{ fontSize: 14 }}>{rider?.name ?? txt(lang, 'راكب امان', 'Aman Taxi rider')}</AppText>
            <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>{rider?.phone ?? '—'}</AppText>
            {rider?.email ? <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>{rider.email}</AppText> : null}
          </View>
        </View>
        <AppText color={colors.mutedForeground} style={{ fontSize: 10, lineHeight: 17 }}>
          {txt(lang, 'بيانات الحساب للعرض في النسخة التجريبية؛ لا يوجد تسجيل دخول أو تعديل ملف شخصي بعد.', 'Profile details are read-only in this demo; sign-in and profile editing are not enabled.')}
        </AppText>
      </Panel>

      <Panel style={{ gap: 15 }}>
        <AppText weight="bold" style={{ fontSize: 15 }}>{txt(lang, 'تفضيلات التطبيق', 'App preferences')}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <AppText weight="semibold" style={{ fontSize: 13 }}>{txt(lang, 'لغة التطبيق', 'App language')}</AppText>
            <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>{lang === 'ar' ? 'العربية · RTL' : 'English · LTR'}</AppText>
          </View>
          <Switch
            accessibilityLabel={txt(lang, 'تغيير اللغة', 'Change language')}
            testID="switch-language"
            value={lang === 'en'}
            onValueChange={(value) => setLang(value ? 'en' : 'ar')}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.card}
          />
        </View>
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <AppText weight="semibold" style={{ fontSize: 13 }}>{txt(lang, 'تفضيل تحديثات الAMAN TAXI', 'Ride update preference')}</AppText>
            <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>
              {txt(lang, 'محفوظ على هذا الجهاز؛ لا تُرسل إشعارات فعلية.', 'Saved on this device; no push notifications are sent.')}
            </AppText>
          </View>
          <Switch
            accessibilityLabel={txt(lang, 'تحديثات الAMAN TAXI', 'Ride updates')}
            testID="switch-trip-updates"
            value={tripUpdates}
            onValueChange={setTripUpdates}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.card}
          />
        </View>
      </Panel>

      <Panel style={{ gap: 8 }}>
        <AppText weight="bold" style={{ fontSize: 15 }}>{txt(lang, 'عن التطبيق', 'About this app')}</AppText>
        <AppText color={colors.mutedForeground} style={{ fontSize: 12, lineHeight: 19 }}>
          {txt(lang, 'Aman Taxi — تطبيق مستقل للركاب، مرتبط بخدمة الرحلات المشتركة.', 'Rihla Rider — a dedicated passenger app connected to the shared ride service.')}
        </AppText>
      </Panel>
    </ScreenFrame>
  );
}
