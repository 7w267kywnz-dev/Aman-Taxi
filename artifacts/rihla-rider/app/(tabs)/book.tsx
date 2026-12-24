import { Ionicons } from '@expo/vector-icons';
import {
  getListRidesQueryKey,
  useCreateRide,
  useEstimateFare,
  useGetDriver,
  useListPromos,
  useListRides,
  useUpdateRideStatus,
} from '@workspace/api-client-react';
import type {
  FareEstimate,
  PaymentMethod,
  Promo,
  Ride,
  RideCategory,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, AppInput, AppText, IconButton, Panel, Pill, ScreenFrame, SectionHeading, StatusMessage, txt } from '@/components/ui';
import { CITY_LOCATIONS, RIDE_CATEGORIES, approximateDistanceKm, categoryDescription, categoryName, formatMoney, paymentName, rideStatusName, statusColor } from '@/constants/ride';
import { useApp } from '@/context/app-context';
import { useColors } from '@/hooks/useColors';

type PlaceOption = { id: string; label: string; address: string };
type PickerTarget = 'pickup' | 'destination';

const ACTIVE_STATUSES = ['requested', 'accepted', 'arrived', 'in_progress'];

function availablePromo(promo: Promo) {
  const today = new Date().toISOString().slice(0, 10);
  return promo.active &&
    (promo.expiresOn === null || promo.expiresOn >= today) &&
    (promo.maxUses === null || promo.uses < promo.maxUses);
}

function CityLocationSheet({
  visible,
  target,
  options,
  onClose,
  onSelect,
}: {
  visible: boolean;
  target: PickerTarget;
  options: PlaceOption[];
  onClose: () => void;
  onSelect: (place: PlaceOption) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { lang } = useApp();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000055' }}>
        <Pressable accessibilityLabel={txt(lang, 'إغلاق', 'Close')} onPress={onClose} style={{ flex: 1 }} />
        <View style={{ maxHeight: '78%', backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: Math.max(insets.bottom, 18) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <AppText weight="bold" style={{ fontSize: 18 }}>
              {target === 'pickup'
                ? txt(lang, 'اختر نقطة الانطلاق', 'Choose pickup')
                : txt(lang, 'اختر الوجهة', 'Choose destination')}
            </AppText>
            <IconButton icon="close" label={txt(lang, 'إغلاق', 'Close')} onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {options.map((place) => (
              <Pressable
                key={place.id}
                testID={`option-place-${place.id}`}
                onPress={() => onSelect(place)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Ionicons name="location-outline" size={20} color={colors.primary} />
                <View style={{ flex: 1, gap: 3 }}>
                  <AppText weight="semibold" style={{ fontSize: 14 }}>{place.label}</AppText>
                  <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>{place.address}</AppText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function CancelRideSheet({
  visible,
  onClose,
  onCancel,
  loading,
}: {
  visible: boolean;
  onClose: () => void;
  onCancel: (reason: string) => void;
  loading: boolean;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { lang } = useApp();
  const options = [
    txt(lang, 'تغيرت خطتي', 'Plans changed'),
    txt(lang, 'اخترت وجهة خاطئة', 'Wrong destination'),
    txt(lang, 'تأخر السائق', 'Driver is delayed'),
    txt(lang, 'سبب آخر', 'Other reason'),
  ];
  const [reason, setReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  useEffect(() => {
    if (!visible) {
      setReason('');
      setOtherReason('');
    }
  }, [visible]);
  const finalReason = reason === options[3] ? otherReason.trim() : reason;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000055' }}>
        <Pressable accessibilityLabel={txt(lang, 'إغلاق', 'Close')} onPress={onClose} style={{ flex: 1 }} />
        <View style={{ backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: Math.max(insets.bottom, 18), gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <AppText weight="bold" style={{ fontSize: 18 }}>{txt(lang, 'سبب الإلغاء', 'Cancellation reason')}</AppText>
            <IconButton icon="close" label={txt(lang, 'إغلاق', 'Close')} onPress={onClose} />
          </View>
          {options.map((option) => (
            <Pressable
              key={option}
              testID={`cancel-reason-${option}`}
              onPress={() => setReason(option)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 9,
              }}
            >
              <Ionicons
                name={reason === option ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={reason === option ? colors.primary : colors.mutedForeground}
              />
              <AppText style={{ fontSize: 14 }}>{option}</AppText>
            </Pressable>
          ))}
          {reason === options[3] ? (
            <AppInput
              label={txt(lang, 'اكتب السبب', 'Add a reason')}
              value={otherReason}
              onChangeText={setOtherReason}
              maxLength={240}
              placeholder={txt(lang, 'سبب الإلغاء', 'Reason for cancelling')}
              testID="input-cancel-other-reason"
            />
          ) : null}
          <ActionButton
            label={txt(lang, 'تأكيد الإلغاء', 'Confirm cancellation')}
            icon="close-circle-outline"
            variant="danger"
            disabled={!finalReason}
            loading={loading}
            onPress={() => onCancel(finalReason)}
            testID="button-confirm-cancel"
          />
        </View>
      </View>
    </Modal>
  );
}

function ActiveRideCard({
  ride,
  onRequestCancel,
}: {
  ride: Ride;
  onRequestCancel: () => void;
}) {
  const colors = useColors();
  const { lang } = useApp();
  const driverQuery = useGetDriver(ride.driverId ?? 0, {
    query: { enabled: Boolean(ride.driverId), staleTime: 20_000 },
  });
  const driver = driverQuery.data;
  const steps = ['requested', 'accepted', 'arrived', 'in_progress'];
  const current = steps.indexOf(ride.status);
  return (
    <Panel style={{ gap: 15 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Pill label={rideStatusName(ride.status, lang)} tone={statusColor(ride.status)} />
          <AppText weight="bold" style={{ fontSize: 18 }}>{txt(lang, 'رحلتك الحالية', 'Your current ride')}</AppText>
          <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>{txt(lang, 'رقم الAMAN TAXI', 'Ride reference')} · {ride.referenceCode}</AppText>
        </View>
        <Ionicons name="navigate-circle" size={34} color={colors.primary} />
      </View>

      <View style={{ gap: 12, paddingVertical: 3 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Ionicons name="radio-button-on" size={17} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{txt(lang, 'الانطلاق', 'Pickup')}</AppText>
            <AppText weight="semibold" style={{ fontSize: 13 }}>{ride.pickup}</AppText>
          </View>
        </View>
        <View style={{ width: 1, height: 11, marginStart: 8, backgroundColor: colors.border }} />
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Ionicons name="location" size={17} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{txt(lang, 'الوجهة', 'Destination')}</AppText>
            <AppText weight="semibold" style={{ fontSize: 13 }}>{ride.destination}</AppText>
          </View>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {steps.map((step, index) => (
          <View key={step} style={{ flex: 1, gap: 5, alignItems: 'center' }}>
            <View style={{ height: 4, width: '100%', borderRadius: 99, backgroundColor: index <= current ? colors.primary : colors.muted }} />
            <AppText color={index <= current ? colors.primary : colors.mutedForeground} style={{ fontSize: 9, textAlign: 'center' }}>
              {rideStatusName(step as Ride['status'], lang)}
            </AppText>
          </View>
        ))}
      </View>

      {driver ? (
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: colors.radius + 4, backgroundColor: colors.muted }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
            <AppText weight="bold" color={colors.primaryForeground} style={{ fontSize: 17 }}>{driver.name.slice(0, 1)}</AppText>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText weight="bold" style={{ fontSize: 14 }}>{driver.name}</AppText>
            <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>
              {driver.vehicleColor} {driver.vehicleType} · {driver.plate}
            </AppText>
            <AppText color={colors.primary} style={{ fontSize: 11 }}>{driver.phone}</AppText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Ionicons name="star" size={14} color={colors.warning} />
            <AppText weight="semibold" style={{ fontSize: 12 }}>{driver.rating.toFixed(1)}</AppText>
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: colors.radius + 4, backgroundColor: colors.muted }}>
          <Ionicons name="search" size={19} color={colors.primary} />
          <AppText style={{ flex: 1, fontSize: 12, lineHeight: 18 }}>
            {txt(lang, 'نبحث عن سائق. ستظهر تفاصيله هنا بعد قبول الطلب.', 'We are finding a driver. Their details will appear here after the ride is accepted.')}
          </AppText>
        </View>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <View style={{ gap: 3 }}>
          <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{txt(lang, 'الأجرة التقديرية', 'Estimated fare')}</AppText>
          <AppText weight="bold" style={{ fontSize: 16 }}>{formatMoney(ride.totalFare, lang)}</AppText>
        </View>
        <View style={{ gap: 3, alignItems: 'flex-end' }}>
          <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{txt(lang, 'طريقة الدفع', 'Payment')}</AppText>
          <AppText weight="semibold" style={{ fontSize: 12 }}>{paymentName(ride.paymentMethod, lang)}</AppText>
        </View>
      </View>

      {(ride.status === 'requested' || ride.status === 'accepted') ? (
        <ActionButton
          label={txt(lang, 'إلغاء الAMAN TAXI', 'Cancel ride')}
          icon="close-circle-outline"
          variant="soft"
          onPress={onRequestCancel}
          testID="button-cancel-ride"
        />
      ) : null}
    </Panel>
  );
}

export default function BookScreen() {
  const colors = useColors();
  const { lang, rider, riderQuery } = useApp();
  const queryClient = useQueryClient();
  const ridesQuery = useListRides(
    { riderId: rider?.id },
    { query: { enabled: Boolean(rider), refetchInterval: 5_000 } },
  );
  const promosQuery = useListPromos({ query: { enabled: Boolean(rider), staleTime: 60_000 } });
  const estimateMutation = useEstimateFare();
  const createRideMutation = useCreateRide();
  const cancelMutation = useUpdateRideStatus();
  const [pickup, setPickup] = useState<string>(CITY_LOCATIONS[0].address);
  const [destination, setDestination] = useState<string>(CITY_LOCATIONS[1].address);
  const [category, setCategory] = useState<RideCategory>('economy');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [quote, setQuote] = useState<FareEstimate | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [cancelVisible, setCancelVisible] = useState(false);
  const requestId = useRef(0);

  const distanceKm = useMemo(() => approximateDistanceKm(pickup, destination), [pickup, destination]);
  const locationOptions = useMemo<PlaceOption[]>(() => [
    ...CITY_LOCATIONS.map((location) => ({
      id: location.id,
      label: lang === 'ar' ? location.ar : location.en,
      address: location.address,
    })),
    ...(rider?.savedPlaces ?? []).map((place, index) => ({
      id: `saved-${index}-${place.address}`,
      label: place.label,
      address: place.address,
    })),
  ], [lang, rider?.savedPlaces]);

  useEffect(() => {
    if (!rider || pickup === destination) {
      setQuote(null);
      setQuoteError(pickup === destination ? txt(lang, 'اختر موقعين مختلفين.', 'Choose two different places.') : '');
      return;
    }
    const id = ++requestId.current;
    setQuote(null);
    setQuoteError('');
    estimateMutation.mutate(
      {
        data: {
          distanceKm,
          category,
          promoCode: appliedPromo,
        },
      },
      {
        onSuccess: (result) => {
          if (requestId.current !== id) return;
          setQuote(result);
          setQuoteError('');
        },
        onError: () => {
          if (requestId.current !== id) return;
          setQuote(null);
          setQuoteError(appliedPromo
            ? txt(lang, 'الكوبون غير صالح أو انتهت صلاحيته.', 'This promo code is invalid or expired.')
            : txt(lang, 'تعذر حساب الأجرة. أعد المحاولة.', 'Could not estimate the fare. Try again.'),
          );
        },
      },
    );
    return () => {
      requestId.current += 1;
    };
  }, [rider?.id, pickup, destination, category, appliedPromo, distanceKm, lang]);

  const rides = ridesQuery.data ?? [];
  const activeRide = rides.find((ride) => ACTIVE_STATUSES.includes(ride.status));
  const availablePromos = (promosQuery.data ?? []).filter(availablePromo);

  const choosePlace = (place: PlaceOption) => {
    if (pickerTarget === 'pickup') setPickup(place.address);
    if (pickerTarget === 'destination') setDestination(place.address);
    setPickerTarget(null);
  };

  const submitRide = () => {
    if (!rider || !quote || pickup === destination) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    createRideMutation.mutate(
      {
        data: {
          riderId: rider.id,
          pickup,
          destination,
          distanceKm,
          category,
          paymentMethod: payment,
          promoCode: quote.appliedPromoCode,
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getListRidesQueryKey({ riderId: rider.id }) });
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    );
  };

  const cancelRide = (reason: string) => {
    if (!activeRide) return;
    cancelMutation.mutate(
      { id: activeRide.id, data: { status: 'cancelled', cancellationReason: reason } },
      {
        onSuccess: () => {
          setCancelVisible(false);
          void queryClient.invalidateQueries({ queryKey: getListRidesQueryKey({ riderId: activeRide.riderId }) });
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    );
  };

  if (riderQuery.isLoading) {
    return <ScreenFrame title={txt(lang, 'نجهز رحلتك', 'Getting your ride ready')}><StatusMessage title={txt(lang, 'جارٍ تحميل حساب الراكب', 'Loading rider profile')} /></ScreenFrame>;
  }
  if (riderQuery.isError || !rider) {
    return (
      <ScreenFrame title={txt(lang, 'تعذر الاتصال', 'Connection issue')}>
        <StatusMessage
          title={txt(lang, 'لم نتمكن من تحميل ملف الراكب', 'Could not load the rider profile')}
          detail={txt(lang, 'أعد المحاولة بعد التأكد من أن خدمة Aman Taxi تعمل.', 'Retry after checking that the Aman Taxi service is running.')}
          onRetry={() => void riderQuery.refetch()}
        />
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      title={activeRide ? txt(lang, 'رحلتك الآن', 'Your ride now') : txt(lang, 'إلى أين نذهب؟', 'Where to today?')}
      subtitle={activeRide
        ? txt(lang, 'تظهر حالة الطلب هنا وتتحدث تلقائياً.', 'Your ride status appears here and refreshes automatically.')
        : txt(lang, `أهلاً ${rider.name}، اختر وجهتك وشاهد السعر قبل الطلب.`, `Hi ${rider.name}, choose a destination and see your fare before booking.`)}
    >
      {ridesQuery.isError ? (
        <StatusMessage
          title={txt(lang, 'تعذر تحميل الرحلات', 'Could not load rides')}
          detail={txt(lang, 'تحقق من اتصال الخدمة ثم أعد المحاولة.', 'Check the shared service connection and try again.')}
          onRetry={() => void ridesQuery.refetch()}
        />
      ) : ridesQuery.isLoading ? (
        <StatusMessage title={txt(lang, 'جارٍ تحميل رحلاتك', 'Loading your rides')} />
      ) : activeRide ? (
        <>
          <ActiveRideCard ride={activeRide} onRequestCancel={() => setCancelVisible(true)} />
          {cancelMutation.isError ? (
            <AppText color={colors.destructive} style={{ fontSize: 12 }}>
              {txt(lang, 'تعذر إلغاء الAMAN TAXI. أعد المحاولة.', 'Could not cancel the ride. Try again.')}
            </AppText>
          ) : null}
        </>
      ) : (
        <>
          <Panel style={{ gap: 14 }}>
            <SectionHeading
              title={txt(lang, 'خط سير الAMAN TAXI', 'Your route')}
              detail={txt(lang, 'اختر موقعاً من القائمة. لا نستخدم تتبعاً حياً للموقع في هذه النسخة.', 'Choose from the location list. This build does not use live location tracking.')}
            />
            <Pressable
              testID="button-select-pickup"
              onPress={() => setPickerTarget('pickup')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius + 4, backgroundColor: colors.background }}
            >
              <Ionicons name="radio-button-on" size={20} color={colors.primary} />
              <View style={{ flex: 1, gap: 3 }}>
                <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{txt(lang, 'من نقطة الانطلاق', 'Pickup')}</AppText>
                <AppText weight="semibold" style={{ fontSize: 13 }}>{pickup}</AppText>
              </View>
              <Ionicons name="chevron-down" size={17} color={colors.mutedForeground} />
            </Pressable>
            <Pressable
              testID="button-select-destination"
              onPress={() => setPickerTarget('destination')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius + 4, backgroundColor: colors.background }}
            >
              <Ionicons name="location" size={20} color={colors.accent} />
              <View style={{ flex: 1, gap: 3 }}>
                <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{txt(lang, 'إلى الوجهة', 'Destination')}</AppText>
                <AppText weight="semibold" style={{ fontSize: 13 }}>{destination}</AppText>
              </View>
              <Ionicons name="chevron-down" size={17} color={colors.mutedForeground} />
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Ionicons name="git-branch-outline" size={16} color={colors.mutedForeground} />
              <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>
                {txt(lang, `المسافة التقريبية ${distanceKm.toFixed(1)} كم`, `Approx. ${distanceKm.toFixed(1)} km`)}
              </AppText>
            </View>
          </Panel>

          <Panel style={{ gap: 12 }}>
            <SectionHeading title={txt(lang, 'فئة السيارة', 'Ride category')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>
              {RIDE_CATEGORIES.map((item) => {
                const selected = category === item;
                return (
                  <Pressable
                    key={item}
                    testID={`button-category-${item}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setCategory(item)}
                    style={{
                      width: 138,
                      padding: 12,
                      gap: 8,
                      borderRadius: colors.radius + 7,
                      borderWidth: selected ? 1.5 : 1,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? `${colors.primary}12` : colors.card,
                    }}
                  >
                    <Ionicons name={item === 'taxi' ? 'car-outline' : 'car-sport-outline'} size={21} color={selected ? colors.primary : colors.mutedForeground} />
                    <AppText weight="bold" style={{ fontSize: 13 }}>{categoryName(item, lang)}</AppText>
                    <AppText color={colors.mutedForeground} style={{ fontSize: 10, lineHeight: 15 }}>{categoryDescription(item, lang)}</AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Panel>

          <Panel style={{ gap: 14 }}>
            <SectionHeading
              title={txt(lang, 'طريقة الدفع', 'Payment method')}
              detail={txt(lang, 'اختر طريقة الدفع التي ستستخدمها بعد الAMAN TAXI.', 'Choose how you plan to pay after the ride.')}
            />
            <View style={{ flexDirection: 'row', gap: 9 }}>
              {(['cash', 'sham_cash'] as const).map((method) => {
                const selected = payment === method;
                return (
                  <Pressable
                    key={method}
                    testID={`button-payment-${method}`}
                    onPress={() => setPayment(method)}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      paddingHorizontal: 10,
                      borderRadius: colors.radius + 4,
                      borderWidth: 1,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? `${colors.primary}12` : colors.card,
                      flexDirection: 'row',
                      gap: 7,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name={method === 'cash' ? 'cash-outline' : 'card-outline'} size={18} color={selected ? colors.primary : colors.mutedForeground} />
                    <AppText weight="semibold" style={{ fontSize: 12 }}>{paymentName(method, lang)}</AppText>
                  </Pressable>
                );
              })}
            </View>
            {payment === 'sham_cash' ? (
              <AppText color={colors.mutedForeground} style={{ fontSize: 11, lineHeight: 17 }}>
                {txt(lang, 'شام كاش خيار تسجيل فقط؛ لا يتم تحصيل الدفع داخل التطبيق.', 'Sham Cash is recorded as the payment choice; no payment is processed in-app.')}
              </AppText>
            ) : null}
          </Panel>

          <Panel style={{ gap: 13 }}>
            <SectionHeading title={txt(lang, 'كوبون الخصم', 'Promo code')} />
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <AppInput
                  label={txt(lang, 'أدخل الرمز', 'Enter a code')}
                  value={promoInput}
                  onChangeText={setPromoInput}
                  autoCapitalize="characters"
                  maxLength={32}
                  placeholder="WELCOME10"
                  testID="input-promo-code"
                />
              </View>
              <ActionButton
                compact
                variant="soft"
                label={txt(lang, 'تطبيق', 'Apply')}
                icon="pricetag-outline"
                onPress={() => {
                  setQuoteError('');
                  setAppliedPromo(promoInput.trim().toUpperCase() || null);
                }}
                testID="button-apply-promo"
              />
            </View>
            {availablePromos.length ? (
              <View style={{ gap: 8 }}>
                <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{txt(lang, 'رموز متاحة', 'Available codes')}</AppText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                  {availablePromos.map((promo) => (
                    <Pressable
                      key={promo.code}
                      testID={`button-promo-${promo.code}`}
                      onPress={() => {
                        setPromoInput(promo.code);
                        setQuoteError('');
                        setAppliedPromo(promo.code);
                      }}
                      style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 99, backgroundColor: colors.muted }}
                    >
                      <AppText weight="semibold" color={colors.primary} style={{ fontSize: 11 }}>{promo.code}</AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {quote?.appliedPromoCode ? (
              <Pill
                label={txt(lang, `تم تطبيق ${quote.appliedPromoCode}`, `${quote.appliedPromoCode} applied`)}
                tone="success"
              />
            ) : null}
            {quoteError ? <AppText color={colors.destructive} style={{ fontSize: 12 }}>{quoteError}</AppText> : null}
          </Panel>

          <Panel style={{ gap: 12, backgroundColor: colors.primary, borderColor: colors.primary }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1, gap: 5 }}>
                <AppText color={colors.primaryForeground} style={{ fontSize: 11 }}>{txt(lang, 'الأجرة التقديرية', 'Estimated fare')}</AppText>
                {quote ? (
                  <AppText weight="bold" color={colors.primaryForeground} style={{ fontSize: 25 }}>
                    {formatMoney(quote.totalFare, lang)}
                  </AppText>
                ) : (
                  <AppText weight="bold" color={colors.primaryForeground} style={{ fontSize: 18 }}>
                    {estimateMutation.isPending ? txt(lang, 'جارٍ الحساب…', 'Calculating…') : '—'}
                  </AppText>
                )}
              </View>
              <View style={{ alignItems: 'center', gap: 4, padding: 11, borderRadius: colors.radius + 5, backgroundColor: `${colors.primaryForeground}18` }}>
                <Ionicons name="time-outline" size={19} color={colors.secondary} />
                <AppText weight="semibold" color={colors.primaryForeground} style={{ fontSize: 12 }}>
                  {quote ? `${quote.etaMinutes} ${txt(lang, 'د', 'min')}` : '—'}
                </AppText>
              </View>
            </View>
            {quote && quote.discountAmount > 0 ? (
              <AppText color={colors.secondary} style={{ fontSize: 11 }}>
                {txt(lang, `خصم ${formatMoney(quote.discountAmount, lang)}`, `Discount ${formatMoney(quote.discountAmount, lang)}`)}
              </AppText>
            ) : null}
            <ActionButton
              label={txt(lang, 'اطلب الAMAN TAXI', 'Request ride')}
              icon="arrow-forward"
              variant="gold"
              loading={createRideMutation.isPending}
              disabled={!quote || estimateMutation.isPending || pickup === destination}
              onPress={submitRide}
              testID="button-request-ride"
            />
            <AppText color={colors.primaryForeground} style={{ fontSize: 10, textAlign: 'center', opacity: 0.8 }}>
              {txt(lang, 'الأجرة النهائية قد تتغير عند الانتظار.', 'The final fare can change with waiting time.')}
            </AppText>
          </Panel>
          {createRideMutation.isError ? (
            <StatusMessage
              title={txt(lang, 'لم يتم إرسال الطلب', 'Ride request was not sent')}
              detail={txt(lang, 'راجع تفاصيل الAMAN TAXI ثم حاول مجدداً.', 'Review the ride details and try again.')}
              onRetry={submitRide}
            />
          ) : null}
        </>
      )}
      <CityLocationSheet
        visible={pickerTarget !== null}
        target={pickerTarget ?? 'pickup'}
        options={locationOptions}
        onClose={() => setPickerTarget(null)}
        onSelect={choosePlace}
      />
      <CancelRideSheet
        visible={cancelVisible}
        onClose={() => setCancelVisible(false)}
        onCancel={cancelRide}
        loading={cancelMutation.isPending}
      />
    </ScreenFrame>
  );
}
