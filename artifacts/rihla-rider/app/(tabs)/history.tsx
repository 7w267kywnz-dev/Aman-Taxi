import { Ionicons } from '@expo/vector-icons';
import {
  getListRidesQueryKey,
  useListRides,
  useRateRide,
} from '@workspace/api-client-react';
import type { Ride, RideRatingInput } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ActionButton, AppInput, AppText, Panel, Pill, ScreenFrame, StatusMessage, txt } from '@/components/ui';
import { formatDate, formatMoney, paymentName, rideStatusName, statusColor } from '@/constants/ride';
import { useApp } from '@/context/app-context';
import { useColors } from '@/hooks/useColors';

const REVIEW_TAGS: Record<'ar' | 'en', string[]> = {
  ar: ['قيادة آمنة', 'سيارة نظيفة', 'احترام'],
  en: ['Safe driving', 'Clean car', 'Respectful'],
};

function HistoryRide({
  ride,
  onSubmitRating,
  ratingPending,
}: {
  ride: Ride;
  onSubmitRating: (ride: Ride, rating: RideRatingInput) => void;
  ratingPending: boolean;
}) {
  const colors = useColors();
  const { lang } = useApp();
  const [score, setScore] = useState(5);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const canRate = ride.status === 'completed' && ride.driverRating === null;
  return (
    <Panel style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText weight="bold" style={{ fontSize: 14 }}>{ride.pickup} ← {ride.destination}</AppText>
          <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>
            {ride.referenceCode} · {formatDate(ride.createdAt, lang)}
          </AppText>
        </View>
        <Pill label={rideStatusName(ride.status, lang)} tone={statusColor(ride.status)} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>
          {paymentName(ride.paymentMethod, lang)} · {ride.category.toUpperCase()}
        </AppText>
        <AppText weight="bold" style={{ fontSize: 14 }}>{formatMoney(ride.totalFare, lang)}</AppText>
      </View>
      {ride.cancellationReason ? (
        <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>
          {txt(lang, 'سبب الإلغاء', 'Cancellation reason')}: {ride.cancellationReason}
        </AppText>
      ) : null}
      {canRate ? (
        <View style={{ gap: 11, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
          <AppText weight="semibold" style={{ fontSize: 13 }}>{txt(lang, 'قيّم السائق', 'Rate your driver')}</AppText>
          <View style={{ flexDirection: 'row', gap: 9 }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable
                key={star}
                testID={`button-rating-${ride.id}-${star}`}
                accessibilityRole="button"
                accessibilityLabel={`${star} ${txt(lang, 'نجوم', 'stars')}`}
                onPress={() => setScore(star)}
                hitSlop={5}
              >
                <Ionicons name={star <= score ? 'star' : 'star-outline'} size={26} color={colors.warning} />
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {REVIEW_TAGS[lang].map((tag) => {
              const selected = tags.includes(tag);
              return (
                <Pressable
                  key={tag}
                  testID={`button-rating-tag-${ride.id}-${tag}`}
                  onPress={() => setTags((current) => selected ? current.filter((item) => item !== tag) : [...current, tag])}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 99,
                    backgroundColor: selected ? colors.primary : colors.muted,
                  }}
                >
                  <AppText weight="semibold" color={selected ? colors.primaryForeground : colors.foreground} style={{ fontSize: 10 }}>{tag}</AppText>
                </Pressable>
              );
            })}
          </View>
          <AppInput
            label={txt(lang, 'ملاحظة اختيارية', 'Optional note')}
            value={note}
            onChangeText={setNote}
            maxLength={500}
            placeholder={txt(lang, 'شاركنا رأيك', 'Share a short note')}
            testID={`input-rating-note-${ride.id}`}
          />
          <ActionButton
            label={txt(lang, 'إرسال التقييم', 'Submit rating')}
            icon="star"
            compact
            loading={ratingPending}
            onPress={() => onSubmitRating(ride, { ratedRole: 'driver', score, tags, note: note.trim() || undefined })}
            testID={`button-submit-rating-${ride.id}`}
          />
        </View>
      ) : ride.status === 'completed' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="star" size={15} color={colors.warning} />
          <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>
            {txt(lang, `قيّمت السائق ${ride.driverRating}/5`, `Your rating: ${ride.driverRating}/5`)}
          </AppText>
        </View>
      ) : null}
    </Panel>
  );
}

export default function HistoryScreen() {
  const colors = useColors();
  const { lang, rider, riderQuery } = useApp();
  const queryClient = useQueryClient();
  const ridesQuery = useListRides(
    { riderId: rider?.id },
    { query: { enabled: Boolean(rider), refetchInterval: 8_000 } },
  );
  const rateMutation = useRateRide();
  const rides = [...(ridesQuery.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const submitRating = (ride: Ride, rating: RideRatingInput) => {
    rateMutation.mutate(
      { id: ride.id, data: rating },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getListRidesQueryKey({ riderId: ride.riderId }) });
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    );
  };

  return (
    <ScreenFrame
      title={txt(lang, 'رحلاتي', 'My rides')}
      subtitle={txt(lang, 'سجل رحلاتك وتقييم السائق بعد اكتمال الAMAN TAXI.', 'Your ride history and driver ratings in one place.')}
    >
      {riderQuery.isLoading || ridesQuery.isLoading ? (
        <StatusMessage title={txt(lang, 'جارٍ تحميل سجل الرحلات', 'Loading ride history')} />
      ) : riderQuery.isError || ridesQuery.isError ? (
        <StatusMessage
          title={txt(lang, 'تعذر تحميل الرحلات', 'Could not load your rides')}
          detail={txt(lang, 'أعد المحاولة بعد التأكد من اتصال الخدمة.', 'Retry after checking the service connection.')}
          onRetry={() => void ridesQuery.refetch()}
        />
      ) : rides.length ? (
        rides.map((ride) => (
          <HistoryRide
            key={ride.id}
            ride={ride}
            onSubmitRating={submitRating}
            ratingPending={rateMutation.isPending && rateMutation.variables?.id === ride.id}
          />
        ))
      ) : (
        <Panel style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
          <Ionicons name="time-outline" size={28} color={colors.mutedForeground} />
          <AppText weight="semibold" style={{ fontSize: 14 }}>{txt(lang, 'لا توجد رحلات بعد', 'No rides yet')}</AppText>
          <AppText color={colors.mutedForeground} style={{ textAlign: 'center', fontSize: 12, lineHeight: 18 }}>
            {txt(lang, 'ستظهر رحلاتك السابقة هنا بعد أول مشوار.', 'Your past rides will appear here after your first trip.')}
          </AppText>
        </Panel>
      )}
      {rateMutation.isError ? (
        <AppText color={colors.destructive} style={{ fontSize: 12 }}>
          {txt(lang, 'تعذر حفظ التقييم. ربما تم تقييم هذه الAMAN TAXI مسبقاً.', 'Could not save the rating. This ride may already be rated.')}
        </AppText>
      ) : null}
    </ScreenFrame>
  );
}
