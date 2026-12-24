import AsyncStorage from '@react-native-async-storage/async-storage';
import { useListRiders } from '@workspace/api-client-react';
import type { Rider } from '@workspace/api-client-react';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Locale } from '@/constants/ride';

const LANGUAGE_KEY = 'Aman Taxi-rider-language-v1';
const TRIP_UPDATES_KEY = 'Aman Taxi-rider-trip-updates-v1';

type AppContextValue = {
  lang: Locale;
  setLang: (locale: Locale) => void;
  tripUpdates: boolean;
  setTripUpdates: (enabled: boolean) => void;
  riderQuery: ReturnType<typeof useListRiders>;
  rider: Rider | undefined;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Locale>('ar');
  const [tripUpdates, setTripUpdatesState] = useState(true);
  const riderQuery = useListRiders(undefined, {
    query: { staleTime: 30_000, retry: 2 },
  });

  useEffect(() => {
    let mounted = true;
    void AsyncStorage.multiGet([LANGUAGE_KEY, TRIP_UPDATES_KEY])
      .then((entries) => {
        if (!mounted) return;
        const preferences = Object.fromEntries(entries);
        if (preferences[LANGUAGE_KEY] === 'en') setLangState('en');
        if (preferences[TRIP_UPDATES_KEY] === 'false') setTripUpdatesState(false);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const setLang = (locale: Locale) => {
    setLangState(locale);
    void AsyncStorage.setItem(LANGUAGE_KEY, locale).catch(() => undefined);
  };

  const setTripUpdates = (enabled: boolean) => {
    setTripUpdatesState(enabled);
    void AsyncStorage.setItem(TRIP_UPDATES_KEY, String(enabled)).catch(() => undefined);
  };

  const value = useMemo(
    () => ({
      lang,
      setLang,
      tripUpdates,
      setTripUpdates,
      riderQuery,
      rider: riderQuery.data?.[0],
    }),
    [lang, tripUpdates, riderQuery],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
