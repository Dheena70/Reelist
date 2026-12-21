const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const COUNTRY_NAMES = {
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  JP: 'Japan',
  KR: 'South Korea',
  FR: 'France',
  ES: 'Spain',
  DE: 'Germany',
  IT: 'Italy',
  CN: 'China',
  AE: 'UAE',
  SG: 'Singapore',
};

const LANG_COUNTRY_MAP = {
  ta: 'India',
  te: 'India',
  hi: 'India',
  ml: 'India',
  kn: 'India',
  bn: 'India',
  mr: 'India',
  pa: 'India',
  gu: 'India',
  or: 'India',
  en: 'United States',
  ja: 'Japan',
  ko: 'South Korea',
  fr: 'France',
  es: 'Spain',
  de: 'Germany',
  it: 'Italy',
};

export function getTodayLocalIso(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateParts(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return {
    year,
    month,
    day,
    iso: `${match[1]}-${match[2]}-${match[3]}`,
  };
}

/**
 * Classifies a movie as released (release_date <= today) vs upcoming (release_date > today)
 * using the local India calendar date so future titles never appear as currently running.
 */
export function isUpcomingByDate(movieOrDate, referenceDate = new Date()) {
  const raw = typeof movieOrDate === 'string'
    ? movieOrDate
    : (movieOrDate?.release_date || movieOrDate?.first_air_date);
  const parsed = parseIsoDateParts(raw);
  if (!parsed) return false;
  return parsed.iso > getTodayLocalIso(referenceDate);
}

export function isReleasedByDate(movieOrDate, referenceDate = new Date()) {
  const raw = typeof movieOrDate === 'string'
    ? movieOrDate
    : (movieOrDate?.release_date || movieOrDate?.first_air_date);
  const parsed = parseIsoDateParts(raw);
  if (!parsed) return false;
  return parsed.iso <= getTodayLocalIso(referenceDate);
}

export function formatFullReleaseDisplay(dateStr, regionLabel = 'India') {
  const parts = parseIsoDateParts(dateStr);
  if (!parts) return dateStr || 'Release Date N/A';
  const monthName = MONTH_NAMES_FULL[parts.month - 1];
  return `${parts.day} ${monthName} ${parts.year} (${regionLabel})`;
}

function pickRegionReleaseDate(releaseResults, countryCode) {
  if (!Array.isArray(releaseResults) || !countryCode) return null;
  const countryEntry = releaseResults.find((r) => r?.iso_3166_1 === countryCode);
  const dates = Array.isArray(countryEntry?.release_dates) ? countryEntry.release_dates : [];
  if (dates.length === 0) return null;

  // Prefer Theatrical (3) > Limited Theatrical (2) > Digital (4) > Physical (5) > TV (6)
  // Avoid Premiere (1) when real theatrical dates are present so festival premieres don't replace release dates.
  const priorityTypes = [3, 2, 4, 5, 6, 1];
  for (const t of priorityTypes) {
    const matches = dates
      .filter((d) => d?.type === t && parseIsoDateParts(d.release_date))
      .sort((a, b) => a.release_date.localeCompare(b.release_date));
    if (matches.length > 0) {
      return {
        iso: parseIsoDateParts(matches[0].release_date).iso,
        type: t,
        countryCode,
      };
    }
  }
  return null;
}

/**
 * Resolves the most accurate theatrical release date and region label from TMDB movie/TV details.
 * Uses country-specific release_dates (preferring India theatrical type 3/2, then US/origin theatrical)
 * instead of blindly assuming global earliest release_date belongs to US.
 */
export function resolveReleaseInfo(details) {
  if (!details) {
    return { date: null, regionLabel: 'India', fullDisplay: 'Release Date N/A', isIndiaTheatrical: false };
  }

  const releaseResults = details?.release_dates?.results;
  const langCode = (details?.original_language || 'en').toLowerCase();
  const originCountry = Array.isArray(details?.origin_country) ? details.origin_country[0] : null;

  const inPick = pickRegionReleaseDate(releaseResults, 'IN');
  if (inPick && (inPick.type === 3 || inPick.type === 2)) {
    return {
      date: inPick.iso,
      regionLabel: 'India',
      fullDisplay: formatFullReleaseDisplay(inPick.iso, 'India'),
      isIndiaTheatrical: true,
    };
  }

  const fallbackCountryCode =
    originCountry ||
    (langCode === 'en' ? 'US' : ['ta', 'te', 'hi', 'ml', 'kn', 'bn', 'mr'].includes(langCode) ? 'IN' : null);

  if (fallbackCountryCode) {
    const homePick = pickRegionReleaseDate(releaseResults, fallbackCountryCode);
    if (homePick && (homePick.type === 3 || homePick.type === 2 || homePick.type === 4)) {
      const label = COUNTRY_NAMES[fallbackCountryCode] || LANG_COUNTRY_MAP[langCode] || 'India';
      return {
        date: homePick.iso,
        regionLabel: label,
        fullDisplay: formatFullReleaseDisplay(homePick.iso, label),
        isIndiaTheatrical: fallbackCountryCode === 'IN',
      };
    }
  }

  if (inPick) {
    return {
      date: inPick.iso,
      regionLabel: 'India',
      fullDisplay: formatFullReleaseDisplay(inPick.iso, 'India'),
      isIndiaTheatrical: false,
    };
  }

  const rawDate = details?.release_date || details?.first_air_date;
  const parsed = parseIsoDateParts(rawDate);
  const label = (originCountry && COUNTRY_NAMES[originCountry]) || LANG_COUNTRY_MAP[langCode] || 'India';
  return {
    date: parsed?.iso || rawDate || null,
    regionLabel: label,
    fullDisplay: formatFullReleaseDisplay(parsed?.iso || rawDate, label),
    isIndiaTheatrical: false,
  };
}
