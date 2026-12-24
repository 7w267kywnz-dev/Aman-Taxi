import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import {
  ArrowLeft, ArrowRight, BadgeCheck, Banknote, CarFront, Check, CheckCircle2,
  CircleHelp, Clock3, CreditCard, Download, Home, Languages, MapPin, Navigation,
  Plus, Search, Settings2, ShieldCheck, Sparkles, Star, TicketPercent,
  Users, Wallet, X, Zap,
} from 'lucide-react';

const queryClient = new QueryClient();
const pathRole = typeof window !== 'undefined'
  ? (window.location.pathname.startsWith('/admin')
      ? 'admin'
      : window.location.pathname.startsWith('/driver')
        ? 'driver'
        : window.location.pathname.startsWith('/rider')
          ? 'rider'
          : undefined)
  : undefined;

const APP_ROLE = (pathRole || import.meta.env.VITE_APP_ROLE || 'rider') as Role;
type Lang = 'ar' | 'en';
type Role = 'rider' | 'driver' | 'admin';
type RideStatus = 'waiting' | 'accepted' | 'arrived' | 'started' | 'completed' | 'cancelled' | 'declined';
type Driver = {
  id: string; name: string; phone: string; rating: number; availability: 'online' | 'offline';
  verificationStatus: 'pending' | 'approved' | 'rejected'; rejectionReason?: string;
  vehicleType: string; vehicleColor: string; plate: string; walletBalance: number; completedTrips: number;
};
type Ride = {
  id: string; passengerId: string; driverId?: string; pickup: string; destination: string;
  category: string; estimatedFare: number; paymentMethod: 'cash' | 'sham'; status: RideStatus;
  createdAt: string; cancellationReason?: string; rating?: number; riderRating?: number; promo?: string;
};
type Promo = { code: string; discountType: 'percent' | 'fixed'; discountValue: number; expiresAt: string; maxUses: number; uses: number };
type Ticket = { id: string; subject: string; customerName: string; status: 'open' | 'resolved'; createdAt: string };
type State = {
  passenger: { id: string; name: string; phone: string; email: string; tripCount: number; cancellationCount: number; savedPlaces: string[] };
  drivers: Driver[]; rides: Ride[]; promos: Promo[]; tickets: Ticket[];
  pricing: { baseFare: number; pricePerKm: number; waitingPerMinute: number; categoryMultipliers: Record<string, number> };
  settings: { notifications: boolean; tripUpdates: boolean };
};
const seed: State = {
  passenger: { id: 'p1', name: 'ليان خوري', phone: '+963 944 218 630', email: 'layan.k@example.com', tripCount: 18, cancellationCount: 1, savedPlaces: ['البيت · الزراعة', 'الاوقاف ·  صليبة'] },
  drivers: [
    { id: 'd1', name: 'سامر العلي', phone: '+963 933 481 205', rating: 4.9, availability: 'offline', verificationStatus: 'approved', vehicleType: 'سيدان', vehicleColor: 'فضي', plate: 'سوريا ٤٢٨١', walletBalance: 186500, completedTrips: 246 },
    { id: 'd2', name: 'نور الدين حمود', phone: '+963 944 763 182', rating: 4.8, availability: 'online', verificationStatus: 'pending', vehicleType: 'سيدان', vehicleColor: 'أبيض', plate: 'سوريا ٧٣١٦', walletBalance: 72400, completedTrips: 83 },
    { id: 'd3', name: 'رنا المصري', phone: '+963 988 104 772', rating: 4.7, availability: 'offline', verificationStatus: 'pending', vehicleType: 'عائلية', vehicleColor: 'كحلي', plate: ' سوريا ١٩٥٣', walletBalance: 45900, completedTrips: 41 },
  ],
  rides: [
    { id: 'R-4821', passengerId: 'p1', driverId: 'd1', pickup: 'المزة · ساحة الهدى', destination: 'الحمرا · شارع العابد', category: 'rihla', estimatedFare: 28500, paymentMethod: 'cash', status: 'completed', createdAt: '2025-04-12T10:15:00', rating: 5 },
    { id: 'R-4817', passengerId: 'p1', pickup: 'المالكي · دوار كيوان', destination: 'باب توما · ساحة باب توما', category: 'comfort', estimatedFare: 34200, paymentMethod: 'sham', status: 'cancelled', createdAt: '2025-04-10T16:40:00', cancellationReason: 'تغيرت خطتي' },
  ],
  promos: [{ code: 'HAYA', discountType: 'percent', discountValue: 15, expiresAt: '2099-12-31', maxUses: 100, uses: 23 }],
  tickets: [{ id: 'T-104', subject: 'تعديل مسار الرحلة', customerName: 'ليان خوري', status: 'open', createdAt: '2025-04-12' }, { id: 'T-101', subject: 'سؤال عن الدفع', customerName: 'مجد الحسن', status: 'resolved', createdAt: '2025-04-09' }],
  pricing: { baseFare: 7000, pricePerKm: 3200, waitingPerMinute: 350, categoryMultipliers: { rihla: 1, comfort: 1.2, family: 1.45 } },
  settings: { notifications: true, tripUpdates: true },
};
const places = [' ·  ', 'دوار الازهري · دوار الزراعة ', 'الاميركان · دوار المحطة ', 'الزراعة · الكورنيش الجنوبي  ', 'اتستراد التربية · الكورنيش الغربي ', 'سوق التجار · جامعة اللاذقية', 'ساحة الشهداء', 'الشيخ ضاهر ·  شارع ميسلون'];
const readState = (): State => {
  try {
    const raw = localStorage.getItem('rihla-demo-v1');
    if (!raw) return seed;
    const parsed = JSON.parse(raw) as Partial<State>;
    return { ...seed, ...parsed, passenger: { ...seed.passenger, ...parsed.passenger }, pricing: { ...seed.pricing, ...parsed.pricing }, settings: { ...seed.settings, ...parsed.settings } };
  } catch { return seed; }
};
const txt = (lang: Lang, ar: string, en: string) => lang === 'ar' ? ar : en;
const money = (value: number, lang: Lang = 'ar') => `${new Intl.NumberFormat(lang === 'ar' ? 'ar-SY' : 'en-US').format(value)} ${lang === 'ar' ? 'ل.س' : 'SYP'}`;
const dateLabel = (value: string, lang: Lang) => new Date(value).toLocaleDateString(lang === 'ar' ? 'ar-SY' : 'en-GB', { day: 'numeric', month: 'short' });
const statusMeta = (status: RideStatus, lang: Lang) => {
  const map: Record<RideStatus, [string, string]> = {
    waiting: ['بانتظار سائق', 'Finding a driver'], accepted: ['تم العثور على سائق', 'Driver assigned'],
    arrived: ['السائق وصل', 'Driver arrived'], started: ['الرحلة جارية', 'On the way'],
    completed: ['مكتملة', 'Completed'], cancelled: ['ملغاة', 'Cancelled'], declined: ['لم تُقبل', 'Declined'],
  };
  return map[status][lang === 'ar' ? 0 : 1];
};

function App() {
  const [state, setState] = useState<State>(readState);
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('rihla-lang') as Lang) || 'ar');
  const [toast, setToast] = useState('');
  const [loc] = useLocation();
  useEffect(() => { localStorage.setItem('rihla-demo-v1', JSON.stringify(state)); }, [state]);
  useEffect(() => { localStorage.setItem('rihla-lang', lang); document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  useEffect(() => { if (toast) { const timer = window.setTimeout(() => setToast(''), 2800); return () => window.clearTimeout(timer); } return undefined; }, [toast]);
  const patch = (fn: (current: State) => State) => setState(current => fn(current));
  const notify = (message: string) => setToast(message);
  const activeRide = state.rides.find(r => r.passengerId === state.passenger.id && ['waiting', 'accepted', 'arrived', 'started'].includes(r.status));
  const driver = state.drivers.find(d => d.id === 'd1')!;
  const activeNav = loc === '/' ? '/onboarding' : loc;
  const navItems: [string, string, string][] =
  APP_ROLE === 'driver'
    ? [['/driver', 'السائق', 'Driver']]
    : [['/rider', 'الراكب', 'Rider']];
  return <div className="app-shell" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <header className="topbar">
      <Link href="/onboarding" className="brand" data-testid="link-rihla-home"><span className="brand-mark"><Navigation size={19} strokeWidth={2.6}/></span><span>امان</span></Link>
      <nav className="top-links" aria-label={txt(lang, 'التنقل الرئيسي', 'Main navigation')}>
        {navItems.map(([href, ar, en]) => <Link key={href} href={href} data-testid={`nav-${href.slice(1)}`} className={`top-link ${activeNav === href ? 'active' : ''}`}>{txt(lang, ar, en)}</Link>)}
        <Link href="/settings" data-testid="nav-settings" className={`top-link ${activeNav === '/settings' ? 'active' : ''}`}><Settings2 size={14}/></Link>
        <button className="lang-button" data-testid="button-language" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label="Toggle language"><Languages size={14}/> {lang === 'ar' ? 'EN' : 'عربي'}</button>
      </nav>
    </header>
    <ErrorBoundary resetKey={loc}>
      <Switch>
        <Route path="/" component={HomeRedirect} />
        <Route path="/onboarding"><Onboarding lang={lang}/></Route>
        <Route path="/rider"><Rider lang={lang} state={state} patch={patch} notify={notify} activeRide={activeRide}/></Route>
        <Route path="/driver"><DriverDesk lang={lang} state={state} patch={patch} notify={notify} driver={driver}/></Route>
        <Route path="/admin"><Admin lang={lang} state={state} patch={patch} notify={notify}/></Route>
        <Route path="/settings"><SettingsPage lang={lang} state={state} patch={patch} notify={notify}/></Route>
        
      </Switch>
    </ErrorBoundary>
    {toast && <div className="toast-note" role="status" data-testid="status-toast">{toast}</div>}
  </div>;
}

function PageHead({ eyebrow, title, subtitle, right }: {eyebrow: string; title: string; subtitle: string; right?: ReactNode}) {
  return <div className="page-head fade-up"><div><div className="eyebrow">{eyebrow}</div><h1 className="page-title">{title}</h1><p className="page-subtitle">{subtitle}</p></div>{right}</div>;
}

function RouteIllustration() {
  return (
    <div
      className="route-art"
      aria-label="خريطة مدينة اللاذقية"
      data-testid="illustration"
      style={{ overflow: 'hidden', borderRadius: 18, minHeight: 280, border: '1px solid rgba(255,255,255,0.16)' }}
    >
      <iframe
        title="خريطة اللاذقية"
        src="https://www.openstreetmap.org/export/embed.html?bbox=35.735%2C35.485%2C35.845%2C35.565&layer=mapnik&marker=35.5317%2C35.7901"
        style={{ width: '100%', height: '100%', minHeight: 280, border: 0 }}
        loading="lazy"
      />
    </div>
  );
}
function Onboarding({lang}: {lang: Lang}) {
  const [, setLoc] = useLocation();
  const [stage, setStage] = useState<'splash' | 'credentials' | 'otp'>('splash');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (stage !== 'splash') return;
    const timer = window.setTimeout(() => setStage('credentials'), 2200);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 9) {
      setAuthMsg(txt(lang, 'يرجى إدخال رقم هاتف صحيح (9 أرقام على الأقل).', 'Please enter a valid phone number (at least 9 digits).'));
      return;
    }
    if (password.trim().length < 4) {
      setAuthMsg(txt(lang, 'يرجى إدخال كلمة السر (4 خانات على الأقل).', 'Please enter a password (at least 4 characters).'));
      return;
    }
    setBusy(true);
    setAuthMsg('');
    window.setTimeout(() => {
      setBusy(false);
      setStage('otp');
      setAuthMsg(txt(lang, 'تم إرسال كود التحقق إلى رقمك (للتجربة أدخل 1234).', 'Verification code sent to your number (use 1234 for demo).'));
    }, 500);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length < 4) {
      setAuthMsg(txt(lang, 'يرجى إدخال رمز التحقق المكوّن من 4 أرقام.', 'Please enter the 4-digit verification code.'));
      return;
    }
    setBusy(true);
    setAuthMsg('');
    window.setTimeout(() => {
      localStorage.setItem('Aman Taxi-auth-phone', phone.trim());
      setBusy(false);
     setLoc(APP_ROLE === 'driver' ? '/driver' : '/rider');
    }, 500);
  };

  if (stage === 'splash') {
    return (
      <main className="main-wrap" style={{minHeight: 'calc(100vh - 90px)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div
          className="fade-up"
          onClick={() => setStage('credentials')}
          style={{width: '100%', maxWidth: 440, padding: '48px 28px', borderRadius: 28, background: 'linear-gradient(155deg, #1b4d3e 0%, #12332a 100%)', border: '1px solid rgba(239, 196, 106, 0.35)', boxShadow: '0 24px 60px rgba(18, 51, 42, 0.28)', textAlign: 'center', color: '#fff', cursor: 'pointer'}}
        >
          <div style={{width: 96, height: 96, margin: '0 auto 20px', borderRadius: 26, background: 'linear-gradient(135deg, #f3c969 0%, #d99f26 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 12px 30px rgba(239, 196, 106, 0.35)', color: '#12332a'}}>
            <CarFront size={48} strokeWidth={2.2} />
          </div>
          <h1 style={{fontSize: 32, fontWeight: 800, margin: '0 0 8px', letterSpacing: -0.5}}>{txt(lang, 'أمان تكسي', 'Aman Taxi')}</h1>
          <p style={{fontSize: 15, color: '#132711', margin: '0 0 28px'}}>{txt(lang, 'مشوارك الآمن والأسرع في مدينتك', 'Your safe and fast ride in the city')}</p>
          <button type="button" className="btn sun" onClick={(e) => {e.stopPropagation(); setStage('credentials');}} style={{width: '100%', justifyContent: 'center', border: 'none', cursor: 'pointer', fontSize: 15, padding: '12px 18px'}}>
            {txt(lang, 'ابدأ الآن', 'Get Started')}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="main-wrap" style={{minHeight: 'calc(100vh - 90px)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <section className="fade-up" style={{width: '100%', maxWidth: 440, padding: '32px 26px', borderRadius: 24, background: 'linear-gradient(155deg, #1b4d3e 0%, #12332a 100%)', border: '1px solid rgba(255, 255, 255, 0.16)', boxShadow: '0 22px 50px rgba(18, 51, 42, 0.24)', color: '#fff'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22}}>
          <div style={{width: 48, height: 48, borderRadius: 14, background: '#efc46a', color: '#12332a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
            <CarFront size={26} />
          </div>
          <div>
            <div style={{fontWeight: 800, fontSize: 20}}>{txt(lang, 'أمان تكسي', 'Aman Taxi')}</div>
            <div style={{fontSize: 13, color: '#132711'}}>
              {stage === 'credentials' ? txt(lang, 'تسجيل الدخول برقم الهاتف وكلمة السر', 'Sign in with phone & password') : txt(lang, 'أدخل رمز التحقق المرسل إلى هاتفك', 'Enter the verification code sent to your phone')}
            </div>
          </div>
        </div>

        {stage === 'credentials' ? (
          <form onSubmit={handleSendOtp} style={{display: 'flex', flexDirection: 'column', gap: 14}}>
            <div>
              <label style={{display: 'block', fontSize: 13, marginBottom: 6, color: '#132711'}}>{txt(lang, 'رقم الهاتف', 'Phone Number')}</label>
              <div style={{display: 'flex', gap: 8, direction: 'ltr'}}>
                <span style={{display: 'inline-flex', alignItems: 'center', padding: '0 12px', borderRadius: 12, background: 'rgba(255,255,255,0.16)', color: '#fff', fontWeight: 600, fontSize: 14}}>+963</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9XX XXX XXX" data-testid="input-phone" style={{flex: 1, padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.96)', color: '#18362e', fontSize: 15, outline: 'none'}} />
              </div>
            </div>
            <div>
              <label style={{display: 'block', fontSize: 13, marginBottom: 6, color: '#132711'}}>{txt(lang, 'كلمة السر', 'Password')}</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={txt(lang, 'أدخل كلمة السر', 'Enter your password')} data-testid="input-password" style={{width: '100%', padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.96)', color: '#18362e', fontSize: 15, outline: 'none', boxSizing: 'border-box'}} />
            </div>
            <button type="submit" disabled={busy} className="btn sun" data-testid="button-send-otp" style={{width: '100%', justifyContent: 'center', border: 'none', cursor: 'pointer', padding: '13px 18px', fontSize: 15, marginTop: 4}}>
              {busy ? txt(lang, 'جاري إرسال الكود...', 'Sending code...') : txt(lang, 'إرسال رمز التحقق', 'Send Verification Code')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} style={{display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={{fontSize: 13, color: '#132711'}}>{txt(lang, `تم إرسال رمز مكوّن من 4 أرقام إلى الرقم ${phone}`, `A 4-digit code was sent to ${phone}`)}</div>
            <input type="text" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="1234" data-testid="input-otp" style={{width: '100%', padding: '13px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.96)', color: '#18362e', fontSize: 22, letterSpacing: 8, textAlign: 'center', fontWeight: 800, outline: 'none', direction: 'ltr', boxSizing: 'border-box'}} />
            <button type="submit" disabled={busy} className="btn sun" data-testid="button-verify-otp" style={{width: '100%', justifyContent: 'center', border: 'none', cursor: 'pointer', padding: '13px 18px', fontSize: 15}}>
              {busy ? txt(lang, 'جاري التحقق...', 'Verifying...') : txt(lang, 'تسجيل الدخول', 'Sign In')}
            </button>
            <button type="button" onClick={() => {setStage('credentials'); setOtp(''); setAuthMsg('');}} style={{padding: '10px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.28)', background: 'transparent', color: '#fff', cursor: 'pointer', fontSize: 13}}>
              {txt(lang, 'رجوع لتعديل الرقم أو كلمة السر', 'Back to edit phone or password')}
            </button>
          </form>
        )}

        {authMsg && <div style={{marginTop: 12, fontSize: 13, color: '#efc46a', fontWeight: 500, textAlign: 'center'}}>{authMsg}</div>}
      </section>
    </main>
  );
}

function Rider({lang,state,patch,notify,activeRide}:{lang:Lang;state:State;patch:(fn:(s:State)=>State)=>void;notify:(s:string)=>void;activeRide?:Ride}) {
  const [tab,setTab]=useState<'book'|'history'|'places'|'support'>('book');
  const [pickup,setPickup]=useState(' الكورنيش الجنوبي·  الزراعة');
  const [destination,setDestination]=useState('الكورنيش الجنوبي·  الزراعة');
  const [category,setCategory]=useState('rihla');
  const [payment,setPayment]=useState<'cash'|'sham'>('cash');
  const [promoInput,setPromoInput]=useState('');
  const [appliedPromo,setAppliedPromo]=useState<Promo|undefined>();
  const [newPlace,setNewPlace]=useState('');
  const [rating,setRating]=useState(0);
  const [invoiceId,setInvoiceId]=useState('');
  const [supportSubject,setSupportSubject]=useState('');
  const distance = Math.max(3.5, Math.abs(places.indexOf(pickup)-places.indexOf(destination))*1.8+5.2);
  const multiplier=state.pricing.categoryMultipliers[category] || 1;
  const baseFare=Math.round((state.pricing.baseFare+distance*state.pricing.pricePerKm)*multiplier);
  const fare=appliedPromo ? Math.max(0,Math.round(baseFare-(appliedPromo.discountType==='percent'?baseFare*appliedPromo.discountValue/100:appliedPromo.discountValue))) : baseFare;
  const history=state.rides.filter(r=>r.passengerId===state.passenger.id && !['waiting','accepted','arrived','started'].includes(r.status));
  const driver=activeRide?.driverId?state.drivers.find(d=>d.id===activeRide.driverId):undefined;
  const createRide=()=>{
    if(pickup===destination){notify(txt(lang,'اختر نقطتي انطلاق ووصول مختلفتين','Choose two different locations'));return;}
    if(state.passenger.cancellationCount>=3){notify(txt(lang,'تم إيقاف الحجز مؤقتاً بسبب الإلغاءات المتكررة','Booking paused after repeated cancellations'));return;}
    const ride:Ride={id:`R-${Math.floor(5000+Math.random()*4000)}`,passengerId:state.passenger.id,pickup,destination,category,estimatedFare:fare,paymentMethod:payment,status:'waiting',createdAt:new Date().toISOString(),promo:appliedPromo?.code};
    patch(s=>({...s,rides:[ride,...s.rides],promos:appliedPromo?s.promos.map(p=>p.code===appliedPromo.code?{...p,uses:p.uses+1}:p):s.promos}));
    setAppliedPromo(undefined);setPromoInput('');notify(txt(lang,'تم إرسال طلب المشوار إلى السائقين','Ride request sent to drivers'));
  };
  const cancelRide=()=>{
    const reason=window.prompt(txt(lang,'ما سبب إلغاء الرحلة؟','Why are you cancelling?'),txt(lang,'تغيرت خطتي','Plans changed'));
    if(!reason)return;
    patch(s=>({...s,passenger:{...s.passenger,cancellationCount:s.passenger.cancellationCount+1},rides:s.rides.map(r=>r.id===activeRide?.id?{...r,status:'cancelled',cancellationReason:reason}:r)}));
    notify(txt(lang,'تم إلغاء الرحلة','Ride cancelled'));
  };
  const applyPromo=()=>{
    const promo=state.promos.find(p=>p.code.toLowerCase()===promoInput.trim().toLowerCase()&&p.uses<p.maxUses&&new Date(p.expiresAt)>=new Date());
    if(!promo){setAppliedPromo(undefined);notify(txt(lang,'الرمز غير صالح أو انتهت صلاحيته','Code is invalid or expired'));return;}
    setAppliedPromo(promo);notify(txt(lang,`تم تطبيق ${promo.code}`,`${promo.code} applied`));
  };
  const rateDriver=(rideId:string,value:number)=>{patch(s=>({...s,rides:s.rides.map(r=>r.id===rideId?{...r,rating:value}:r)}));setRating(value);notify(txt(lang,'شكراً لمشاركة تقييمك','Thanks for sharing your rating'));};
  return <main className="main-wrap">
    <PageHead eyebrow={txt(lang,'مساحة الراكب','RIDER SPACE')} title={txt(lang,'إلى أين نذهب؟','Where to today?')} subtitle={txt(lang,'مشوارك، بتفاصيل واضحة من البداية.','Your ride, with the details clear from the start.')} right={<span className="badge"><MapPin size={12}/> الاذقية · تجريبي</span>}/>
    {state.passenger.cancellationCount>=2&&<div className="notice" data-testid="warning-cancellations">{txt(lang,`تنبيه: لديك ${state.passenger.cancellationCount} إلغاءات. قد يتوقف الحجز مؤقتاً بعد 3 إلغاءات.`,`Heads up: ${state.passenger.cancellationCount} cancellations. Booking may pause after 5.`)}</div>}
    <div className="tabs" role="tablist">
      {(['book','history','places','support'] as const).map(t=><button key={t} className={`tab ${tab===t?'active':''}`} onClick={()=>setTab(t)} data-testid={`tab-rider-${t}`}>{t==='book'?txt(lang,'حجز مشوار','Book a ride'):t==='history'?txt(lang,'رحلاتي','My trips'):t==='places'?txt(lang,'أماكني','Saved places'):txt(lang,'الدعم','Support')}</button>)}
    </div>
    {tab==='book'&&!activeRide&&<div className="grid two-col">
      <section className="surface card-pad">
        <h2 className="section-title">{txt(lang,'خطتك تبدأ هنا','Plan your ride')}</h2><p className="section-note">{txt(lang,'اختر موقعاً من الاذقية، والسعر يتحدث تلقائياً.','Choose a Damascus location; the estimate updates automatically.')}</p>
        <div className="field"><label htmlFor="pickup">{txt(lang,'نقطة الانطلاق','Pickup')}</label><div className="input-icon"><MapPin size={16}/><select id="pickup" value={pickup} onChange={e=>setPickup(e.target.value)} data-testid="select-pickup">{places.map(p=><option key={p}>{p}</option>)}</select></div></div>
        <div className="field"><label htmlFor="destination">{txt(lang,'إلى أين؟','Destination')}</label><div className="input-icon"><Navigation size={16}/><select id="destination" value={destination} onChange={e=>setDestination(e.target.value)} data-testid="select-destination">{places.map(p=><option key={p}>{p}</option>)}</select></div></div>
        <div className="route-line"><div className="ride-line"><div className="timeline"><b/><i/><b style={{background:'#d97860'}}/></div><div><div className="location-text">{pickup}</div><div className="location-sub" style={{marginBottom:15}}>{txt(lang,'نقطة الالتقاء','Pickup point')}</div><div className="location-text">{destination}</div><div className="location-sub">{txt(lang,`مسافة تقديرية ${distance.toFixed(1)} كم` ,`About ${distance.toFixed(1)} km`)}</div></div></div></div>
        <hr className="divider"/>
        <div className="section-title" style={{fontSize:14,marginBottom:12}}>{txt(lang,'اختر فئة الرحلة','Choose a ride')}</div>
        {[['rihla',txt(lang,'امان','Aman'),txt(lang,'مشوار يومي مريح','Everyday ride'),CarFront],['comfort',txt(lang,'راحة','Comfort'),txt(lang,'مساحة وهدوء أكثر','A little more room'),Sparkles],['family',txt(lang,'عائلية','Family'),txt(lang,'للمشاوير مع العائلة','Room for the family'),Users]].map(([key,name,desc,Icon])=>{
          const IconComponent=Icon as typeof CarFront;
          const itemFare=Math.round((state.pricing.baseFare+distance*state.pricing.pricePerKm)*(state.pricing.categoryMultipliers[key as string]||1));
          return <div key={key as string} className={`fare-option ${category===key?'selected':''}`} onClick={()=>setCategory(key as string)} onKeyDown={e=>e.key==='Enter'&&setCategory(key as string)} role="button" tabIndex={0} data-testid={`option-category-${key}`}>
            <div className="fare-name"><span className="fare-icon"><IconComponent size={17}/></span><span><strong>{name as string}</strong><small>{desc as string}</small></span></div><span className="fare-amount">{money(itemFare,lang)}</span>
          </div>;
        })}
        <div className="form-row" style={{alignItems:'end',marginTop:15}}>
          <div className="field" style={{margin:0}}><label>{txt(lang,'رمز الخصم','Promo code')}</label><input value={promoInput} onChange={e=>setPromoInput(e.target.value)} placeholder="HAYA" data-testid="input-promo"/></div>
          <button className="btn secondary" onClick={applyPromo} data-testid="button-apply-promo"><TicketPercent size={15}/>{txt(lang,'تطبيق الرمز','Apply code')}</button>
        </div>
        {appliedPromo&&<p className="location-sub" style={{color:'#478263'}} data-testid="text-promo-applied">{txt(lang,`الخصم ${appliedPromo.discountValue}${appliedPromo.discountType==='percent'?'%':' ل.س'} مطبق`,`Discount applied: ${appliedPromo.discountValue}${appliedPromo.discountType==='percent'?'%':' SYP'}`)}</p>}
      </section>
      <div className="grid">
        <RouteIllustration/>
        <section className="surface card-pad">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><h2 className="section-title">{txt(lang,'ملخص المشوار','Ride summary')}</h2><span className="badge"><Clock3 size={12}/> {txt(lang,'١٢–١٨ دقيقة','12–18 min')}</span></div>
          <div style={{fontSize:32,fontWeight:800,letterSpacing:'-.05em',margin:'14px 0 2px'}} data-testid="text-fare-estimate">{money(fare,lang)}</div><div className="location-sub">{txt(lang,'سعر تقديري · قد يتغير وقت الانتظار','Estimated fare · waiting may affect the final fare')}</div>
          <hr className="divider"/>
          <div className="section-title" style={{fontSize:13,marginBottom:9}}>{txt(lang,'طريقة الدفع','Payment method')}</div>
          <div className="form-row">
            <button className={`fare-option ${payment==='cash'?'selected':''}`} onClick={()=>setPayment('cash')} data-testid="button-payment-cash"><span className="fare-name"><Banknote size={17}/><strong>{txt(lang,'نقداً','Cash')}</strong></span>{payment==='cash'&&<Check size={15}/>}</button>
            <button className={`fare-option ${payment==='sham'?'selected':''}`} onClick={()=>setPayment('sham')} data-testid="button-payment-sham"><span className="fare-name"><CreditCard size={17}/><strong>Sham Cash</strong></span>{payment==='sham'&&<Check size={15}/>}</button>
          </div>
          <button className="btn" style={{width:'100%',marginTop:5}} onClick={createRide} data-testid="button-request-ride"><Navigation size={15}/>{txt(lang,'اطلب مشواراً','Request a ride')} · {money(fare,lang)}</button>
          <p className="location-sub" style={{textAlign:'center',marginTop:10}}>{txt(lang,'الدفع غير متصل في هذه النسخة التجريبية','Payment is not processed in this demo')}</p>
        </section>
      </div>
    </div>}
    {tab==='book'&&activeRide&&<div className="grid two-col">
      <section className="surface card-pad">
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}><div><div className="eyebrow">{txt(lang,'رحلتك الآن','YOUR RIDE')}</div><h2 className="section-title" style={{fontSize:22}}>{statusMeta(activeRide.status,lang)}</h2></div><span className={`badge ${activeRide.status==='waiting'?'warn':''}`} data-testid="status-ride">{statusMeta(activeRide.status,lang)}</span></div>
        <p className="section-note" data-testid="text-ride-id">{txt(lang,'رقم الرحلة','Ride ID')} · {activeRide.id}</p>
        <div className="ride-line"><div className="timeline"><b/><i/><b style={{background:'#d97860'}}/></div><div><div className="location-text">{activeRide.pickup}</div><div className="location-sub" style={{marginBottom:17}}>{txt(lang,'نقطة الانطلاق','Pickup')}</div><div className="location-text">{activeRide.destination}</div><div className="location-sub">{txt(lang,'الوجهة','Destination')}</div></div></div>
        <hr className="divider"/>
        {driver?<div className="person" data-testid="card-driver-summary"><div className="initials">{driver.name.slice(0,1)}</div><div style={{flex:1}}><strong>{driver.name}</strong><small>{driver.vehicleColor} {driver.vehicleType} · {driver.plate}</small></div><span className="badge"><Star size={11} fill="currentColor"/> {driver.rating}</span></div>:<div className="notice">{txt(lang,'نبحث عن سائق قريب. ستظهر التفاصيل هنا عند القبول.','Finding a nearby driver. Their details will appear here when accepted.')}</div>}
        <div className="grid two-col" style={{gridTemplateColumns:'1fr 1fr',marginTop:17}}><div><div className="location-sub">{txt(lang,'الأجرة التقديرية','Estimated fare')}</div><strong data-testid="text-active-fare">{money(activeRide.estimatedFare,lang)}</strong></div><div><div className="location-sub">{txt(lang,'طريقة الدفع','Payment')}</div><strong>{activeRide.paymentMethod==='cash'?txt(lang,'نقداً','Cash'):'Sham Cash'}</strong></div></div>
        {activeRide.status==='waiting'&&<button className="btn danger" style={{marginTop:20}} onClick={cancelRide} data-testid="button-cancel-ride"><X size={15}/>{txt(lang,'إلغاء الرحلة','Cancel ride')}</button>}
        {activeRide.status==='completed'&&<div><p className="section-note">{txt(lang,'اكتملت رحلتك. أضف تقييماً للسائق.','Your ride is complete. Leave a driver rating.')}</p><Rating onRate={n=>rateDriver(activeRide.id,n)} value={activeRide.rating||rating} testId="rating-driver"/></div>}
      </section><RouteIllustration/>
    </div>}
    {tab==='history'&&<section className="surface card-pad"><h2 className="section-title">{txt(lang,'رحلاتك السابقة','Past rides')}</h2><p className="section-note">{txt(lang,'كل تفاصيل رحلاتك في مكان واحد.','Your ride details, all in one place.')}</p>
      {history.length?history.map(r=><div key={r.id} data-testid={`row-ride-${r.id}`}><div className="settings-row"><div className="person"><div className="initials"><CarFront size={16}/></div><div><strong>{r.pickup} ← {r.destination}</strong><small>{r.id} · {dateLabel(r.createdAt,lang)}{r.cancellationReason?` · ${r.cancellationReason}`:''}</small></div></div><div style={{textAlign:'end'}}><strong>{money(r.estimatedFare,lang)}</strong><div style={{marginTop:5}}><span className={`badge ${r.status==='completed'?'':'coral'}`}>{statusMeta(r.status,lang)}</span></div>{r.status==='completed'&&<button className="btn ghost small" style={{marginTop:7}} onClick={()=>setInvoiceId(invoiceId===r.id?'':r.id)} data-testid={`button-invoice-${r.id}`}>{txt(lang,invoiceId===r.id?'إخفاء الفاتورة':'تفاصيل الفاتورة',invoiceId===r.id?'Hide invoice':'View invoice')}</button>}</div></div>
        {r.status==='completed'&&invoiceId===r.id&&<div className="surface card-pad" style={{margin:'0 0 13px 44px',background:'#fbf8ef'}} data-testid={`card-invoice-${r.id}`}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><strong>{txt(lang,'إيصال الرحلة','Ride receipt')}</strong><span className="badge">{r.id}</span></div><hr className="divider"/><div className="settings-row"><span>{txt(lang,'المسار','Route')}</span><strong>{r.pickup} ← {r.destination}</strong></div><div className="settings-row"><span>{txt(lang,'الفئة','Category')}</span><strong>{r.category}</strong></div><div className="settings-row"><span>{txt(lang,'الدفع','Payment')}</span><strong>{r.paymentMethod==='cash'?txt(lang,'نقداً','Cash'):'Sham Cash'}</strong></div><div className="settings-row"><span>{txt(lang,'الإجمالي','Total')}</span><strong>{money(r.estimatedFare,lang)}</strong></div>{state.drivers.find(d=>d.id===r.driverId)&&<div className="settings-row"><span>{txt(lang,'السائق','Driver')}</span><strong>{state.drivers.find(d=>d.id===r.driverId)?.name}</strong></div>}</div>}
        {r.status==='completed'&&!r.rating&&<div style={{marginInlineStart:44,marginBottom:8}}><span className="location-sub">{txt(lang,'قيّم السائق','Rate your driver')}</span><Rating onRate={n=>rateDriver(r.id,n)} value={0} testId={`rating-${r.id}`}/></div>}
      </div>):<Empty title={txt(lang,'لا توجد رحلات بعد','No rides yet')} copy={txt(lang,'ستظهر رحلاتك السابقة هنا بعد أول مشوار.','Your completed rides will appear here after your first trip.')} icon={<CarFront size={20}/>}/>}
    </section>}
    {tab==='places'&&<section className="surface card-pad"><h2 className="section-title">{txt(lang,'أماكنك المحفوظة','Saved places')}</h2><p className="section-note">{txt(lang,'اختصر وقت الحجز بأماكنك المعتادة.','Make booking quicker with your usual places.')}</p>
      <div className="form-row" style={{maxWidth:600}}><div className="field"><label>{txt(lang,'أضف مكاناً','Add a place')}</label><input value={newPlace} onChange={e=>setNewPlace(e.target.value)} placeholder={txt(lang,'مثال: النادي · كفرسوسة','e.g. Gym · Kafr Souseh')} data-testid="input-saved-place"/></div><button className="btn secondary" style={{alignSelf:'end',marginBottom:14}} onClick={()=>{if(!newPlace.trim())return;patch(s=>({...s,passenger:{...s.passenger,savedPlaces:[...s.passenger.savedPlaces,newPlace.trim()]}}));setNewPlace('');notify(txt(lang,'تم حفظ المكان','Place saved'));}} data-testid="button-add-place"><Plus size={15}/>{txt(lang,'حفظ المكان','Save place')}</button></div>
      {state.passenger.savedPlaces.map((p,i)=><div className="settings-row" key={`${p}-${i}`} data-testid={`row-saved-place-${i}`}><div className="person"><span className="fare-icon"><Home size={16}/></span><strong>{p}</strong></div><button className="btn ghost small" onClick={()=>{setPickup(p);setTab('book');notify(txt(lang,'تم اختيار نقطة الانطلاق','Pickup selected'));}} data-testid={`button-use-place-${i}`}>{txt(lang,'استخدم كنقطة انطلاق','Use as pickup')}</button><button className="btn ghost small" aria-label={txt(lang,'حذف المكان','Delete place')} onClick={()=>patch(s=>({...s,passenger:{...s.passenger,savedPlaces:s.passenger.savedPlaces.filter((_,index)=>index!==i)}}))} data-testid={`button-delete-place-${i}`}><X size={14}/></button></div>)}
    </section>}
    {tab==='support'&&<section className="surface card-pad"><h2 className="section-title">{txt(lang,'كيف نقدر نساعدك؟','How can we help?')}</h2><p className="section-note">{txt(lang,'أرسل طلباً إلى قائمة الدعم التجريبية. لا توجد محادثة مباشرة.','Send a request to the demo support queue. Live chat is not connected.')}</p>
      <div className="form-row" style={{maxWidth:700}}><div className="field"><label>{txt(lang,'موضوع الطلب','Request subject')}</label><input value={supportSubject} onChange={e=>setSupportSubject(e.target.value)} placeholder={txt(lang,'مثال: سؤال عن رحلة','e.g. Question about a ride')} data-testid="input-support-subject"/></div><button className="btn" style={{alignSelf:'end',marginBottom:14}} onClick={()=>{if(!supportSubject.trim())return;patch(s=>({...s,tickets:[{id:`T-${Math.floor(200+Math.random()*700)}`,subject:supportSubject.trim(),customerName:s.passenger.name,status:'open',createdAt:new Date().toISOString()},...s.tickets]}));setSupportSubject('');notify(txt(lang,'تم إرسال الطلب إلى قائمة الدعم','Request added to support queue'));}} data-testid="button-create-ticket"><Plus size={15}/>{txt(lang,'إرسال طلب','Send request')}</button></div>
      {state.tickets.filter(t=>t.customerName===state.passenger.name).map(t=><div className="settings-row" key={t.id} data-testid={`rider-ticket-${t.id}`}><div className="person"><span className="fare-icon"><CircleHelp size={16}/></span><div><strong>{t.subject}</strong><small>{t.id} · {dateLabel(t.createdAt,lang)}</small></div></div><span className={`badge ${t.status==='open'?'warn':''}`}>{t.status==='open'?txt(lang,'قيد المتابعة','In progress'):txt(lang,'تم الحل','Resolved')}</span></div>)}
      <div className="disclaimer" style={{marginTop:15}}>{txt(lang,'لا توجد رسائل مباشرة أو دردشة متصلة؛ يظهر الطلب لدى فريق العمليات فقط.','No direct messaging or chat is connected; the ticket is visible to operations only.')}</div>
    </section>}
    <div style={{marginTop:18}} className="disclaimer">{txt(lang,'واجهة تجريبية: لا يوجد تتبع GPS مباشر أو خرائط حية. المسار والمواقع توضيحية من الاذقية.','Demo interface: no live GPS or map integration. Route and Damascus locations are illustrative.')}</div>
  </main>;
}
function Rating({value,onRate,testId}:{value:number;onRate:(n:number)=>void;testId:string}) {
  return <div aria-label="Rating" data-testid={testId} style={{display:'flex',alignItems:'center',gap:1}}>{[1,2,3,4,5].map(n=><button key={n} className={`star-btn ${n<=value?'active':''}`} onClick={()=>onRate(n)} aria-label={`Rate ${n} stars`} data-testid={`${testId}-star-${n}`}><Star size={18} fill={n<=value?'currentColor':'none'}/></button>)}</div>;
}
function Empty({title,copy,icon}:{title:string;copy:string;icon:ReactNode}) { return <div className="empty" data-testid="state-empty"><div className="empty-mark">{icon}</div><h3>{title}</h3><p>{copy}</p></div>; }

function DriverDesk({lang,state,patch,notify,driver}:{lang:Lang;state:State;patch:(fn:(s:State)=>State)=>void;notify:(s:string)=>void;driver:Driver}) {
  const incoming=state.rides.find(r=>r.status==='waiting');
  const myRide=state.rides.find(r=>r.driverId===driver.id&&['accepted','arrived','started'].includes(r.status));
  const finished=state.rides.filter(r=>r.driverId===driver.id&&r.status==='completed');
  const earning=finished.reduce((sum,r)=>sum+r.estimatedFare,0);
  const setAvailability=(availability:'online'|'offline')=>{
    if(driver.verificationStatus!=='approved'){notify(txt(lang,'يجب اعتماد الحساب قبل الاتصال','Your account must be approved before going online'));return;}
    patch(s=>({...s,drivers:s.drivers.map(d=>d.id===driver.id?{...d,availability}:d)}));
    notify(availability==='online'?txt(lang,'أنت متصل وجاهز للطلبات','You are online and ready'):txt(lang,'أصبحت غير متصل','You are now offline'));
  };
  const progress=(status:RideStatus)=>{
    if(!myRide)return;
    patch(s=>({...s,rides:s.rides.map(r=>r.id===myRide.id?{...r,status}:r),drivers:s.drivers.map(d=>d.id===driver.id&&status==='completed'?{...d,completedTrips:d.completedTrips+1,walletBalance:d.walletBalance+Math.round(myRide.estimatedFare*.8)}:d)}));
    notify(status==='completed'?txt(lang,'تم إنهاء الرحلة وتحديث الرصيد','Trip ended and balance updated'):txt(lang,'تم تحديث حالة الرحلة','Ride status updated'));
  };
  const accept=()=>{
    if(!driver||driver.availability!=='online'){notify(txt(lang,'اتصل أولاً لتتمكن من قبول الطلب','Go online to accept a request'));return;}
    if(!incoming)return;
    patch(s=>({...s,rides:s.rides.map(r=>r.id===incoming.id?{...r,status:'accepted',driverId:driver.id}:r)}));
    notify(txt(lang,'تم قبول الرحلة','Ride accepted'));
  };
  const decline=()=>{
    if(!incoming)return;
    patch(s=>({...s,rides:s.rides.map(r=>r.id===incoming.id?{...r,status:'declined'}:r)}));
    notify(txt(lang,'تم تخطي الطلب','Request declined'));
  };
  const [tab,setTab]=useState<'work'|'history'>('work');
  return <main className="main-wrap">
    <PageHead eyebrow={txt(lang,'مساحة السائق','DRIVER DESK')} title={txt(lang,`أهلاً ${driver.name.split(' ')[0]}` ,`Good to see you, ${driver.name.split(' ')[0]}`)} subtitle={txt(lang,'الطلبات ورصيدك اليومي في مكان واحد.','Requests and your daily earnings, in one place.')} right={<span className={`badge ${driver.availability==='online'?'':'dark'}`} data-testid="status-driver-availability"><span style={{width:7,height:7,borderRadius:'50%',background:driver.availability==='online'?'#4e9a73':'#9aa69b'}}/> {driver.availability==='online'?txt(lang,'متصل','Online'):txt(lang,'غير متصل','Offline')}</span>}/>
    <div className="grid three-col" style={{marginBottom:19}}>
      <div className="surface metric"><div className="metric-label">{txt(lang,'الرصيد المتاح','Wallet balance')}</div><div className="metric-value" data-testid="text-driver-balance">{money(driver.walletBalance,lang)}</div><div className="metric-foot"><Wallet size={12} style={{verticalAlign:'middle'}}/> {txt(lang,'رصيد تجريبي','Demo balance')}</div></div>
      <div className="surface metric"><div className="metric-label">{txt(lang,'رحلات مكتملة','Completed trips')}</div><div className="metric-value" data-testid="text-driver-trips">{driver.completedTrips}</div><div className="metric-foot">{txt(lang,'تقييم الركاب','Rider rating')} · <Star size={12} fill="currentColor" style={{verticalAlign:'middle'}}/> {driver.rating}</div></div>
      <div className="surface metric"><div className="metric-label">{txt(lang,'أرباحك من العرض','Demo earnings')}</div><div className="metric-value" data-testid="text-driver-earnings">{money(earning,lang)}</div><div className="metric-foot">{txt(lang,'من سجل الرحلات المعروض','From trips shown here')}</div></div>
    </div>
    <div className="tabs"><button className={`tab ${tab==='work'?'active':''}`} onClick={()=>setTab('work')} data-testid="tab-driver-work">{txt(lang,'المشاوير','Requests')}</button><button className={`tab ${tab==='history'?'active':''}`} onClick={()=>setTab('history')} data-testid="tab-driver-history">{txt(lang,'سجل الرحلات','Trip history')}</button></div>
    {tab==='work'&&<div className="grid two-col">
      <section className="surface card-pad">
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}><div><h2 className="section-title">{txt(lang,'حالة التوفر','Availability')}</h2><p className="section-note">{txt(lang,'أنت تتحكم متى تستقبل طلبات جديدة.','You decide when you are available for requests.')}</p></div><button className={`switch ${driver.availability==='online'?'on':''}`} aria-label={txt(lang,'تبديل التوفر','Toggle availability')} aria-pressed={driver.availability==='online'} onClick={()=>setAvailability(driver.availability==='online'?'offline':'online')} data-testid="toggle-driver-availability"/></div>
        <div className="disclaimer" style={{marginTop:7}}><BadgeCheck size={14} style={{verticalAlign:'middle',marginInlineEnd:5}}/> {txt(lang,`حالة التحقق: ${driver.verificationStatus==='approved'?'معتمد':'قيد المراجعة'}`,`Verification: ${driver.verificationStatus==='approved'?'Approved':'Pending review'}`)}. {txt(lang,'المستندات وحالتها تجريبية فقط.','Documents and status are demo only.')}</div>
        <hr className="divider"/>
        <h2 className="section-title">{txt(lang,'الطلب التالي','Next request')}</h2>
        {myRide?<div className="surface card-pad" style={{marginTop:14,background:'#f8f6eb'}}>
          <span className="badge warn" data-testid="status-current-trip">{statusMeta(myRide.status,lang)}</span><div className="location-sub" style={{marginTop:12}}>{myRide.id}</div>
          <div className="ride-line" style={{marginTop:12}}><div className="timeline"><b/><i/><b style={{background:'#d97860'}}/></div><div><div className="location-text">{myRide.pickup}</div><div className="location-sub" style={{marginBottom:14}}>{txt(lang,'الانطلاق','Pickup')}</div><div className="location-text">{myRide.destination}</div><div className="location-sub">{txt(lang,'الوجهة','Destination')}</div></div></div>
          <hr className="divider"/><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><strong>{money(myRide.estimatedFare,lang)}</strong><span className="badge">{myRide.paymentMethod==='cash'?txt(lang,'نقداً','Cash'):'Sham Cash'}</span></div>
          {myRide.status==='accepted'&&<button className="btn" style={{width:'100%',marginTop:15}} onClick={()=>progress('arrived')} data-testid="button-driver-arrived"><MapPin size={15}/>{txt(lang,'وصلت إلى الراكب','Mark arrived')}</button>}
          {myRide.status==='arrived'&&<button className="btn" style={{width:'100%',marginTop:15}} onClick={()=>progress('started')} data-testid="button-driver-start"><ArrowRight size={15}/>{txt(lang,'ابدأ الرحلة','Start trip')}</button>}
          {myRide.status==='started'&&<button className="btn sun" style={{width:'100%',marginTop:15}} onClick={()=>progress('completed')} data-testid="button-driver-end"><CheckCircle2 size={15}/>{txt(lang,'إنهاء الرحلة','End trip')}</button>}
        </div>:incoming?<div className="surface card-pad" style={{marginTop:14,background:'#f8f6eb'}} data-testid={`card-incoming-${incoming.id}`}>
          <div style={{display:'flex',justifyContent:'space-between',gap:10}}><div><span className="badge warn"><Zap size={12}/>{txt(lang,'طلب جديد','New request')}</span><h3 style={{fontSize:17,margin:'12px 0 4px'}}>{incoming.pickup} ← {incoming.destination}</h3><div className="location-sub">{incoming.category} · {txt(lang,'رحلة تقديرية','Estimated trip')}</div></div><strong style={{whiteSpace:'nowrap'}}>{money(incoming.estimatedFare,lang)}</strong></div>
          <div className="location-sub" style={{marginTop:12}}>{txt(lang,'الراكب','Rider')} · {state.passenger.name} · {incoming.id}</div>
          <div className="form-row" style={{marginTop:17}}><button className="btn" onClick={accept} data-testid="button-accept-ride"><Check size={15}/>{txt(lang,'قبول الطلب','Accept')}</button><button className="btn ghost" onClick={decline} data-testid="button-decline-ride"><X size={15}/>{txt(lang,'تخطي','Decline')}</button></div>
          {driver.availability!=='online'&&<p className="location-sub" style={{marginTop:10}}>{txt(lang,'اتصل أولاً لقبول هذا الطلب.','Go online to accept this request.')}</p>}
        </div>:<Empty title={txt(lang,'لا توجد طلبات جديدة','No new requests')} copy={txt(lang,'سيظهر الطلب هنا عندما يحجز راكب مشواراً.','A rider request will appear here when one is booked.')} icon={<CarFront size={20}/>}/>}
      </section>
      <section className="surface card-pad"><h2 className="section-title">{txt(lang,'معلومات المركبة','Vehicle details')}</h2><p className="section-note">{txt(lang,'معلومات العرض المرتبطة بحساب السائق.','Demo vehicle details linked to this driver profile.')}</p>
        <div className="settings-row"><div className="person"><span className="fare-icon"><CarFront size={17}/></span><strong>{driver.vehicleColor} {driver.vehicleType}</strong></div><span className="badge">{driver.plate}</span></div>
        <div className="settings-row"><div><strong>{txt(lang,'التقييم','Rating')}</strong><p>{txt(lang,'من الركاب بعد الرحلة','From riders after trips')}</p></div><span className="badge"><Star size={12} fill="currentColor"/> {driver.rating}</span></div>
        <div className="settings-row"><div><strong>{txt(lang,'صافي السائق','Driver share')}</strong><p>{txt(lang,'عرض تقديري فقط · لا تسويات مالية','Estimate only · no financial settlement')}</p></div><strong>80%</strong></div>
        <div className="disclaimer" style={{marginTop:15}}><Wallet size={14} style={{verticalAlign:'middle',marginInlineEnd:5}}/>{txt(lang,'الرصيد المعروض بيانات تجريبية. السحب والتسوية غير متاحين.','Balance is demo data. Withdrawals and settlement are unavailable.')}</div>
      </section>
    </div>}
    {tab==='history'&&<section className="surface card-pad"><h2 className="section-title">{txt(lang,'رحلاتك الأخيرة','Recent trips')}</h2><p className="section-note">{txt(lang,'ملخص الرحلات المكتملة في هذا العرض.','Completed trip summaries in this demo.')}</p>
      {finished.length?finished.map(r=><div className="settings-row" key={r.id} data-testid={`row-driver-ride-${r.id}`}><div className="person"><span className="initials"><CarFront size={16}/></span><div><strong>{r.pickup} ← {r.destination}</strong><small>{r.id} · {dateLabel(r.createdAt,lang)} · {state.passenger.name}</small>{!r.riderRating&&<div style={{display:'flex',alignItems:'center',gap:5,marginTop:5}}><span className="location-sub">{txt(lang,'قيّم الراكب','Rate rider')}</span><Rating value={0} testId={`rating-rider-${r.id}`} onRate={n=>{patch(s=>({...s,rides:s.rides.map(item=>item.id===r.id?{...item,riderRating:n}:item)}));notify(txt(lang,'تم حفظ تقييم الراكب','Rider rating saved'));}}/></div>}</div></div><strong>{money(r.estimatedFare,lang)}</strong></div>):<Empty title={txt(lang,'لا توجد رحلات مكتملة','No completed trips')} copy={txt(lang,'ستظهر الرحلات التي تنهيها هنا.','Trips you complete will show up here.')} icon={<Clock3 size={20}/>}/>}
    </section>}
    <div style={{marginTop:18}} className="disclaimer">{txt(lang,'لا يوجد GPS مباشر أو دفع إلكتروني. كل الرحلات والأرباح هنا جزء من البيانات التجريبية المحلية.','No live GPS or electronic payments. Trips and earnings are part of local demo data.')}</div>
  </main>;
}

function Admin({lang,state,patch,notify}:{lang:Lang;state:State;patch:(fn:(s:State)=>State)=>void;notify:(s:string)=>void}) {
  const [tab,setTab]=useState<'overview'|'drivers'|'trips'|'pricing'|'support'|'riders'>('overview');
  const [query,setQuery]=useState('');
  const [driverFilter,setDriverFilter]=useState('all');
  const [newCode,setNewCode]=useState('');
  const [couponValue,setCouponValue]=useState('10');
  const [couponMax,setCouponMax]=useState('100');
  const [couponExpiry,setCouponExpiry]=useState('2099-12-31');
  const [couponType,setCouponType]=useState<'percent'|'fixed'>('percent');
  const [tripFilter,setTripFilter]=useState('all');
  const rides=state.rides;
  const openRides=rides.filter(r=>['waiting','accepted','arrived','started'].includes(r.status)).length;
  const tabs:[typeof tab,string,string][]=[['overview','نظرة عامة','Overview'],['drivers','السائقون','Drivers'],['trips','الرحلات','Trips'],['pricing','الأسعار والعروض','Pricing'],['support','الدعم','Support'],['riders','الركاب','Riders']];
  const searchDrivers=state.drivers.filter(d=>(d.name+d.phone+d.plate).toLowerCase().includes(query.toLowerCase())&&(driverFilter==='all'||d.verificationStatus===driverFilter));
  const verify=(id:string,action:'approved'|'rejected')=>{
    const reason=action==='rejected'?window.prompt(txt(lang,'سبب رفض التحقق (للعرض)','Reason for rejection (demo)'),txt(lang,'بيانات غير مكتملة','Incomplete information')):undefined;
    if(action==='rejected'&&!reason)return;
    patch(s=>({...s,drivers:s.drivers.map(d=>d.id===id?{...d,verificationStatus:action,rejectionReason:reason||undefined,availability:action==='rejected'?'offline':d.availability}:d)}));
    notify(action==='approved'?txt(lang,'تم اعتماد السائق','Driver approved'):txt(lang,'تم تسجيل سبب الرفض','Rejection reason saved'));
  };
  const updatePrice=(key:'baseFare'|'pricePerKm'|'waitingPerMinute',value:number)=>patch(s=>({...s,pricing:{...s.pricing,[key]:Math.max(0,value)}}));
  const updateMultiplier=(key:string,value:number)=>patch(s=>({...s,pricing:{...s.pricing,categoryMultipliers:{...s.pricing.categoryMultipliers,[key]:Math.max(.5,value)}}}));
  const addCoupon=()=>{
    if(!newCode.trim())return;
    if(state.promos.some(p=>p.code.toLowerCase()===newCode.trim().toLowerCase())){notify(txt(lang,'هذا الرمز موجود بالفعل','That code already exists'));return;}
    patch(s=>({...s,promos:[...s.promos,{code:newCode.trim().toUpperCase(),discountType:couponType,discountValue:Number(couponValue)||0,expiresAt:couponExpiry,maxUses:Math.max(1,Number(couponMax)||1),uses:0}]}));
    setNewCode('');notify(txt(lang,'تمت إضافة الرمز','Coupon added'));
  };
  const assign=(rideId:string,driverId:string)=>{
    if(!driverId)return;
    patch(s=>({...s,rides:s.rides.map(r=>r.id===rideId?{...r,driverId,status:'accepted'}:r),drivers:s.drivers.map(d=>d.id===driverId?{...d,availability:'online'}:d)}));
    notify(txt(lang,'تم إسناد الرحلة','Ride assigned'));
  };
  const toggleTicket=(id:string)=>patch(s=>({...s,tickets:s.tickets.map(t=>t.id===id?{...t,status:t.status==='open'?'resolved':'open'}:t)}));
  const visibleTrips=rides.filter(r=>tripFilter==='all'||r.status===tripFilter);
  return <main className="main-wrap">
    <PageHead eyebrow={txt(lang,'لوحة التشغيل','OPERATIONS')} title={txt(lang,'صورة المدينة اليوم','The city, at a glance')} subtitle={txt(lang,'إدارة السائقين والرحلات وتجربة الخدمة من مكان واحد.','Manage drivers, trips, and service quality from one place.')} right={<span className="badge"><span style={{width:7,height:7,borderRadius:'50%',background:'#57a978'}}/> {txt(lang,'بيانات محلية','Local demo data')}</span>}/>
    <div className="tabs" role="tablist">{tabs.map(([key,ar,en])=><button key={key} className={`tab ${tab===key?'active':''}`} onClick={()=>setTab(key)} data-testid={`tab-admin-${key}`}>{txt(lang,ar,en)}</button>)}</div>
    {tab==='overview'&&<div className="fade-up">
      <div className="grid three-col" style={{marginBottom:19}}>
        <div className="surface metric"><div className="metric-label">{txt(lang,'طلبات نشطة','Active trips')}</div><div className="metric-value" data-testid="metric-active-trips">{openRides.toString().padStart(2,'0')}</div><div className="metric-foot">{txt(lang,'تنتظر المتابعة','Need attention')}</div></div>
        <div className="surface metric"><div className="metric-label">{txt(lang,'سائقون معتمدون','Approved drivers')}</div><div className="metric-value" data-testid="metric-approved-drivers">{state.drivers.filter(d=>d.verificationStatus==='approved').length}</div><div className="metric-foot">{state.drivers.filter(d=>d.verificationStatus==='pending').length} {txt(lang,'طلبات تحقق معلقة','verification requests pending')}</div></div>
        <div className="surface metric"><div className="metric-label">{txt(lang,'تذاكر دعم مفتوحة','Open support tickets')}</div><div className="metric-value" data-testid="metric-open-support">{state.tickets.filter(t=>t.status==='open').length}</div><div className="metric-foot">{txt(lang,'تحتاج إلى متابعة','Awaiting follow-up')}</div></div>
      </div>
      <div className="grid two-col">
        <section className="surface card-pad"><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><div><h2 className="section-title">{txt(lang,'حركة الرحلات','Trip activity')}</h2><p className="section-note">{txt(lang,'ملخص الحالة الحالية','Current status snapshot')}</p></div><span className="badge"><Clock3 size={12}/> {txt(lang,'آخر ٧ أيام','Last 7 days')}</span></div>
          <div style={{height:158,display:'flex',alignItems:'end',gap:10,padding:'15px 8px 0',borderBottom:'1px solid #eee9df'}}>
            {[33,58,43,78,55,88,69].map((height,i)=><div key={i} style={{flex:1,height:`${height}%`,background:i===6?'#edc56d':'#8eb3a0',borderRadius:'7px 7px 2px 2px',position:'relative'}}><span style={{position:'absolute',bottom:-22,left:'50%',transform:'translateX(-50%)',fontSize:9,color:'#98a49a'}}>{['أح','اث','ثل','أر','خم','جم','سب'][i]}</span></div>)}
          </div><p className="location-sub" style={{marginTop:29}}>{txt(lang,`${rides.filter(r=>r.status==='completed').length} رحلة مكتملة ضمن السجل المعروض`,` ${rides.filter(r=>r.status==='completed').length} completed trips in the demo log`)}</p>
        </section>
        <section className="surface card-pad"><h2 className="section-title">{txt(lang,'تحتاج انتباهك','Needs attention')}</h2><p className="section-note">{txt(lang,'إجراءات تشغيلية معلقة','Pending operations')}</p>
          {state.drivers.filter(d=>d.verificationStatus==='pending').slice(0,2).map(d=><div className="settings-row" key={d.id}><div className="person"><div className="initials">{d.name[0]}</div><div><strong>{d.name}</strong><small>{txt(lang,'طلب تحقق سائق','Driver verification')}</small></div></div><button className="btn secondary small" onClick={()=>setTab('drivers')} data-testid={`button-review-${d.id}`}>{txt(lang,'مراجعة','Review')} <ArrowLeft size={13}/></button></div>)}
          {state.tickets.filter(t=>t.status==='open').slice(0,2).map(t=><div className="settings-row" key={t.id}><div><strong>{t.subject}</strong><p>{t.customerName} · {t.id}</p></div><button className="btn ghost small" onClick={()=>setTab('support')} data-testid={`button-ticket-review-${t.id}`}>{txt(lang,'عرض','View')}</button></div>)}
          {state.drivers.every(d=>d.verificationStatus!=='pending')&&state.tickets.every(t=>t.status!=='open')&&<Empty title={txt(lang,'كل شيء محدث','All caught up')} copy={txt(lang,'لا توجد إجراءات معلقة الآن.','Nothing needs attention right now.')} icon={<CheckCircle2 size={19}/>}/>}
        </section>
      </div>
      <div className="disclaimer" style={{marginTop:18}}>{txt(lang,'مؤشرات العرض للتوضيح فقط. لا يوجد اتصال بخدمات مالية أو خرائط أو رسائل.','Demo metrics are illustrative. No financial, mapping, or messaging services are connected.')}</div>
    </div>}
    {tab==='drivers'&&<section className="surface card-pad">
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><div><h2 className="section-title">{txt(lang,'إدارة السائقين','Driver management')}</h2><p className="section-note">{txt(lang,'تحقق وتوفر ومعلومات المركبة.','Verification, availability, and vehicle details.')}</p></div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><div className="input-icon" style={{position:'relative',minWidth:190}}><Search size={15}/><input className="filter-input" placeholder={txt(lang,'ابحث بالاسم أو اللوحة','Search name or plate')} value={query} onChange={e=>setQuery(e.target.value)} data-testid="input-search-drivers"/></div><select className="filter-input" style={{width:'auto'}} value={driverFilter} onChange={e=>setDriverFilter(e.target.value)} data-testid="select-driver-filter"><option value="all">{txt(lang,'كل الحالات','All statuses')}</option><option value="pending">{txt(lang,'قيد المراجعة','Pending')}</option><option value="approved">{txt(lang,'معتمد','Approved')}</option><option value="rejected">{txt(lang,'مرفوض','Rejected')}</option></select></div>
      </div>
      <div className="table-wrap"><table><thead><tr><th>{txt(lang,'السائق','Driver')}</th><th>{txt(lang,'المركبة','Vehicle')}</th><th>{txt(lang,'التقييم','Rating')}</th><th>{txt(lang,'الحالة','Status')}</th><th>{txt(lang,'الإجراء','Action')}</th></tr></thead><tbody>
        {searchDrivers.map(d=><tr key={d.id} data-testid={`row-driver-${d.id}`}><td><div className="person"><span className="initials">{d.name[0]}</span><div><strong>{d.name}</strong><small>{d.phone}</small></div></div></td><td>{d.vehicleColor} {d.vehicleType}<br/><small style={{color:'#91a096'}}>{d.plate}</small></td><td><Star size={11} fill="currentColor" style={{color:'#dcae55',verticalAlign:'middle'}}/> {d.rating} · {d.completedTrips}</td><td><span className={`badge ${d.verificationStatus==='pending'?'warn':d.verificationStatus==='rejected'?'coral':''}`}>{d.verificationStatus==='pending'?txt(lang,'قيد المراجعة','Pending'):d.verificationStatus==='approved'?txt(lang,'معتمد','Approved'):txt(lang,'مرفوض','Rejected')}</span>{d.rejectionReason&&<small style={{display:'block',color:'#a76d58',marginTop:5}}>{txt(lang,'السبب','Reason')}: {d.rejectionReason}</small>}</td>
          <td>{d.verificationStatus==='pending'?<div style={{display:'flex',gap:6}}><button className="btn small" onClick={()=>verify(d.id,'approved')} data-testid={`button-approve-${d.id}`}><Check size={13}/>{txt(lang,'اعتماد','Approve')}</button><button className="btn danger small" onClick={()=>verify(d.id,'rejected')} data-testid={`button-reject-${d.id}`}><X size={13}/>{txt(lang,'رفض','Reject')}</button></div>:<button className="btn ghost small" onClick={()=>patch(s=>({...s,drivers:s.drivers.map(x=>x.id===d.id?{...x,availability:x.availability==='online'?'offline':'online'}:x)}))} data-testid={`button-toggle-driver-${d.id}`}>{d.availability==='online'?txt(lang,'تعطيل','Set offline'):txt(lang,'تفعيل','Set online')}</button>}</td></tr>)}
      </tbody></table></div>
      {!searchDrivers.length&&<Empty title={txt(lang,'لا توجد نتائج','No results')} copy={txt(lang,'جرّب تغيير البحث أو الفلتر.','Try changing your search or filter.')} icon={<Search size={18}/>}/>}
      <div className="disclaimer">{txt(lang,'التحقق في هذا العرض تجريبي. لا ترفع أو تحفظ مستندات هوية حقيقية.','Verification is demo-only. Do not upload or store real identity documents.')}</div>
    </section>}
    {tab==='trips'&&<section className="surface card-pad">
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><div><h2 className="section-title">{txt(lang,'سجل الرحلات','Trip records')}</h2><p className="section-note">{txt(lang,'ابحث في الحالة الحالية وأسنِد الطلبات يدوياً.','Review current statuses and manually assign requests.')}</p></div><select className="filter-input" style={{width:'auto'}} value={tripFilter} onChange={e=>setTripFilter(e.target.value)} data-testid="select-trip-filter">{[['all','كل الرحلات','All trips'],['waiting','بانتظار سائق','Waiting'],['accepted','مقبولة','Assigned'],['completed','مكتملة','Completed'],['cancelled','ملغاة','Cancelled']].map(([v,a,e])=><option value={v} key={v}>{txt(lang,a,e)}</option>)}</select></div>
      <div className="table-wrap"><table><thead><tr><th>{txt(lang,'الرحلة','Trip')}</th><th>{txt(lang,'الراكب','Rider')}</th><th>{txt(lang,'السائق','Driver')}</th><th>{txt(lang,'الأجرة / الحالة','Fare / status')}</th><th>{txt(lang,'إسناد يدوي','Manual assignment')}</th></tr></thead><tbody>{visibleTrips.map(r=>{
        const assigned=state.drivers.find(d=>d.id===r.driverId);
        return <tr key={r.id} data-testid={`row-trip-${r.id}`}><td><strong>{r.id}</strong><small style={{display:'block',color:'#91a096',marginTop:4}}>{dateLabel(r.createdAt,lang)} · {r.pickup} ← {r.destination}</small></td><td>{state.passenger.name}</td><td>{assigned?.name||'—'}</td><td><strong>{money(r.estimatedFare,lang)}</strong><br/><span className={`badge ${r.status==='waiting'?'warn':r.status==='cancelled'?'coral':''}`} style={{marginTop:5}}>{statusMeta(r.status,lang)}</span></td><td>{['waiting','accepted'].includes(r.status)?<select className="filter-input" style={{minWidth:145}} value={r.driverId||''} onChange={e=>assign(r.id,e.target.value)} data-testid={`select-assign-${r.id}`}><option value="">{txt(lang,'اختر سائقاً','Assign driver')}</option>{state.drivers.filter(d=>d.verificationStatus==='approved').map(d=><option value={d.id} key={d.id}>{d.name}</option>)}</select>:<span className="location-sub">{r.cancellationReason||'—'}</span>}</td></tr>;
      })}</tbody></table></div>
      {!visibleTrips.length&&<Empty title={txt(lang,'لا توجد رحلات بهذه الحالة','No trips in this status')} copy={txt(lang,'ستظهر الرحلات المحجوزة هنا.','Booked rides will appear here.')} icon={<CarFront size={18}/>}/>}
    </section>}
    {tab==='pricing'&&<div className="grid two-col">
      <section className="surface card-pad"><h2 className="section-title">{txt(lang,'قواعد التسعير','Pricing rules')}</h2><p className="section-note">{txt(lang,'تتحدث تقديرات الراكب مباشرة عند تعديل الأسعار.','Rider fare estimates update when you change pricing.')}</p>
        <PriceField label={txt(lang,'الأجرة الأساسية · ل.س','Base fare · SYP')} value={state.pricing.baseFare} onChange={v=>updatePrice('baseFare',v)} testId="input-base-fare"/>
        <PriceField label={txt(lang,'السعر لكل كيلومتر · ل.س','Price per km · SYP')} value={state.pricing.pricePerKm} onChange={v=>updatePrice('pricePerKm',v)} testId="input-price-km"/>
        <PriceField label={txt(lang,'الانتظار لكل دقيقة · ل.س','Waiting per minute · SYP')} value={state.pricing.waitingPerMinute} onChange={v=>updatePrice('waitingPerMinute',v)} testId="input-waiting-price"/>
        <hr className="divider"/><h3 className="section-title" style={{fontSize:14,marginBottom:12}}>{txt(lang,'مضاعفات الفئات','Category multipliers')}</h3>
        <PriceField label={txt(lang,'امان','Aman')} value={state.pricing.categoryMultipliers.rihla} step={.05} onChange={v=>updateMultiplier('rihla',v)} testId="input-multiplier-rihla"/>
        <PriceField label={txt(lang,'راحة','Comfort')} value={state.pricing.categoryMultipliers.comfort} step={.05} onChange={v=>updateMultiplier('comfort',v)} testId="input-multiplier-comfort"/>
        <PriceField label={txt(lang,'عائلية','Family')} value={state.pricing.categoryMultipliers.family} step={.05} onChange={v=>updateMultiplier('family',v)} testId="input-multiplier-family"/>
      </section>
      <section className="surface card-pad"><h2 className="section-title">{txt(lang,'رموز الخصم','Promo codes')}</h2><p className="section-note">{txt(lang,'أضف رمزاً تجريبياً وراقب استخدامه.','Create demo codes and track their use.')}</p>
        <div className="form-row"><div className="field"><label>{txt(lang,'الرمز','Code')}</label><input value={newCode} onChange={e=>setNewCode(e.target.value)} placeholder="DAMASCUS" data-testid="input-new-coupon"/></div><div className="field"><label>{txt(lang,'نوع الخصم','Discount type')}</label><select value={couponType} onChange={e=>setCouponType(e.target.value as 'percent'|'fixed')} data-testid="select-coupon-type"><option value="percent">{txt(lang,'نسبة مئوية','Percent')}</option><option value="fixed">{txt(lang,'مبلغ ثابت','Fixed amount')}</option></select></div></div>
        <div className="form-row"><div className="field"><label>{txt(lang,'قيمة الخصم','Discount value')}</label><input type="number" min="0" value={couponValue} onChange={e=>setCouponValue(e.target.value)} data-testid="input-coupon-value"/></div><div className="field"><label>{txt(lang,'حد الاستخدام','Use limit')}</label><input type="number" min="1" value={couponMax} onChange={e=>setCouponMax(e.target.value)} data-testid="input-coupon-max-uses"/></div></div>
        <div className="form-row"><div className="field"><label>{txt(lang,'تاريخ الانتهاء','Expiry date')}</label><input type="date" value={couponExpiry} onChange={e=>setCouponExpiry(e.target.value)} data-testid="input-coupon-expiry"/></div><button className="btn" style={{alignSelf:'end',marginBottom:14}} onClick={addCoupon} data-testid="button-create-coupon"><Plus size={15}/>{txt(lang,'إنشاء الرمز','Create code')}</button></div>
        <div className="table-wrap"><table style={{minWidth:450}}><thead><tr><th>{txt(lang,'الرمز','Code')}</th><th>{txt(lang,'الخصم','Discount')}</th><th>{txt(lang,'الاستخدام','Uses')}</th><th>{txt(lang,'ينتهي','Expires')}</th><th></th></tr></thead><tbody>{state.promos.map(p=><tr key={p.code} data-testid={`row-coupon-${p.code}`}><td><span className="coupon-code">{p.code}</span></td><td>{p.discountValue}{p.discountType==='percent'?'%':' ل.س'}</td><td>{p.uses} / {p.maxUses}</td><td>{p.expiresAt}</td><td><button className="btn ghost small" onClick={()=>patch(s=>({...s,promos:s.promos.filter(x=>x.code!==p.code)}))} data-testid={`button-delete-coupon-${p.code}`} aria-label={`Delete ${p.code}`}><X size={13}/></button></td></tr>)}</tbody></table></div>
        <div className="disclaimer" style={{marginTop:15}}>{txt(lang,'الرموز لا تخصم أموالاً حقيقية؛ تظهر كقواعد تسعير محلية فقط.','Codes do not process real money; they are local demo pricing rules.')}</div>
      </section>
    </div>}
    {tab==='support'&&<section className="surface card-pad"><h2 className="section-title">{txt(lang,'قائمة الدعم','Support queue')}</h2><p className="section-note">{txt(lang,'تابع تذاكر الركاب والسائقين. لا توجد محادثة مباشرة.','Track rider and driver tickets. Live chat is not available.')}</p>
      {state.tickets.map(t=><div className="settings-row" key={t.id} data-testid={`row-ticket-${t.id}`}><div className="person"><span className="fare-icon"><CircleHelp size={17}/></span><div><strong>{t.subject}</strong><small>{t.customerName} · {t.id} · {dateLabel(t.createdAt,lang)}</small></div></div><span className={`badge ${t.status==='open'?'warn':''}`}>{t.status==='open'?txt(lang,'مفتوحة','Open'):txt(lang,'تم الحل','Resolved')}</span><button className={`btn small ${t.status==='open'?'secondary':'ghost'}`} onClick={()=>toggleTicket(t.id)} data-testid={`button-ticket-status-${t.id}`}>{t.status==='open'?txt(lang,'تمت المعالجة','Resolve'):txt(lang,'إعادة الفتح','Reopen')}</button></div>)}
      {!state.tickets.length&&<Empty title={txt(lang,'صندوق الدعم فارغ','Support queue is empty')} copy={txt(lang,'ستظهر طلبات الدعم هنا.','Support requests will appear here.')} icon={<CircleHelp size={18}/>}/>}
      <div className="disclaimer" style={{marginTop:14}}>{txt(lang,'الدعم هنا قائمة مهام فقط؛ لا توجد رسائل أو محادثة مباشرة متصلة.','Support is a local task list only; no messaging or live chat is connected.')}</div>
    </section>}
    {tab==='riders'&&<section className="surface card-pad"><h2 className="section-title">{txt(lang,'سجل الركاب','Rider records')}</h2><p className="section-note">{txt(lang,'الملف التجريبي وملخص سجل الرحلات.','Demo profile and trip summary.')}</p>
      <div className="table-wrap"><table><thead><tr><th>{txt(lang,'الراكب','Rider')}</th><th>{txt(lang,'الهاتف','Phone')}</th><th>{txt(lang,'الرحلات','Trips')}</th><th>{txt(lang,'الإلغاءات','Cancellations')}</th><th>{txt(lang,'أماكن محفوظة','Saved places')}</th></tr></thead><tbody><tr data-testid="row-rider-p1"><td><div className="person"><span className="initials">{state.passenger.name[0]}</span><strong>{state.passenger.name}</strong></div></td><td>{state.passenger.phone}</td><td>{state.passenger.tripCount+rides.filter(r=>r.status==='completed').length}</td><td>{state.passenger.cancellationCount}</td><td>{state.passenger.savedPlaces.length}</td></tr></tbody></table></div>
    </section>}
  </main>;
}
function PriceField({label,value,onChange,testId,step=1}:{label:string;value:number;onChange:(value:number)=>void;testId:string;step?:number}) {
  return <div className="field"><label htmlFor={testId}>{label}</label><input id={testId} type="number" min="0" step={step} value={value} onChange={e=>onChange(Number(e.target.value))} data-testid={testId}/></div>;
}

function SettingsPage({lang,state,patch,notify}:{lang:Lang;state:State;patch:(fn:(s:State)=>State)=>void;notify:(s:string)=>void}) {
  const [name,setName]=useState(state.passenger.name);
  const [phone,setPhone]=useState(state.passenger.phone);
  const [email,setEmail]=useState(state.passenger.email);
  useEffect(()=>{setName(state.passenger.name);setPhone(state.passenger.phone);setEmail(state.passenger.email);},[state.passenger]);
  return <main className="main-wrap">
    <PageHead eyebrow={txt(lang,'تفضيلاتك','PREFERENCES')} title={txt(lang,'الإعدادات','Settings')} subtitle={txt(lang,'بيانات الملف وتفضيلات التنبيهات.','Profile details and notification preferences.')} />
    <div className="grid two-col">
      <section className="surface card-pad"><h2 className="section-title">{txt(lang,'الملف الشخصي','Profile')}</h2><p className="section-note">{txt(lang,'تُحفظ التغييرات في هذا الجهاز فقط.','Changes are saved on this device only.')}</p>
        <div className="field"><label htmlFor="profile-name">{txt(lang,'الاسم','Name')}</label><input id="profile-name" value={name} onChange={e=>setName(e.target.value)} data-testid="input-profile-name"/></div>
        <div className="field"><label htmlFor="profile-phone">{txt(lang,'رقم الهاتف','Phone number')}</label><input id="profile-phone" value={phone} onChange={e=>setPhone(e.target.value)} data-testid="input-profile-phone"/></div>
        <div className="field"><label htmlFor="profile-email">{txt(lang,'البريد الإلكتروني','Email')}</label><input id="profile-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} data-testid="input-profile-email"/></div>
        <button className="btn" onClick={()=>{patch(s=>({...s,passenger:{...s.passenger,name,phone,email}}));notify(txt(lang,'تم حفظ الملف الشخصي','Profile saved'));}} data-testid="button-save-profile"><Check size={15}/>{txt(lang,'حفظ التغييرات','Save changes')}</button>
      </section>
      <section className="surface card-pad"><h2 className="section-title">{txt(lang,'تفضيلات التنبيه','Notification preferences')}</h2><p className="section-note">{txt(lang,'تحكم بالتنبيهات داخل هذا العرض فقط.','Manage in-demo notification preferences.')}</p>
        <div className="settings-row"><div><strong>{txt(lang,'التنبيهات العامة','General notifications')}</strong><p>{txt(lang,'تفضيل محلي، لا يتم إرسال إشعارات دفع.','Local preference; no push notifications are sent.')}</p></div><button className={`switch ${state.settings.notifications?'on':''}`} aria-label={txt(lang,'التنبيهات العامة','General notifications')} aria-pressed={state.settings.notifications} onClick={()=>patch(s=>({...s,settings:{...s.settings,notifications:!s.settings.notifications}}))} data-testid="toggle-notifications"/></div>
        <div className="settings-row"><div><strong>{txt(lang,'تحديثات الرحلة','Trip updates')}</strong><p>{txt(lang,'تظهر داخل التطبيق التجريبي.','Shown within this demo only.')}</p></div><button className={`switch ${state.settings.tripUpdates?'on':''}`} aria-label={txt(lang,'تحديثات الرحلة','Trip updates')} aria-pressed={state.settings.tripUpdates} onClick={()=>patch(s=>({...s,settings:{...s.settings,tripUpdates:!s.settings.tripUpdates}}))} data-testid="toggle-trip-updates"/></div>
        <div className="settings-row"><div><strong>{txt(lang,'لغة الواجهة','Interface language')}</strong><p>{txt(lang,'العربية افتراضياً مع دعم الإنجليزية.','Arabic by default, with English available.')}</p></div><span className="badge"><Languages size={12}/>{lang==='ar'?'العربية':'English'}</span></div>
        <div className="disclaimer" style={{marginTop:18}}><ShieldCheck size={14} style={{verticalAlign:'middle',marginInlineEnd:5}}/>{txt(lang,'لا يوجد تسجيل دخول حقيقي. رقم الهاتف الظاهر بيانات توضيحية، ولا تُرسل رسائل SMS.','There is no real authentication. Phone details are illustrative; no SMS is sent.')}</div>
      </section>
    </div>
    <section className="surface card-pad" style={{marginTop:18}}><h2 className="section-title">{txt(lang,'عن هذا العرض','About this demo')}</h2><p className="section-note" style={{lineHeight:1.7}}>{txt(lang,'امان نموذج واجهة محلية لإدارة الرحلات. لا توجد خرائط مباشرة أو دفع أو دردشة أو تسويات مالية متصلة. بياناتك التجريبية تبقى في التخزين المحلي للمتصفح.','Rihla is a local ride-service interface prototype. No live maps, payment processing, chat, or financial settlement are connected. Demo data stays in this browser’s local storage.')}</p><button className="btn ghost small" onClick={()=>{if(window.confirm(txt(lang,'سيتم إعادة بيانات العرض إلى حالتها الأولية. هل تريد المتابعة؟','Reset all demo data to its initial state?'))){localStorage.removeItem('rihla-demo-v1');window.location.reload();}}} data-testid="button-reset-demo"><Download size={14}/>{txt(lang,'إعادة ضبط بيانات العرض','Reset demo data')}</button></section>
  </main>;
}

function HomeRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => { setLocation('/onboarding'); }, [setLocation]);
  return null;
}
function RootApp() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base="/"><App/></WouterRouter><Toaster/></TooltipProvider></QueryClientProvider>;
}
export default RootApp;
