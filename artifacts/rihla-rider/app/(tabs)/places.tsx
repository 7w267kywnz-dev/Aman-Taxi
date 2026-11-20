import { Ionicons } from '@expo/vector-icons';
import {
  getListRidersQueryKey,
  useReplaceRiderSavedPlaces,
} from '@workspace/api-client-react';
import type { SavedPlace } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ActionButton, AppInput, AppText, Panel, ScreenFrame, StatusMessage, txt } from '@/components/ui';
import { useApp } from '@/context/app-context';
import { useColors } from '@/hooks/useColors';

export default function PlacesScreen() {
  const colors = useColors();
  const { lang, rider, riderQuery } = useApp();
  const queryClient = useQueryClient();
  const savedPlacesMutation = useReplaceRiderSavedPlaces();
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [message, setMessage] = useState('');

  const savePlaces = (next: SavedPlace[], clearForm = false) => {
    if (!rider) return;
    savedPlacesMutation.mutate(
      { id: rider.id, data: { savedPlaces: next } },
      {
        onSuccess: () => {
          setMessage(txt(lang, 'تم تحديث الأماكن المحفوظة.', 'Saved places updated.'));
          if (clearForm) {
            setLabel('');
            setAddress('');
          }
          void queryClient.invalidateQueries({ queryKey: getListRidersQueryKey() });
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
        onError: () => setMessage(txt(lang, 'تعذر حفظ التغييرات. حاول مجدداً.', 'Could not save changes. Try again.')),
      },
    );
  };

  const addPlace = () => {
    if (!rider) return;
    const nextLabel = label.trim();
    const nextAddress = address.trim();
    if (!nextLabel || !nextAddress) {
      setMessage(txt(lang, 'أدخل اسم المكان وعنوانه.', 'Enter a place name and address.'));
      return;
    }
    if (rider.savedPlaces.length >= 30) {
      setMessage(txt(lang, 'وصلت إلى الحد الأقصى للأماكن المحفوظة.', 'You have reached the saved-place limit.'));
      return;
    }
    setMessage('');
    savePlaces([...rider.savedPlaces, { label: nextLabel, address: nextAddress }], true);
  };

  if (riderQuery.isLoading) {
    return <ScreenFrame title={txt(lang, 'أماكني', 'Saved places')}><StatusMessage title={txt(lang, 'جارٍ تحميل الأماكن', 'Loading places')} /></ScreenFrame>;
  }
  if (riderQuery.isError || !rider) {
    return (
      <ScreenFrame title={txt(lang, 'أماكني', 'Saved places')}>
        <StatusMessage
          title={txt(lang, 'تعذر تحميل الأماكن', 'Could not load places')}
          onRetry={() => void riderQuery.refetch()}
        />
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      title={txt(lang, 'أماكني المحفوظة', 'Saved places')}
      subtitle={txt(lang, 'احفظ وجهاتك المعتادة لتصل إليها أسرع عند الحجز.', 'Save places you use often to choose them faster when booking.')}
    >
      <Panel style={{ gap: 14 }}>
        <AppInput
          label={txt(lang, 'اسم المكان', 'Place name')}
          value={label}
          onChangeText={setLabel}
          maxLength={80}
          placeholder={txt(lang, 'مثال: البيت', 'Example: Home')}
          testID="input-place-label"
        />
        <AppInput
          label={txt(lang, 'العنوان', 'Address')}
          value={address}
          onChangeText={setAddress}
          maxLength={240}
          placeholder={txt(lang, 'الحي أو نقطة الالتقاء', 'Neighborhood or pickup point')}
          testID="input-place-address"
        />
        <ActionButton
          label={txt(lang, 'حفظ المكان', 'Save place')}
          icon="bookmark-outline"
          loading={savedPlacesMutation.isPending}
          onPress={addPlace}
          testID="button-save-place"
        />
        {message ? <AppText color={savedPlacesMutation.isError ? colors.destructive : colors.success} style={{ fontSize: 12 }}>{message}</AppText> : null}
      </Panel>

      <Panel style={{ gap: 12 }}>
        <AppText weight="bold" style={{ fontSize: 15 }}>{txt(lang, 'قائمة الأماكن', 'Your places')}</AppText>
        {rider.savedPlaces.length ? rider.savedPlaces.map((place, index) => (
          <View
            key={`${place.label}-${place.address}-${index}`}
            testID={`row-place-${index}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderTopColor: colors.border }}
          >
            <Ionicons name="location-outline" size={20} color={colors.primary} />
            <View style={{ flex: 1, gap: 3 }}>
              <AppText weight="semibold" style={{ fontSize: 13 }}>{place.label}</AppText>
              <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>{place.address}</AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={txt(lang, `حذف ${place.label}`, `Remove ${place.label}`)}
              testID={`button-remove-place-${index}`}
              hitSlop={8}
              onPress={() => savePlaces(rider.savedPlaces.filter((_, itemIndex) => itemIndex !== index))}
              style={({ pressed }) => ({ padding: 8, opacity: pressed ? 0.5 : 1 })}
            >
              <Ionicons name="trash-outline" size={18} color={colors.destructive} />
            </Pressable>
          </View>
        )) : (
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 20 }}>
            <Ionicons name="bookmark-outline" size={25} color={colors.mutedForeground} />
            <AppText color={colors.mutedForeground} style={{ textAlign: 'center', fontSize: 12 }}>
              {txt(lang, 'لم تحفظ أي مكان بعد.', 'You have not saved a place yet.')}
            </AppText>
          </View>
        )}
      </Panel>
    </ScreenFrame>
  );
}
