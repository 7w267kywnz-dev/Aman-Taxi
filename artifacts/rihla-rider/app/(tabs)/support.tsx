import { Ionicons } from '@expo/vector-icons';
import {
  getListSupportTicketsQueryKey,
  useCreateSupportTicket,
  useListSupportTickets,
} from '@workspace/api-client-react';
import type { SupportTicketInputCategory } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ActionButton, AppInput, AppText, Panel, Pill, ScreenFrame, StatusMessage, txt } from '@/components/ui';
import { formatDate } from '@/constants/ride';
import { useApp } from '@/context/app-context';
import { useColors } from '@/hooks/useColors';

const CATEGORIES: SupportTicketInputCategory[] = ['lost_item', 'safety', 'billing', 'other'];

function categoryName(category: SupportTicketInputCategory, lang: 'ar' | 'en') {
  const names: Record<SupportTicketInputCategory, [string, string]> = {
    lost_item: ['غرض مفقود', 'Lost item'],
    safety: ['السلامة', 'Safety'],
    billing: ['الفاتورة والدفع', 'Billing'],
    other: ['موضوع آخر', 'Other'],
  };
  return names[category][lang === 'ar' ? 0 : 1];
}

export default function SupportScreen() {
  const colors = useColors();
  const { lang, rider, riderQuery } = useApp();
  const queryClient = useQueryClient();
  const ticketsQuery = useListSupportTickets();
  const createTicketMutation = useCreateSupportTicket();
  const [category, setCategory] = useState<SupportTicketInputCategory>('other');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  const tickets = (ticketsQuery.data ?? []).filter(
    (ticket) => ticket.customerRole === 'rider' && ticket.customerId === rider?.id,
  );

  const submitTicket = () => {
    if (!rider || !subject.trim() || !description.trim()) {
      setMessage(txt(lang, 'أدخل عنوان البلاغ والتفاصيل.', 'Enter a subject and details.'));
      return;
    }
    setMessage('');
    createTicketMutation.mutate(
      {
        data: {
          customerRole: 'rider',
          customerId: rider.id,
          subject: subject.trim(),
          category,
          description: description.trim(),
        },
      },
      {
        onSuccess: () => {
          setSubject('');
          setDescription('');
          setMessage(txt(lang, 'وصل بلاغك إلى فريق الدعم.', 'Your message was sent to support.'));
          void queryClient.invalidateQueries({ queryKey: getListSupportTicketsQueryKey() });
        },
        onError: () => setMessage(txt(lang, 'تعذر إرسال البلاغ. أعد المحاولة.', 'Could not send the message. Try again.')),
      },
    );
  };

  return (
    <ScreenFrame
      title={txt(lang, 'الدعم والمساعدة', 'Help and support')}
      subtitle={txt(lang, 'أرسل استفسارك أو بلاغك، وتابع حالته من هنا.', 'Send a question or report and follow its status here.')}
    >
      {riderQuery.isLoading || ticketsQuery.isLoading ? (
        <StatusMessage title={txt(lang, 'جارٍ تحميل الدعم', 'Loading support')} />
      ) : riderQuery.isError || ticketsQuery.isError || !rider ? (
        <StatusMessage
          title={txt(lang, 'تعذر تحميل الدعم', 'Could not load support')}
          detail={txt(lang, 'تحقق من اتصال الخدمة ثم أعد المحاولة.', 'Check the service connection and try again.')}
          onRetry={() => void ticketsQuery.refetch()}
        />
      ) : (
        <>
          <Panel style={{ gap: 13 }}>
            <AppText weight="bold" style={{ fontSize: 15 }}>{txt(lang, 'تواصل مع فريق Aman', 'Contact the Aman Taxi team')}</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              {CATEGORIES.map((item) => {
                const selected = item === category;
                return (
                  <Pressable
                    key={item}
                    testID={`button-support-category-${item}`}
                    onPress={() => setCategory(item)}
                    style={{ paddingHorizontal: 11, paddingVertical: 8, borderRadius: 99, backgroundColor: selected ? colors.primary : colors.muted }}
                  >
                    <AppText weight="semibold" color={selected ? colors.primaryForeground : colors.foreground} style={{ fontSize: 10 }}>
                      {categoryName(item, lang)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppInput
              label={txt(lang, 'عنوان البلاغ', 'Subject')}
              value={subject}
              onChangeText={setSubject}
              maxLength={160}
              placeholder={txt(lang, 'اكتب عنواناً مختصراً', 'A short subject')}
              testID="input-support-subject"
            />
            <AppInput
              label={txt(lang, 'التفاصيل', 'Details')}
              value={description}
              onChangeText={setDescription}
              maxLength={2000}
              multiline
              placeholder={txt(lang, 'اشرح ما الذي تحتاج إلى مساعدة بشأنه', 'Tell us what you need help with')}
              testID="input-support-description"
            />
            <ActionButton
              label={txt(lang, 'إرسال إلى الدعم', 'Send to support')}
              icon="send-outline"
              loading={createTicketMutation.isPending}
              onPress={submitTicket}
              testID="button-send-support"
            />
            {message ? <AppText color={createTicketMutation.isError ? colors.destructive : colors.success} style={{ fontSize: 12 }}>{message}</AppText> : null}
          </Panel>

          <Panel style={{ gap: 12 }}>
            <AppText weight="bold" style={{ fontSize: 15 }}>{txt(lang, 'بلاغاتي السابقة', 'Your support requests')}</AppText>
            {tickets.length ? tickets.map((ticket) => (
              <View key={ticket.id} style={{ gap: 6, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <AppText weight="semibold" style={{ flex: 1, fontSize: 13 }}>{ticket.subject}</AppText>
                  <Pill
                    label={ticket.status === 'resolved'
                      ? txt(lang, 'تم الحل', 'Resolved')
                      : ticket.status === 'in_progress'
                        ? txt(lang, 'قيد المتابعة', 'In progress')
                        : txt(lang, 'مفتوح', 'Open')}
                    tone={ticket.status === 'resolved' ? 'success' : 'warning'}
                  />
                </View>
                <AppText color={colors.mutedForeground} style={{ fontSize: 11 }}>{ticket.description}</AppText>
                <AppText color={colors.mutedForeground} style={{ fontSize: 10 }}>{formatDate(ticket.createdAt, lang)}</AppText>
              </View>
            )) : (
              <View style={{ alignItems: 'center', gap: 7, paddingVertical: 15 }}>
                <Ionicons name="chatbubble-ellipses-outline" size={23} color={colors.mutedForeground} />
                <AppText color={colors.mutedForeground} style={{ fontSize: 12 }}>{txt(lang, 'لا توجد بلاغات سابقة.', 'No previous support requests.')}</AppText>
              </View>
            )}
          </Panel>
        </>
      )}
    </ScreenFrame>
  );
}
