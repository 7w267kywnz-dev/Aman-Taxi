import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, AppText, Panel, StatusMessage, txt } from '@/components/ui';
import { useApp } from '@/context/app-context';
import { useColors } from '@/hooks/useColors';

export default function WelcomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { lang, setLang, riderQuery, rider } = useApp();
  const top = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: top + 18,
          paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 24,
          paddingHorizontal: 22,
          flexGrow: 1,
          justifyContent: 'center',
          gap: 22,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="navigate" size={22} color={colors.primary} />
            </View>
            <AppText weight="bold" style={{ fontSize: 23 }}>Aman Taxi</AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={txt(lang, 'تغيير اللغة', 'Change language')}
            testID="button-welcome-language"
            onPress={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            style={({ pressed }) => ({ padding: 10, opacity: pressed ? 0.6 : 1 })}
          >
            <AppText weight="bold" color={colors.primary} style={{ fontSize: 13 }}>
              {lang === 'ar' ? 'EN' : 'عربي'}
            </AppText>
          </Pressable>
        </View>

        <View style={{ alignItems: 'center', paddingVertical: 5 }}>
          <Image
            source={require('@/assets/images/icon.png')}
            contentFit="contain"
            style={{ width: 148, height: 148, borderRadius: 36 }}
            accessibilityLabel={txt(lang, 'أيقونة Aman Taxi', 'Aman Taxi icon')}
          />
        </View>

        <View style={{ gap: 8 }}>
          <AppText weight="bold" style={{ fontSize: 30, lineHeight: 42, letterSpacing: -0.8 }}>
            {txt(lang, 'كل طريق يبدأ بخطوة مطمئنة.', 'A clearer start to every journey.')}
          </AppText>
          <AppText color={colors.mutedForeground} style={{ fontSize: 14, lineHeight: 23 }}>
            {txt(lang, 'اختر وجهتك وشاهد الأجرة قبل الطلب، ثم تابع حالة رحلتك من مكان واحد.', 'Choose your destination, see the estimated fare, and follow your ride in one place.')}
          </AppText>
        </View>

        <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Ionicons name="person-circle-outline" size={28} color={colors.primary} />
          <View style={{ flex: 1, gap: 3 }}>
            {riderQuery.isLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : riderQuery.isError ? (
              <AppText weight="semibold" style={{ fontSize: 13 }}>
                {txt(lang, 'تعذر تحميل حساب الراكب التجريبي', 'Could not load the demo rider')}
              </AppText>
            ) : (
              <>
                <AppText weight="semibold" style={{ fontSize: 13 }}>
                  {txt(lang, `مرحباً ${rider?.name ?? ''}`, `Welcome, ${rider?.name ?? 'Rider'}`)}
                </AppText>
                <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>
                  {txt(lang, 'دخول تجريبي موجّه للراكب · بلا رمز تحقق', 'Rider demo access · no verification code')}
                </AppText>
              </>
            )}
          </View>
          <Ionicons name="checkmark-circle" size={19} color={colors.success} />
        </Panel>

        {riderQuery.isError || !rider ? (
          riderQuery.isLoading ? null : (
            <StatusMessage
              title={txt(lang, 'الخدمة غير متاحة الآن', 'Service is unavailable')}
              detail={txt(lang, 'تحقق من اتصال الخدمة المشتركة ثم أعد المحاولة.', 'Check the shared service connection and try again.')}
              onRetry={() => void riderQuery.refetch()}
            />
          )
        ) : (
          <ActionButton
            label={txt(lang, 'متابعة كراكب', 'Continue as rider')}
            icon="arrow-forward"
            variant="gold"
            onPress={() => router.replace('/(tabs)/book')}
            testID="button-continue-rider"
          />
        )}

        <AppText color={colors.mutedForeground} style={{ textAlign: 'center', fontSize: 11, lineHeight: 18 }}>
          {txt(lang, 'نسخة تجريبية: لا يوجد تسجيل OTP أو خرائط مباشرة أو تحصيل دفع إلكتروني.', 'Demo build: no OTP, live maps, or electronic payment processing.')}
        </AppText>
      </ScrollView>
    </View>
  );
}
