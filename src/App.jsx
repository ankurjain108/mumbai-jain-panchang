import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useId, useCallback } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { Capacitor } from '@capacitor/core';
import { requestPanchangNotificationPermission, schedulePanchangNotifications, cancelPanchangNotifications } from './mobile/notifications';
import MASTER_CSV_RAW from './data/panchang.csv?raw';
import { parseCsvRows, csvDateToKey } from './domain/panchangCsv';
import { isKalyanakEvent } from './domain/events';
import {
  CITIES,
  DEFAULT_CITY,
  loadSavedCityId,
  saveCityId,
  getBundledSunTimes,
  validateBundledSunTimes,
  computeChoghadiya,
} from './cities';
import {
  Sun,
  Sunset,
  Calendar as CalendarIcon,
  Info,
  ChevronLeft,
  ChevronRight,
  Type,
  Download,
  Moon,
  X,
  Smartphone,
  Mail,
} from 'lucide-react';

// ============================================================================
// CONSTANTS & METADATA
// ============================================================================

const MONTH_ABBR = {
  'कार्तिक': 'का.',
  'मार्गशीर्ष': 'मार्ग.',
  'पौष': 'पौष',
  'माघ': 'माघ',
  'फाल्गुन': 'फा.',
  'चैत्र': 'चैत्र',
  'वैशाख': 'वै.',
  'ज्येष्ठ': 'ज्ये.',
  'आषाढ़': 'आषा.',
  'श्रावण': 'श्रा.',
  'भाद्रपद': 'भा.',
  'आश्विन': 'आस.',
};

const MONTH_SHORT_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DEVA_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

const MIN_SUPPORTED_DATE = new Date(2026, 10, 10); // 10 Nov 2026
const MAX_SUPPORTED_DATE = new Date(2027, 11, 31); // 31 Dec 2027

const CHOGHADIYA_META = {
  Amrit:  { hi: 'अमृत',  en: 'Amrit',  color: 'green', desc: 'Best for all auspicious tasks' },
  Shubh:  { hi: 'शुभ',   en: 'Shubh',  color: 'green', desc: 'Good for ceremonies & learning' },
  Labh:   { hi: 'लाभ',   en: 'Labh',   color: 'green', desc: 'Good for gain & new starts' },
  Char:   { hi: 'चर',    en: 'Char',   color: 'gray',  desc: 'Neutral • Good for travel' },
  Udveg:  { hi: 'उद्वेग', en: 'Udveg',  color: 'red',   desc: 'Avoid starting important work' },
  Kaal:   { hi: 'काल',   en: 'Kaal',   color: 'red',   desc: 'Inauspicious • Avoid new work' },
  Rog:    { hi: 'रोग',    en: 'Rog',    color: 'red',   desc: 'Inauspicious • Avoid conflict' },
};

// ============================================================================
// DATE & TIME HELPERS
// ============================================================================

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isDateInRange(date) {
  const key = toDateKey(date);
  return key >= toDateKey(MIN_SUPPORTED_DATE) && key <= toDateKey(MAX_SUPPORTED_DATE);
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

function hhmmTo12Hour(hhmm) {
  if (!hhmm) return '';
  if (/AM|PM$/i.test(String(hhmm).trim())) return String(hhmm).trim();
  const [hStr, mStr] = String(hhmm).split(':');
  const h24 = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (!Number.isFinite(h24) || !Number.isFinite(m)) return String(hhmm);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

// ============================================================================
// EXPLICIT EVENT CLASSIFICATION
// ============================================================================


// ============================================================================
// AUTHORITATIVE MASTER DATASET (10-Nov-2026 to 31-Dec-2027, 417 days)
// ============================================================================


const MASTER_PANCHANG_MAP = (() => {
  const map = {};
  parseCsvRows(MASTER_CSV_RAW).forEach((cols) => {
    if (cols.length < 9) return;
    const [
      dateStr,
      _dayName,
      vnsStr,
      fullMonth,
      paksha,
      full,
      hindiTithi,
      sunriseStr,
      sunsetStr,
      parvStr = '',
      kalyanakStr = '',
    ] = cols;

    const dateKey = csvDateToKey(dateStr);
    const isShukla = paksha === 'शुक्ल';
    const fullPaksha = isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
    const abbrPaksha = isShukla ? 'शु.' : 'कृ.';
    const vns = parseInt(vnsStr, 10);
    const firstNumMatch = hindiTithi.match(/[०-९]+/);
    const dayNum = firstNumMatch
      ? parseInt(firstNumMatch[0].replace(/[०-९]/g, (d) => DEVA_DIGITS.indexOf(d)), 10)
      : 1;

    const parvs = parvStr ? parvStr.split('|').map((s) => s.trim()).filter(Boolean) : [];
    const kalyanaks = kalyanakStr ? kalyanakStr.split('|').map((s) => s.trim()).filter(Boolean) : [];
    const events = [...parvs, ...kalyanaks];
    const tithi = `${MONTH_ABBR[fullMonth] || fullMonth} ${abbrPaksha} ${hindiTithi}`;
    const tithiPrefix = `${MONTH_ABBR[fullMonth] || fullMonth} ${abbrPaksha}`;

    map[dateKey] = {
      full,
      fullMonth,
      fullPaksha,
      tithi,
      tithiPrefix,
      hindiTithi,
      vns,
      isShukla,
      dayNum,
      sunriseFormatted: sunriseStr,
      sunsetFormatted: sunsetStr,
      sunriseMin: parseTimeToMinutes(sunriseStr),
      sunsetMin: parseTimeToMinutes(sunsetStr),
      events,
      parvs,
      kalyanaks,
      notificationTithi: `${fullMonth} ${isShukla ? 'शुक्ल' : 'कृष्ण'} ${full}`,
    };
  });
  return map;
})();

const ALL_SUPPORTED_DATES = (() => {
  const arr = [];
  const d = new Date(MIN_SUPPORTED_DATE);
  while (d <= MAX_SUPPORTED_DATE) {
    arr.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return arr;
})();

function getPanchangForDate(date) {
  const key = toDateKey(date);
  return MASTER_PANCHANG_MAP[key] || null;
}

function getFallbackSunTimesForDate(date, cityId) {
  return getBundledSunTimes(cityId, toDateKey(date));
}

function buildChoghadiyaSlots(date, sunriseHHMM, sunsetHHMM, nextSunriseHHMM) {
  if (!date || !sunriseHHMM || !sunsetHHMM || !nextSunriseHHMM) return [];
  const computed = computeChoghadiya(
    date.getDay(),
    sunriseHHMM,
    sunsetHHMM,
    nextSunriseHHMM
  );

  const daySlots = computed.day.map((slot) => {
    const meta = CHOGHADIYA_META[slot.name] || CHOGHADIYA_META.Char;
    const startMin = parseTimeToMinutes(hhmmTo12Hour(slot.start));
    let endMin = parseTimeToMinutes(hhmmTo12Hour(slot.end));
    if (endMin <= startMin) endMin += 1440;
    return {
      ...meta,
      isDay: true,
      startMin,
      endMin,
      startStr: hhmmTo12Hour(slot.start),
      endStr: hhmmTo12Hour(slot.end),
    };
  });

  const nightSlots = computed.night.map((slot) => {
    const meta = CHOGHADIYA_META[slot.name] || CHOGHADIYA_META.Char;
    let startMin = parseTimeToMinutes(hhmmTo12Hour(slot.start));
    let endMin = parseTimeToMinutes(hhmmTo12Hour(slot.end));
    const dayEndMin = daySlots[daySlots.length - 1]?.endMin ?? startMin;
    if (startMin < dayEndMin - 60) startMin += 1440;
    if (endMin <= startMin) endMin += 1440;
    return {
      ...meta,
      isDay: false,
      startMin,
      endMin,
      startStr: hhmmTo12Hour(slot.start),
      endStr: hhmmTo12Hour(slot.end),
    };
  });

  return [...daySlots, ...nightSlots];
}

// ============================================================================
// CUSTOM SVG COMPONENTS
// ============================================================================

function DigambarJainFlag({ className = 'w-12 h-9' }) {
  return (
    <svg viewBox="0 0 60 44" className={`${className} rounded-md shadow-sm shrink-0`} aria-label="Jain Flag">
      <rect x="0" y="0" width="60" height="8.8" fill="#DC2626" />
      <rect x="0" y="8.8" width="60" height="8.8" fill="#FACC15" />
      <rect x="0" y="17.6" width="60" height="8.8" fill="#FFFFFF" />
      <rect x="0" y="26.4" width="60" height="8.8" fill="#16A34A" />
      <rect x="0" y="35.2" width="60" height="8.8" fill="#1D4ED8" />
      <g stroke="#B45309" strokeWidth="1.6" strokeLinecap="round">
        <line x1="30" y1="18.6" x2="30" y2="25.4" />
        <line x1="26.6" y1="22" x2="33.4" y2="22" />
        <line x1="30" y1="18.6" x2="33.4" y2="18.6" />
        <line x1="33.4" y1="22" x2="33.4" y2="25.4" />
        <line x1="30" y1="25.4" x2="26.6" y2="25.4" />
        <line x1="26.6" y1="22" x2="26.6" y2="18.6" />
      </g>
    </svg>
  );
}

function RealisticMoon({ dayNum = 1, isShukla = true, className = 'w-16 h-16 shrink-0' }) {
  const instanceId = useId().replace(/:/g, '');
  const isNew = !isShukla && dayNum >= 15;
  const isFull = isShukla && dayNum >= 15;
  const R = 28;
  const cx = 32;
  const cy = 32;

  const frac = isNew
    ? 0
    : isFull
    ? 1
    : isShukla
    ? Math.min(0.99, Math.max(0.05, dayNum / 15))
    : Math.min(0.99, Math.max(0.05, (15 - dayNum) / 15));

  const termRx = Math.abs(1 - 2 * frac) * R;
  const isGibbous = frac > 0.5;

  let litPath = '';
  if (isFull) {
    litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx} ${cy + R} A ${R} ${R} 0 1 1 ${cx} ${cy - R}`;
  } else if (!isNew) {
    if (isShukla) {
      const sweepInner = isGibbous ? 1 : 0;
      litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 0 1 ${cx} ${cy + R} A ${termRx} ${R} 0 0 ${sweepInner} ${cx} ${cy - R}`;
    } else {
      const sweepInner = isGibbous ? 0 : 1;
      litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 0 0 ${cx} ${cy + R} A ${termRx} ${R} 0 0 ${sweepInner} ${cx} ${cy - R}`;
    }
  }

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${instanceId}-moonGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="65%" stopColor="#FDE68A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${instanceId}-moonDarkSide`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#2A2724" />
          <stop offset="75%" stopColor="#161412" />
          <stop offset="100%" stopColor="#0C0A09" />
        </radialGradient>
        <radialGradient id={`${instanceId}-moonLitSide`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFFDF7" />
          <stop offset="40%" stopColor="#EAE6DF" />
          <stop offset="78%" stopColor="#C7C1B8" />
          <stop offset="100%" stopColor="#9A938A" />
        </radialGradient>
        <filter id={`${instanceId}-softBlur`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.8" />
        </filter>
        <clipPath id={`${instanceId}-moonSphereClip`}>
          <circle cx={cx} cy={cy} r={R} />
        </clipPath>
      </defs>
      <circle cx={cx} cy={cy} r="31.5" fill={`url(#${instanceId}-moonGlow)`} />
      <circle cx={cx} cy={cy} r={R} fill={`url(#${instanceId}-moonDarkSide)`} />
      {litPath && (
        <g clipPath={`url(#${instanceId}-moonSphereClip)`}>
          <path d={litPath} fill={`url(#${instanceId}-moonLitSide)`} filter={`url(#${instanceId}-softBlur)`} />
          <g opacity="0.22" fill="#8C857B">
            <ellipse cx="26" cy="24" rx="6.5" ry="4.5" transform="rotate(-18 26 24)" />
            <ellipse cx="38" cy="22" rx="4.5" ry="3.2" transform="rotate(15 38 22)" />
            <ellipse cx="22" cy="36" rx="5.2" ry="3.8" transform="rotate(12 22 36)" />
            <ellipse cx="37" cy="40" rx="6" ry="4" transform="rotate(-10 37 40)" />
          </g>
          <g opacity="0.28" fill="#B5AFA6">
            <circle cx="43" cy="29" r="2" />
            <circle cx="31" cy="46" r="1.8" />
            <circle cx="29" cy="17" r="1.5" />
          </g>
        </g>
      )}
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="0.7" />
    </svg>
  );
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [systemToday, setSystemToday] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  });

  const initialToday = isDateInRange(systemToday) ? systemToday : MIN_SUPPORTED_DATE;

  const [activeTab, setActiveTab] = useState('today');
  const [selectedDate, setSelectedDate] = useState(initialToday);
  const lastSystemTodayKeyRef = useRef(toDateKey(systemToday));
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(initialToday.getFullYear(), initialToday.getMonth(), 1)
  );
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [modalDate, setModalDate] = useState(null);
  const [manualSlotSelection, setManualSlotSelection] = useState(null);
  const [nowMinutes, setNowMinutes] = useState(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  });

  // 2.2 City & Sun-Time State + Change Handler
  const [selectedCityId, setSelectedCityId] = useState(() => loadSavedCityId());
  const selectedCity = useMemo(
    () => CITIES.find((c) => c.id === selectedCityId) || DEFAULT_CITY,
    [selectedCityId]
  );

  const handleCityChange = (e) => {
    const nextId = e.target.value;
    setSelectedCityId(nextId);
    saveCityId(nextId);
  };

  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    try { return localStorage.getItem('jp_notifications_enabled') === 'true'; } catch { return false; }
  });

  const handleNotificationToggle = async () => {
    if (notificationsEnabled) {
      await cancelPanchangNotifications();
      setNotificationsEnabled(false);
      try { localStorage.setItem('jp_notifications_enabled', 'false'); } catch {}
      return;
    }
    const permission = await requestPanchangNotificationPermission();
    if (!permission.granted) return;
    setNotificationsEnabled(true);
    try { localStorage.setItem('jp_notifications_enabled', 'true'); } catch {}
  };

  const refreshNotifications = useCallback(() => {
    if (!notificationsEnabled || !Capacitor.isNativePlatform()) return;
    schedulePanchangNotifications({
      selectedCity,
      getPanchangForDate,
      getSunTimesForDate: (date, cityId) => getFallbackSunTimesForDate(date, cityId),
    }).catch((error) => console.warn('Could not refresh Panchang notifications:', error));
  }, [notificationsEnabled, selectedCity]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  const [textScale, setTextScale] = useState(() => {
    try {
      return localStorage.getItem('mjp_text_scale') || 'medium';
    } catch {
      return 'medium';
    }
  });
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('mjp_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  const touchStartXRef = useRef(null);
  const carouselRef = useRef(null);
  const selectedBtnRef = useRef(null);
  const scrollFrameRef = useRef(0);
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(initialToday.getFullYear(), initialToday.getMonth(), 1)
  );

  const handleDateCarouselScroll = () => {
    if (scrollFrameRef.current) return;
    scrollFrameRef.current = window.requestAnimationFrame(() => {
      scrollFrameRef.current = 0;
      const carousel = carouselRef.current;
      if (!carousel) return;

      const centerX = carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
      let closestButton = null;
      let closestDistance = Infinity;

      carousel.querySelectorAll('[data-carousel-date]').forEach((button) => {
        const rect = button.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - centerX);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestButton = button;
        }
      });

      if (!closestButton) return;
      const [year, month] = closestButton.dataset.carouselDate.split('-').map(Number);
      setVisibleMonth((current) =>
        current.getFullYear() === year && current.getMonth() === month - 1
          ? current
          : new Date(year, month - 1, 1)
      );
    });
  };

  useEffect(() => {
    setVisibleMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  }, [selectedDate]);

  useEffect(() => {
    try {
      localStorage.setItem('mjp_text_scale', textScale);
    } catch {}
  }, [textScale]);

  useEffect(() => {
    try {
      localStorage.setItem('mjp_theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    const previousDateKey = lastSystemTodayKeyRef.current;
    const currentDateKey = toDateKey(systemToday);
    if (previousDateKey !== currentDateKey) {
      const previousDate = new Date(`${previousDateKey}T00:00:00`);
      const nextToday = isDateInRange(systemToday) ? systemToday : MIN_SUPPORTED_DATE;
      setSelectedDate((current) =>
        toDateKey(current) === previousDateKey ? nextToday : current
      );
      setCalendarMonth((current) =>
        current.getFullYear() === previousDate.getFullYear() &&
        current.getMonth() === previousDate.getMonth()
          ? new Date(nextToday.getFullYear(), nextToday.getMonth(), 1)
          : current
      );
      lastSystemTodayKeyRef.current = currentDateKey;
    }
  }, [systemToday]);

  useEffect(() => {
    const syncClock = () => {
      const n = new Date();
      const todayLocal = new Date(n.getFullYear(), n.getMonth(), n.getDate());
      setNowMinutes(n.getHours() * 60 + n.getMinutes());
      setSystemToday((prev) =>
        toDateKey(prev) === toDateKey(todayLocal) ? prev : todayLocal
      );
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncClock();
    };

    const timer = setInterval(syncClock, 30000);
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const errors = validateBundledSunTimes();
    if (errors.length) {
      console.error('[Jain Panchang] Bundled sunrise/sunset data validation failed:', errors);
    } else {
      console.info('[Jain Panchang] Bundled sunrise/sunset data validated: 20 cities × 417 dates.');
    }
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  useEffect(() => {
    document.title = 'Jain Panchang';
    const flagSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><rect width="60" height="60" rx="12" fill="#FFFFFF"/><rect x="0" y="0" width="60" height="12" fill="#DC2626"/><rect x="0" y="12" width="60" height="12" fill="#FACC15"/><rect x="0" y="24" width="60" height="12" fill="#FFFFFF"/><rect x="0" y="36" width="60" height="12" fill="#16A34A"/><rect x="0" y="48" width="60" height="12" fill="#1D4ED8"/><g stroke="#B45309" stroke-width="2.2" stroke-linecap="round"><line x1="30" y1="25.5" x2="30" y2="34.5"/><line x1="25.5" y1="30" x2="34.5" y2="30"/><line x1="30" y1="25.5" x2="34.5" y2="25.5"/><line x1="34.5" y1="30" x2="34.5" y2="34.5"/><line x1="30" y1="34.5" x2="25.5" y2="34.5"/><line x1="25.5" y1="30" x2="25.5" y2="25.5"/></g></svg>`;
    const iconUrl = `data:image/svg+xml,${encodeURIComponent(flagSvg)}`;

    ['icon', 'apple-touch-icon'].forEach((rel) => {
      let link = document.querySelector(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = iconUrl;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setModalDate(null);
        setMonthPickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'today') return;

    let firstFrame = 0;
    let secondFrame = 0;
    let cancelled = false;

    const centerSelectedDate = () => {
      if (cancelled) return;
      const carousel = carouselRef.current;
      const selectedButton = selectedBtnRef.current;
      if (!carousel || !selectedButton || carousel.clientWidth === 0) return;

      // offsetLeft is relative to the scrolling content and avoids depending
      // on transient viewport geometry during the first mobile-page layout.
      const buttonCenter = selectedButton.offsetLeft + selectedButton.offsetWidth / 2;
      const targetLeft = buttonCenter - carousel.clientWidth / 2;
      carousel.scrollLeft = Math.max(
        0,
        Math.min(targetLeft, carousel.scrollWidth - carousel.clientWidth)
      );
    };

    // Wait until the browser has completed its first layout/paint. On a cold
    // load, fonts and viewport sizing can settle after React's layout effects.
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(centerSelectedDate);
    });

    // Re-center once web fonts finish loading; they can change the carousel's
    // measured geometry after the initial render.
    if (document.fonts?.ready) {
      document.fonts.ready.then(centerSelectedDate).catch(() => {});
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [selectedDate, activeTab]);

  const handleTabChange = (tabId) => {
    if (tabId === 'today') {
      setSelectedDate(initialToday);
    } else if (tabId === 'calendar') {
      setCalendarMonth(new Date(initialToday.getFullYear(), initialToday.getMonth(), 1));
      setMonthPickerOpen(false);
    }
    setActiveTab(tabId);
  };

  const scaleFactor = textScale === 'small' ? 1 : textScale === 'large' ? 1.24 : 1.12;
  const isDark = theme === 'dark';

  const surfaceBg = isDark ? 'bg-[#121110] text-[#F5F2EB]' : 'bg-[#FAF8F4] text-[#1C1917]';
  const cardCls = isDark
    ? 'bg-[#1C1A18] border-[#2E2A26] shadow-[0_2px_16px_rgba(0,0,0,0.35)]'
    : 'bg-white border-[#EFEBE3] shadow-[0_2px_16px_rgba(28,25,23,0.03)]';
  const mutedText = isDark ? 'text-[#A8A29E]' : 'text-[#78716C]';

  const displayCls = 'text-[1.75em] font-bold tracking-tight leading-none';
  const titleCls = 'text-[1em] font-semibold tracking-tight leading-snug';
  const bodyCls = 'text-[0.85em] font-medium leading-snug';
  const captionCls = `text-[0.72em] font-medium uppercase tracking-wider ${mutedText}`;

  const cardHeaderCls = captionCls;
  const aboutCardHeaderCls = `${titleCls} flex items-center gap-2`;

  const parvBadgeCls = isDark
    ? 'bg-[#3B1818] text-[#FCA5A5]'
    : 'bg-[#FEE2E2] text-[#991B1B]';
  const kalyanakBadgeCls = isDark
    ? 'bg-[#3A2B12] text-[#FCD34D]'
    : 'bg-[#FEF3C7] text-[#92400E]';

  const barColors = {
    green: { bg: 'bg-[#15803D]', dot: 'bg-[#15803D]', text: isDark ? 'text-[#4ADE80]' : 'text-[#15803D]' },
    red:   { bg: 'bg-[#B91C1C]', dot: 'bg-[#B91C1C]', text: isDark ? 'text-[#F87171]' : 'text-[#B91C1C]' },
    gray:  { bg: 'bg-[#64748B]', dot: 'bg-[#64748B]', text: isDark ? 'text-[#CBD5E1]' : 'text-[#475569]' },
  };

  const isViewingToday = toDateKey(selectedDate) === toDateKey(systemToday);

  const prevDate = useMemo(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() - 1),
    [selectedDate]
  );
  const tomorrowDate = useMemo(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + 1),
    [selectedDate]
  );
  const hasTomorrowData = isDateInRange(tomorrowDate);

  // Sunrise/sunset values are bundled locally; no network request or state cache is needed.
  const getSunForDate = useCallback((date) => {
    const fallback = getFallbackSunTimesForDate(date, selectedCityId);
    if (!fallback?.sunrise || !fallback?.sunset) return null;
    const sunriseFormatted = hhmmTo12Hour(fallback.sunrise);
    const sunsetFormatted = hhmmTo12Hour(fallback.sunset);
    return {
      sunrise: fallback.sunrise,
      sunset: fallback.sunset,
      sunriseFormatted,
      sunsetFormatted,
      sunriseMin: parseTimeToMinutes(sunriseFormatted),
      sunsetMin: parseTimeToMinutes(sunsetFormatted),
    };
  }, [selectedCityId]);

  const civilSun = useMemo(() => getSunForDate(selectedDate), [selectedDate, getSunForDate]);
  const civilData = useMemo(() => getPanchangForDate(selectedDate), [selectedDate]);

  const isBeforeSunrise = useMemo(() => {
    if (!isViewingToday || !civilSun) return false;
    return nowMinutes < civilSun.sunriseMin;
  }, [isViewingToday, civilSun, nowMinutes]);

  const effectivePanchangDate = useMemo(() => {
    if (!isBeforeSunrise) return selectedDate;
    return isDateInRange(prevDate) ? prevDate : selectedDate;
  }, [isBeforeSunrise, selectedDate, prevDate]);

  const todayData = useMemo(() => getPanchangForDate(effectivePanchangDate), [effectivePanchangDate]);
  const todaySun = useMemo(
    () => getSunForDate(effectivePanchangDate),
    [effectivePanchangDate, getSunForDate]
  );

  const tomorrowData = useMemo(() => getPanchangForDate(tomorrowDate), [tomorrowDate]);
  const tomorrowSun = useMemo(
    () => getSunForDate(tomorrowDate),
    [tomorrowDate, getSunForDate]
  );

  // 2.5 Dynamic Choghadiya from selected city's sunrise & sunset
  const allChoghadiya = useMemo(() => {
    const nextDay = new Date(
      effectivePanchangDate.getFullYear(),
      effectivePanchangDate.getMonth(),
      effectivePanchangDate.getDate() + 1
    );
    const nextSun = getSunForDate(nextDay);
    const nextSunrise = nextSun?.sunrise || null;
    if (!todaySun?.sunrise || !todaySun?.sunset || !nextSunrise) return [];

    return buildChoghadiyaSlots(
      effectivePanchangDate,
      todaySun.sunrise,
      todaySun.sunset,
      nextSunrise
    );
  }, [effectivePanchangDate, todaySun, getSunForDate]);

  const activeSlotIndex = useMemo(() => {
    if (!isViewingToday || allChoghadiya.length === 0) return -1;
    const adjustedNow = nowMinutes < allChoghadiya[0].startMin ? nowMinutes + 1440 : nowMinutes;
    return allChoghadiya.findIndex((s) => adjustedNow >= s.startMin && adjustedNow < s.endMin);
  }, [isViewingToday, allChoghadiya, nowMinutes]);

  const selectionKey = `${toDateKey(selectedDate)}:${selectedCityId}`;
  const selectedSlotIdx =
    manualSlotSelection?.key === selectionKey
      ? manualSlotSelection.index
      : activeSlotIndex >= 0 ? activeSlotIndex : 0;
  const activeSlot = allChoghadiya[selectedSlotIdx] || null;

  const remainingMinutes = useMemo(() => {
    if (!activeSlot || selectedSlotIdx !== activeSlotIndex || !isViewingToday) return null;
    const adjustedNow = nowMinutes < allChoghadiya[0].startMin ? nowMinutes + 1440 : nowMinutes;
    return Math.max(0, Math.ceil(activeSlot.endMin - adjustedNow));
  }, [activeSlot, selectedSlotIdx, activeSlotIndex, isViewingToday, nowMinutes, allChoghadiya]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [calendarMonth]);

  const { monthlyParvs, monthlyKalyanaks } = useMemo(() => {
    const parvs = [];
    const kalyanaks = [];
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const p = getPanchangForDate(date);
      if (!p || p.events.length === 0) continue;
      const pItems = p.events.filter((e) => !isKalyanakEvent(e));
      const kItems = p.events.filter((e) => isKalyanakEvent(e));
      if (pItems.length > 0) {
        parvs.push({ date, items: pItems, fullMonth: p.fullMonth, fullPaksha: p.fullPaksha, full: p.full });
      }
      if (kItems.length > 0) {
        kalyanaks.push({ date, items: kItems, fullMonth: p.fullMonth, fullPaksha: p.fullPaksha, full: p.full });
      }
    }
    return { monthlyParvs: parvs, monthlyKalyanaks: kalyanaks };
  }, [calendarMonth]);

  const stepCalendarMonth = (delta) => {
    setCalendarMonth((prev) => {
      const next = new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
      const minMonth = new Date(MIN_SUPPORTED_DATE.getFullYear(), MIN_SUPPORTED_DATE.getMonth(), 1);
      const maxMonth = new Date(MAX_SUPPORTED_DATE.getFullYear(), MAX_SUPPORTED_DATE.getMonth(), 1);
      if (next < minMonth || next > maxMonth) return prev;
      return next;
    });
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 50) {
      stepCalendarMonth(dx < 0 ? 1 : -1);
    }
  };

  const originHost = typeof window !== 'undefined' ? window.location.host : 'jain-panchang.vercel.app';
  const webcalSimpleUrl = `webcal://${originHost}/simple.ics`;
  const webcalDetailedUrl = `webcal://${originHost}/detailed.ics`;

  const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
  const getSubscribeUrl = (webcalUrl) =>
    isIOS
      ? webcalUrl
      : `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcalUrl)}`;

  const modalData = modalDate ? getPanchangForDate(modalDate) : null;
  const modalSun = modalDate ? getSunForDate(modalDate) : null;

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${surfaceBg}`}
      style={{ fontSize: `${16 * scaleFactor}px`, fontFamily: "'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif" }}
    >
      <div className="max-w-md mx-auto px-4 pt-4 pb-28 space-y-4">
        {/* 2.4 Unified Banner Card with Jain Panchang + Persisted City Dropdown */}
        <section className={`rounded-[22px] p-4 border flex items-center gap-3.5 ${cardCls}`}>
          <DigambarJainFlag className="w-11 h-8" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h1 className={`${titleCls} truncate`}>Jain Panchang</h1>
                {activeTab !== 'about' && (
                  <select
                    aria-label="Select city"
                    value={selectedCityId}
                    onChange={handleCityChange}
                    className={`rounded-xl border px-2.5 py-1 text-[0.75em] font-semibold shrink-0 outline-none ${
                      isDark
                        ? 'bg-[#262320] border-[#3A3530] text-[#F5F2EB]'
                        : 'bg-[#FAF8F4] border-[#E5DEC9] text-[#1C1917]'
                    }`}
                  >
                    {[...CITIES]
                      .sort((a, b) => a.nameEn.localeCompare(b.nameEn))
                      .map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.nameEn}
                        </option>
                      ))}
                  </select>
                )}
            </div>
            <p className={`${bodyCls} text-[#B8860B] mt-0.5 truncate`}>
              {activeTab === 'about' ? 'Compiled by Dr Ankur Jain' : 'जय जिनेंद्र!'}
            </p>
          </div>
        </section>

        {/* ================================================================= */}
        {/* TAB 1: आज | TODAY                                                 */}
        {/* ================================================================= */}
        {activeTab === 'today' && (
          <>
            <div className="-mx-4 px-4 py-0.5">
              <div className="relative flex items-center justify-center min-h-[2rem] mb-1.5 px-1">
                <p className={`text-[0.75em] font-semibold tracking-wider ${mutedText}`}>
                  {MONTH_SHORT_LABELS[visibleMonth.getMonth()]} {visibleMonth.getFullYear()}
                </p>
                {!isViewingToday && (
                  <button
                    onClick={() => setSelectedDate(initialToday)}
                    className={`absolute right-1 min-h-[2rem] px-3 py-1 rounded-full ${captionCls} border transition shrink-0 text-[#B8860B] ${
                      isDark ? 'border-[#3A3530] bg-[#262320]' : 'border-[#E5DEC9] bg-white'
                    }`}
                  >
                    Go to Today
                  </button>
                )}
              </div>
              <div className="relative">
                <button
                  type="button"
                  aria-label="Scroll dates left"
                  onClick={() => carouselRef.current?.scrollBy({ left: -156, behavior: 'smooth' })}
                  className={`absolute left-0 top-1/2 -translate-y-1/2 z-10 flex h-7 w-7 items-center justify-center rounded-full border shadow-sm transition ${isDark ? 'border-[#51483A] bg-[#262320]/95 text-[#D4A017]' : 'border-[#E5DEC9] bg-white/95 text-[#9A7514]'}`}
                >
                  <ChevronLeft size={17} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  aria-label="Scroll dates right"
                  onClick={() => carouselRef.current?.scrollBy({ left: 156, behavior: 'smooth' })}
                  className={`absolute right-0 top-1/2 -translate-y-1/2 z-10 flex h-7 w-7 items-center justify-center rounded-full border shadow-sm transition ${isDark ? 'border-[#51483A] bg-[#262320]/95 text-[#D4A017]' : 'border-[#E5DEC9] bg-white/95 text-[#9A7514]'}`}
                >
                  <ChevronRight size={17} strokeWidth={2.2} />
                </button>
                <div
                  ref={carouselRef}
                  onScroll={handleDateCarouselScroll}
                  className="flex items-center gap-1.5 overflow-x-auto py-1 px-8 snap-x"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                {ALL_SUPPORTED_DATES.map((d) => {
                  const key = toDateKey(d);
                  const isSelected = key === toDateKey(selectedDate);
                  const isActualToday = key === toDateKey(systemToday);

                  return (
                    <button
                      key={key}
                      data-carousel-date={key.slice(0, 7)}
                      ref={isSelected ? selectedBtnRef : null}
                      onClick={() => setSelectedDate(d)}
                      className={`flex flex-col items-center justify-center rounded-xl transition-all shrink-0 w-12 py-2 snap-center ${
                        isSelected
                          ? 'bg-[#D4A017] text-white shadow-sm'
                          : isDark
                          ? 'hover:bg-[#2E2A26]'
                          : 'hover:bg-black/5'
                      }`}
                    >
                      <span className="text-[0.65em] font-medium uppercase tracking-wide">
                        {d.toLocaleDateString('en-IN', { weekday: 'short' })}
                      </span>
                      <span className="text-[0.95em] font-bold leading-tight mt-0.5">{d.getDate()}</span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-1 ${
                          isActualToday ? (isSelected ? 'bg-white' : 'bg-[#B8860B]') : 'bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
                </div>
              </div>
            </div>

            {todayData && todaySun ? (
              <section className={`rounded-[24px] p-5 border ${cardCls}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className={cardHeaderCls}>
                      {isViewingToday
                        ? `आज • ${selectedDate.toLocaleDateString('en-IN', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}`
                        : selectedDate.toLocaleDateString('en-IN', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                    </p>
                    {isBeforeSunrise && civilSun && (
                      <p className="text-[0.72em] font-medium text-[#C2410C] mt-1">
                        सूर्योदय से पूर्व • Before Sunrise ({civilSun.sunriseFormatted} तक)
                      </p>
                    )}
                    <h2 className={`${displayCls} mt-1.5`}>{todayData.full}</h2>
                    <p className={`${titleCls} text-[#B8860B] mt-1`}>
                      {todayData.fullMonth} {todayData.fullPaksha.replace(' पक्ष', '')}
                    </p>
                    <p className={`${captionCls} mt-1.5 normal-case tracking-normal`}>
                      वीर निर्वाण संवत {todayData.vns}
                    </p>
                    {isBeforeSunrise && civilData && (
                      <p className={`${bodyCls} font-semibold text-[#B8860B] mt-2`}>
                        सूर्योदय के बाद • After Sunrise: {civilData.full}
                      </p>
                    )}
                  </div>
                  <RealisticMoon dayNum={todayData.dayNum} isShukla={todayData.isShukla} />
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-current/10">
                  <div className="flex items-center gap-2">
                    <Sun className="w-5 h-5 text-[#B8860B] shrink-0" />
                    <div>
                      <p className={`${captionCls} normal-case tracking-normal`}>सूर्योदय • Sunrise</p>
                      <p className={bodyCls}>{todaySun.sunriseFormatted}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sunset className="w-5 h-5 text-[#B8860B] shrink-0" />
                    <div>
                      <p className={`${captionCls} normal-case tracking-normal`}>सूर्यास्त • Sunset</p>
                      <p className={bodyCls}>{todaySun.sunsetFormatted}</p>
                    </div>
                  </div>
                </div>

                {todayData.events.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-current/10">
                    {todayData.events.map((ev, i) => (
                      <button
                        key={i}
                        onClick={() => setModalDate(effectivePanchangDate)}
                        className={`px-3 py-1 rounded-full text-[0.75em] font-semibold transition ${
                          isKalyanakEvent(ev) ? kalyanakBadgeCls : parvBadgeCls
                        }`}
                      >
                        {ev}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <section className={`rounded-[24px] p-5 border text-center ${cardCls}`}>
                <p className="font-semibold">इस तिथि का डेटा उपलब्ध नहीं है।</p>
                <p className={`text-[0.75em] mt-1 ${mutedText}`}>
                  Supported range: 10 Nov 2026 – 31 Dec 2027
                </p>
              </section>
            )}

            {allChoghadiya.length > 0 && activeSlot && (
              <section className={`rounded-[24px] p-4 border ${cardCls}`}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className={cardHeaderCls}>चौघड़िया • Choghadiya</h2>
                  <span className={`text-[0.7em] font-medium ${mutedText}`}>{selectedCity.nameEn}</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { label: 'दिन • DAY', offset: 0 },
                    { label: 'रात्रि • NIGHT', offset: 8 },
                  ].map(({ label, offset }) => (
                    <div key={label}>
                      <p className={`text-[0.65em] font-medium tracking-wider mb-1.5 ${mutedText}`}>
                        {label}
                      </p>
                      <div className="grid grid-cols-8 gap-[2px]">
                        {allChoghadiya.slice(offset, offset + 8).map((slot, i) => {
                          const idx = offset + i;
                          const isSelected = idx === selectedSlotIdx;
                          const isLive = idx === activeSlotIndex;
                          const c = barColors[slot.color] || barColors.gray;
                          return (
                            <button
                              key={idx}
                              onClick={() => setManualSlotSelection({ key: selectionKey, index: idx })}
                              className={`h-16 rounded-[3px] flex flex-col items-center justify-center relative transition-all ${
                                c.bg
                              } text-white ${
                                isSelected
                                  ? '-translate-y-0.5 ring-2 ring-[#1C1917] dark:ring-white z-10'
                                  : 'opacity-85 hover:opacity-100'
                              }`}
                              title={`${slot.hi} (${slot.startStr} – ${slot.endStr})`}
                            >
                              <span
                                className="text-[0.6em] font-semibold whitespace-nowrap"
                                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                              >
                                {slot.hi}
                              </span>
                              {isLive && (
                                <span className="w-1 h-1 rounded-full bg-white absolute bottom-1" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 mt-3.5 pt-3 border-t border-current/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        (barColors[activeSlot.color] || barColors.gray).dot
                      }`}
                    />
                    <div className="truncate">
                      <p className="text-[0.9em] font-semibold truncate">
                        {activeSlot.hi} • {activeSlot.en}{' '}
                        {selectedSlotIdx === activeSlotIndex && isViewingToday ? (
                          <span className="text-[0.72em] font-medium text-[#C2410C] ml-1">LIVE</span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[0.75em] font-semibold">
                      {activeSlot.startStr} – {activeSlot.endStr}
                    </p>
                    {remainingMinutes !== null && (
                      <p className={`text-[0.72em] ${mutedText}`}>{remainingMinutes}m left</p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {todayData && allChoghadiya.length === 0 && (
              <section className={`rounded-[24px] p-4 border text-center ${cardCls}`}>
                <h2 className={cardHeaderCls}>चौघड़िया • Choghadiya</h2>
                <p className={`text-sm mt-2 ${mutedText}`}>
                  Choghadiya is unavailable because the required sunrise or sunset data is missing or invalid.
                </p>
              </section>
            )}

            {isViewingToday && hasTomorrowData && tomorrowData && tomorrowSun && (
              <div className={`w-full rounded-[24px] p-5 border text-left ${cardCls}`}>
                <p className={`${cardHeaderCls} whitespace-nowrap truncate`}>
                  कल • {tomorrowDate.toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
                <div className="flex items-end justify-between gap-3 mt-1.5">
                  <div className="min-w-0">
                    <h3 className={titleCls}>
                      {tomorrowData.fullMonth} {tomorrowData.fullPaksha.replace(' पक्ष', '')} {tomorrowData.full}
                    </h3>
                  </div>
                  <div className={`flex items-center gap-3 shrink-0 ${bodyCls} ${mutedText}`}>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Sun className="w-3.5 h-3.5 text-[#B8860B]" />
                      {tomorrowSun.sunriseFormatted}
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Sunset className="w-3.5 h-3.5 text-[#B8860B]" />
                      {tomorrowSun.sunsetFormatted}
                    </span>
                  </div>
                </div>
                {tomorrowData.events.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-current/10">
                    {tomorrowData.events.map((ev, i) => (
                      <span
                        key={i}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[0.75em] font-semibold ${
                          isKalyanakEvent(ev) ? kalyanakBadgeCls : parvBadgeCls
                        }`}
                      >
                        {ev}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 2: कैलेंडर | CALENDAR                                         */}
        {/* ================================================================= */}
        {activeTab === 'calendar' && (
          <div className="space-y-4">
            <section
              className={`rounded-[24px] p-4 border relative ${cardCls}`}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => stepCalendarMonth(-1)}
                  className="p-2 rounded-xl hover:bg-black/5 transition"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setMonthPickerOpen((v) => !v)}
                  className="text-[1.05em] font-bold tracking-tight px-3 py-1 rounded-xl hover:bg-black/5 transition"
                >
                  {calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </button>
                <button
                  onClick={() => stepCalendarMonth(1)}
                  className="p-2 rounded-xl hover:bg-black/5 transition"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {monthPickerOpen && (
                <div className={`mb-4 p-3 rounded-2xl border ${cardCls}`}>
                  <div className="flex items-center justify-between mb-2">
                    <button
                      onClick={() =>
                        setCalendarMonth((prev) => new Date(Math.max(2026, prev.getFullYear() - 1), prev.getMonth(), 1))
                      }
                      className="p-1.5 rounded-lg hover:bg-black/5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-bold text-[0.9em]">{calendarMonth.getFullYear()}</span>
                    <button
                      onClick={() =>
                        setCalendarMonth((prev) => new Date(Math.min(2027, prev.getFullYear() + 1), prev.getMonth(), 1))
                      }
                      className="p-1.5 rounded-lg hover:bg-black/5"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MONTH_SHORT_LABELS.map((label, mIdx) => {
                      const target = new Date(calendarMonth.getFullYear(), mIdx, 1);
                      const valid =
                        target >= new Date(MIN_SUPPORTED_DATE.getFullYear(), MIN_SUPPORTED_DATE.getMonth(), 1) &&
                        target <= new Date(MAX_SUPPORTED_DATE.getFullYear(), MAX_SUPPORTED_DATE.getMonth(), 1);
                      const active = calendarMonth.getMonth() === mIdx;
                      return (
                        <button
                          key={label}
                          disabled={!valid}
                          onClick={() => {
                            setCalendarMonth(target);
                            setMonthPickerOpen(false);
                          }}
                          className={`py-2 rounded-xl text-[0.78em] font-semibold transition ${
                            active
                              ? 'bg-[#D4A017] text-white'
                              : valid
                              ? 'hover:bg-black/5'
                              : 'opacity-30 cursor-not-allowed'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className={`grid grid-cols-7 text-center text-[0.72em] font-medium mb-1 ${mutedText}`}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
                  <div key={w} className="py-1">{w}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-y-0.5 gap-x-0.5">
                {calendarDays.map((d, idx) => {
                  const rowBorder = idx >= 7 ? (isDark ? 'border-t border-[#2E2A26]/70' : 'border-t border-[#EFEBE3]/80') : '';
                  if (!d) return <div key={`empty-${idx}`} className={rowBorder} />;
                  const inRange = isDateInRange(d);
                  const p = inRange ? getPanchangForDate(d) : null;
                  const hasParv = p && p.events.some((e) => !isKalyanakEvent(e));
                  const hasKal = p && p.events.some((e) => isKalyanakEvent(e));
                  const isTodayCell = toDateKey(d) === toDateKey(systemToday);
                  return (
                    <button
                      key={toDateKey(d)}
                      disabled={!inRange}
                      onClick={() => setModalDate(d)}
                      className={`min-h-[4.3rem] min-w-0 overflow-hidden py-1.5 px-0.5 rounded-xl flex flex-col items-center justify-between gap-0.5 transition ${rowBorder} ${
                        !inRange
                          ? 'opacity-25 cursor-not-allowed'
                          : isTodayCell
                          ? isDark
                            ? 'bg-[#3A2B12] ring-1 ring-[#D4A017]'
                            : 'bg-[#FEF3C7] ring-1 ring-[#B8860B]'
                          : isDark
                          ? 'hover:bg-[#2E2A26]'
                          : 'hover:bg-black/5'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-0.5 w-full">
                        <span className="text-[0.85em] font-bold leading-none">{d.getDate()}</span>
                        {p && (
                          <RealisticMoon
                            dayNum={p.dayNum}
                            isShukla={p.isShukla}
                            className="w-2.5 h-2.5 shrink-0"
                          />
                        )}
                      </div>
                      {p && (
                        <div className={`text-[0.62em] leading-[1.15] text-center break-words w-full ${mutedText}`}>
                          <div>{p.tithiPrefix}</div>
                          <div className="font-semibold">{p.hindiTithi}</div>
                        </div>
                      )}
                      <div className="flex items-center justify-center gap-1 h-1.5">
                        {hasParv && <span className="w-1.5 h-1.5 rounded-full bg-[#B91C1C]" />}
                        {hasKal && <span className="w-1.5 h-1.5 rounded-full bg-[#B8860B]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Split Section 1: पर्व */}
            <section className={`rounded-[24px] p-4 border ${cardCls}`}>
              <h3 className="text-[0.9em] font-semibold mb-2.5 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C]" />
                पर्व
              </h3>
              {monthlyParvs.length > 0 ? (
                <div className="divide-y divide-current/10">
                  {monthlyParvs.map((item) => (
                    <button
                      key={`parv-${toDateKey(item.date)}`}
                      onClick={() => setModalDate(item.date)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-black/5 rounded-lg px-1.5 transition"
                    >
                      <div className={`w-11 text-center rounded-xl py-1 shrink-0 ${isDark ? 'bg-[#3B1818]' : 'bg-[#FEE2E2]'}`}>
                        <p className={`text-[0.9em] font-bold leading-none ${isDark ? 'text-[#FCA5A5]' : 'text-[#991B1B]'}`}>
                          {item.date.getDate()}
                        </p>
                        <p className={`text-[0.65em] font-medium uppercase mt-0.5 ${isDark ? 'text-[#F87171]' : 'text-[#B91C1C]'}`}>
                          {item.date.toLocaleDateString('en-IN', { month: 'short' })}
                        </p>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[0.9em] font-semibold truncate">{item.items.join(', ')}</p>
                        <p className={`text-[0.75em] ${mutedText}`}>
                          {item.fullMonth} {item.fullPaksha.replace(' पक्ष', '')} {item.full}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#A8A29E] shrink-0" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className={`text-[0.75em] italic ${mutedText}`}>इस माह कोई पर्व नहीं है।</p>
              )}
            </section>

            {/* Split Section 2: कल्याणक */}
            <section className={`rounded-[24px] p-4 border ${cardCls}`}>
              <h3 className="text-[0.9em] font-semibold mb-2.5 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B8860B]" />
                कल्याणक
              </h3>
              {monthlyKalyanaks.length > 0 ? (
                <div className="divide-y divide-current/10">
                  {monthlyKalyanaks.map((item) => (
                    <button
                      key={`kal-${toDateKey(item.date)}`}
                      onClick={() => setModalDate(item.date)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-black/5 rounded-lg px-1.5 transition"
                    >
                      <div className={`w-11 text-center rounded-xl py-1 shrink-0 ${isDark ? 'bg-[#3A2B12]' : 'bg-[#FEF3C7]'}`}>
                        <p className={`text-[0.9em] font-bold leading-none ${isDark ? 'text-[#FCD34D]' : 'text-[#92400E]'}`}>
                          {item.date.getDate()}
                        </p>
                        <p className={`text-[0.65em] font-medium uppercase mt-0.5 ${isDark ? 'text-[#FBBF24]' : 'text-[#B8860B]'}`}>
                          {item.date.toLocaleDateString('en-IN', { month: 'short' })}
                        </p>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[0.9em] font-semibold">{item.items.join(' • ')}</p>
                        <p className={`text-[0.75em] ${mutedText}`}>
                          {item.fullMonth} {item.fullPaksha.replace(' पक्ष', '')} {item.full}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#A8A29E] shrink-0" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className={`text-[0.75em] italic ${mutedText}`}>इस माह कोई कल्याणक नहीं है।</p>
              )}
            </section>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: जानकारी | ABOUT                                             */}
        {/* ================================================================= */}
        {activeTab === 'about' && (
          <div className="space-y-4">
            <section className={`rounded-[24px] p-4 border space-y-4 ${cardCls}`}>
              <div>
                <h2 className={`${aboutCardHeaderCls} mb-2`}>
                  <Type className="w-4 h-4 text-[#B8860B]" />
                  Text Size
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { size: 'small', label: 'Small', px: '13px' },
                    { size: 'medium', label: 'Medium', px: '15px' },
                    { size: 'large', label: 'Large', px: '18px' },
                  ].map(({ size, label, px }) => (
                    <button
                      key={size}
                      onClick={() => setTextScale(size)}
                      style={{ fontSize: px }}
                      className={`h-9 rounded-xl font-semibold border transition leading-none ${
                        textScale === size
                          ? 'bg-[#D4A017] text-white border-[#D4A017]'
                          : 'border-current/15 hover:bg-black/5'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-current/10">
                <h2 className={`${aboutCardHeaderCls} mb-2`}>
                  {isDark ? <Moon className="w-4 h-4 text-[#D4A017]" /> : <Sun className="w-4 h-4 text-[#B8860B]" />}
                  Appearance
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {['light', 'dark'].map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setTheme(mode)}
                      className={`h-9 rounded-xl text-[0.75em] font-semibold capitalize border transition ${
                        theme === mode
                          ? 'bg-[#D4A017] text-white border-[#D4A017]'
                          : 'border-current/15 hover:bg-black/5'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className={`rounded-[24px] p-4 border space-y-3 ${cardCls}`}>
              <h2 className={aboutCardHeaderCls}>
                <Download className="w-4 h-4 text-[#B8860B]" />
                Add to Phone Calendar
              </h2>

              <div className="p-3 rounded-2xl border border-current/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[0.9em] font-semibold">Simple Calendar</p>
                  <p className={`text-[0.75em] ${mutedText}`}>
                    2027 के सभी प्रमुख पर्व और 24 तीर्थंकरों के जन्म एवं मोक्ष कल्याणक शामिल हैं।
                  </p>
                </div>
                <a
                  href={getSubscribeUrl(webcalSimpleUrl)}
                  target={isIOS ? undefined : '_blank'}
                  rel={isIOS ? undefined : 'noopener noreferrer'}
                  className="inline-flex items-center justify-center w-[88px] h-9 px-3 rounded-xl bg-[#D4A017] text-white text-[0.75em] font-semibold leading-none shrink-0"
                >
                  Add
                </a>
              </div>

              <div className="p-3 rounded-2xl border border-current/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[0.9em] font-semibold">Detailed Calendar</p>
                  <p className={`text-[0.75em] ${mutedText}`}>
                    2027 की दैनिक तिथि, सभी प्रमुख पर्व और 24 तीर्थंकरों के सभी कल्याणक शामिल हैं।
                  </p>
                </div>
                <a
                  href={getSubscribeUrl(webcalDetailedUrl)}
                  target={isIOS ? undefined : '_blank'}
                  rel={isIOS ? undefined : 'noopener noreferrer'}
                  className="inline-flex items-center justify-center w-[88px] h-9 px-3 rounded-xl bg-[#D4A017] text-white text-[0.75em] font-semibold leading-none shrink-0"
                >
                  Add
                </a>
              </div>           
            </section>

            {Capacitor.isNativePlatform() && (
              <section className={`rounded-[24px] p-4 border space-y-3 ${cardCls}`}>
                <h2 className={aboutCardHeaderCls}>Daily Panchang Notification</h2>
                <p className={`text-[0.75em] ${mutedText}`}>Get tomorrow's tithi, selected city's sunrise and sunset, Parv and Kalyanak every evening at 8:00 PM.</p>
                <button onClick={handleNotificationToggle} className="w-full rounded-xl bg-[#D4A017] text-white px-4 py-3 text-[0.85em] font-semibold">
                  {notificationsEnabled ? 'Turn off 8:00 PM notifications' : 'Enable 8:00 PM notifications'}
                </button>
              </section>
            )}

            <section className={`rounded-[24px] p-4 border space-y-3 ${cardCls}`}>
              <h2 className={aboutCardHeaderCls}>
                <Smartphone className="w-4 h-4 text-[#B8860B]" />
                Save App to Your Phone
              </h2>
              <div className="p-3 rounded-2xl border border-current/10">
                <p className="text-[0.9em] font-semibold mb-1">iPhone (Safari)</p>
                <ol className={`text-[0.75em] list-decimal list-inside space-y-1 ${mutedText}`}>
                  <li>Tap the <strong>Share</strong> icon at the bottom of Safari.</li>
                  <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> in the top-right corner.</li>
                </ol>
              </div>

              <div className="p-3 rounded-2xl border border-current/10">
                <p className="text-[0.9em] font-semibold mb-1">Android (Chrome)</p>
                <ol className={`text-[0.75em] list-decimal list-inside space-y-1 ${mutedText}`}>
                  <li>Tap the <strong>Menu (⋮)</strong> icon in the top-right corner.</li>
                  <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
                  <li>Confirm to place the icon on your home screen.</li>
                </ol>
              </div>
            </section>

            <section className={`rounded-[24px] p-4 border ${cardCls}`}>
              <h2 className={`${aboutCardHeaderCls} mb-1`}>
                <Mail className="w-4 h-4 text-[#B8860B]" />
                Support
              </h2>
              <p className={`text-[0.75em] ${mutedText}`}>
                For any queries and suggestions, write to{' '}
                <a
                  href="mailto:jainseedpublishing@gmail.com"
                  className="text-[#B8860B] font-semibold underline"
                >
                  jainseedpublishing@gmail.com
                </a>
                .
              </p>
              <div className="mt-3 pt-3 border-t border-current/10">
                <button type="button" onClick={async () => {
                  const shareData = {
                    title: 'Jain Panchang',
                    text: 'जैन पंचांग 2027 – जानें प्रतिदिन की तिथि, पर्व और तीर्थंकर कल्याणक, साथ ही भारत के प्रमुख शहरों में सूर्योदय और सूर्यास्त का समय।',
                    url: window.location.origin,
                  };
                  if (navigator.share) {
                    try { await navigator.share(shareData); return; }
                    catch (error) { if (error?.name === 'AbortError') return; }
                  }
                  try {
                    await navigator.clipboard.writeText(shareData.url);
                    window.alert('Jain Panchang link copied. You can now share it.');
                  } catch {
                    window.prompt('Copy this Jain Panchang link to share:', shareData.url);
                  }
                }} className="w-full h-9 inline-flex items-center justify-center rounded-xl bg-[#D4A017] text-white px-4 text-[0.75em] font-semibold">
                  Share Jain Panchang app with Others
                </button>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Date Detail Modal */}
      {modalDate && modalData && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalDate(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-w-sm rounded-[24px] p-5 border ${cardCls}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className={cardHeaderCls}>
                  {modalDate.toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
                <h2 className="text-[1.4em] font-bold tracking-tight mt-0.5">{modalData.full}</h2>
                <p className="text-[0.85em] font-semibold text-[#B8860B]">
                  {modalData.fullMonth} {modalData.fullPaksha.replace(' पक्ष', '')} • वीर निर्वाण संवत {modalData.vns}
                </p>
              </div>
              <button
                onClick={() => setModalDate(null)}
                className="p-1.5 rounded-full hover:bg-black/10 transition"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalSun && (
              <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-current/10 text-[0.82em]">
                <div>
                  <span className={mutedText}>सूर्योदय: </span>
                  <span className="font-semibold">{modalSun.sunriseFormatted}</span>
                </div>
                <div>
                  <span className={mutedText}>सूर्यास्त: </span>
                  <span className="font-semibold">{modalSun.sunsetFormatted}</span>
                </div>
              </div>
            )}

            {modalData.events.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-4 pt-3 border-t border-current/10">
                {modalData.events.map((ev, i) => (
                  <span
                    key={i}
                    className={`px-2.5 py-1 rounded-full text-[0.75em] font-semibold ${
                      isKalyanakEvent(ev) ? kalyanakBadgeCls : parvBadgeCls
                    }`}
                  >
                    {ev}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Width Fixed Frosted Glass Bottom Navigation Bar */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl border-t shadow-[0_-4px_20px_rgba(28,25,23,0.04)] ${
          isDark ? 'bg-[#1C1A18]/90 border-[#2E2A26]' : 'bg-white/90 border-[#EFEBE3]'
        }`}
      >
        <nav className="max-w-md mx-auto grid grid-cols-3 py-2 px-3">
          {[
            { id: 'today', label: 'आज', icon: Sun },
            { id: 'calendar', label: 'कैलेंडर', icon: CalendarIcon },
            { id: 'about', label: 'जानकारी', icon: Info },
          ].map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => handleTabChange(id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-[0.75em] font-semibold transition-all ${
                  active
                    ? isDark
                      ? 'text-[#D4A017] bg-[#2E2A26]'
                      : 'text-[#B8860B] bg-[#FAF8F4]'
                    : mutedText
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : ''}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
      <Analytics />
    </div>
  );
}