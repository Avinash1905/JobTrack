export interface TechHubRecord {
  id: string;
  city: string;
  region: string;
  country: string;
  countryCode: string;
  timezone: string;
  utcOffsetMinutes: number;
  currency: string;
  colaIndex: number; // 100 = US National Urban Baseline; NYC = 148, SF = 152, Bengaluru = 38
  rentIndex: number;
  purchasingPowerIndex: number;
  remoteTier: 'tier-1-global' | 'tier-2-hub' | 'tier-3-emerging';
  aliases: string[];
  lat: number;
  lon: number;
}

export const TECH_HUB_DIRECTORY: readonly TechHubRecord[] = [
  {
    id: 'us-sf',
    city: 'San Francisco',
    region: 'CA',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/Los_Angeles',
    utcOffsetMinutes: -480,
    currency: 'USD',
    colaIndex: 152,
    rentIndex: 178,
    purchasingPowerIndex: 138,
    remoteTier: 'tier-1-global',
    aliases: ['sf', 'san francisco', 'bay area', 'silicon valley', 'palo alto', 'mountain view', 'san jose'],
    lat: 37.7749,
    lon: -122.4194,
  },
  {
    id: 'us-nyc',
    city: 'New York',
    region: 'NY',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/New_York',
    utcOffsetMinutes: -300,
    currency: 'USD',
    colaIndex: 148,
    rentIndex: 172,
    purchasingPowerIndex: 134,
    remoteTier: 'tier-1-global',
    aliases: ['nyc', 'new york', 'manhattan', 'brooklyn', 'ny'],
    lat: 40.7128,
    lon: -74.006,
  },
  {
    id: 'us-sea',
    city: 'Seattle',
    region: 'WA',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/Los_Angeles',
    utcOffsetMinutes: -480,
    currency: 'USD',
    colaIndex: 131,
    rentIndex: 144,
    purchasingPowerIndex: 145,
    remoteTier: 'tier-1-global',
    aliases: ['seattle', 'bellevue', 'redmond', 'wa'],
    lat: 47.6062,
    lon: -122.3321,
  },
  {
    id: 'us-aus',
    city: 'Austin',
    region: 'TX',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/Chicago',
    utcOffsetMinutes: -360,
    currency: 'USD',
    colaIndex: 109,
    rentIndex: 118,
    purchasingPowerIndex: 149,
    remoteTier: 'tier-2-hub',
    aliases: ['austin', 'atx', 'tx'],
    lat: 30.2672,
    lon: -97.7431,
  },
  {
    id: 'us-bos',
    city: 'Boston',
    region: 'MA',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/New_York',
    utcOffsetMinutes: -300,
    currency: 'USD',
    colaIndex: 134,
    rentIndex: 152,
    purchasingPowerIndex: 131,
    remoteTier: 'tier-1-global',
    aliases: ['boston', 'cambridge', 'ma'],
    lat: 42.3601,
    lon: -71.0589,
  },
  {
    id: 'us-chi',
    city: 'Chicago',
    region: 'IL',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/Chicago',
    utcOffsetMinutes: -360,
    currency: 'USD',
    colaIndex: 112,
    rentIndex: 116,
    purchasingPowerIndex: 135,
    remoteTier: 'tier-2-hub',
    aliases: ['chicago', 'chi', 'il'],
    lat: 41.8781,
    lon: -87.6298,
  },
  {
    id: 'us-den',
    city: 'Denver',
    region: 'CO',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/Denver',
    utcOffsetMinutes: -420,
    currency: 'USD',
    colaIndex: 114,
    rentIndex: 121,
    purchasingPowerIndex: 132,
    remoteTier: 'tier-2-hub',
    aliases: ['denver', 'boulder', 'co'],
    lat: 39.7392,
    lon: -104.9903,
  },
  {
    id: 'us-atl',
    city: 'Atlanta',
    region: 'GA',
    country: 'United States',
    countryCode: 'US',
    timezone: 'America/New_York',
    utcOffsetMinutes: -300,
    currency: 'USD',
    colaIndex: 103,
    rentIndex: 109,
    purchasingPowerIndex: 136,
    remoteTier: 'tier-2-hub',
    aliases: ['atlanta', 'atl', 'ga'],
    lat: 33.749,
    lon: -84.388,
  },
  {
    id: 'ca-tor',
    city: 'Toronto',
    region: 'ON',
    country: 'Canada',
    countryCode: 'CA',
    timezone: 'America/Toronto',
    utcOffsetMinutes: -300,
    currency: 'CAD',
    colaIndex: 108,
    rentIndex: 119,
    purchasingPowerIndex: 106,
    remoteTier: 'tier-1-global',
    aliases: ['toronto', 'yyz', 'waterloo', 'gta'],
    lat: 43.6532,
    lon: -79.3832,
  },
  {
    id: 'ca-van',
    city: 'Vancouver',
    region: 'BC',
    country: 'Canada',
    countryCode: 'CA',
    timezone: 'America/Vancouver',
    utcOffsetMinutes: -480,
    currency: 'CAD',
    colaIndex: 112,
    rentIndex: 125,
    purchasingPowerIndex: 102,
    remoteTier: 'tier-2-hub',
    aliases: ['vancouver', 'yvr', 'bc'],
    lat: 49.2827,
    lon: -123.1207,
  },
  {
    id: 'ca-mtl',
    city: 'Montreal',
    region: 'QC',
    country: 'Canada',
    countryCode: 'CA',
    timezone: 'America/Toronto',
    utcOffsetMinutes: -300,
    currency: 'CAD',
    colaIndex: 94,
    rentIndex: 88,
    purchasingPowerIndex: 112,
    remoteTier: 'tier-2-hub',
    aliases: ['montreal', 'mtl', 'yul'],
    lat: 45.5017,
    lon: -73.5673,
  },
  {
    id: 'gb-lon',
    city: 'London',
    region: 'Greater London',
    country: 'United Kingdom',
    countryCode: 'GB',
    timezone: 'Europe/London',
    utcOffsetMinutes: 0,
    currency: 'GBP',
    colaIndex: 128,
    rentIndex: 141,
    purchasingPowerIndex: 104,
    remoteTier: 'tier-1-global',
    aliases: ['london', 'ldn', 'uk'],
    lat: 51.5072,
    lon: -0.1276,
  },
  {
    id: 'ie-dub',
    city: 'Dublin',
    region: 'Leinster',
    country: 'Ireland',
    countryCode: 'IE',
    timezone: 'Europe/Dublin',
    utcOffsetMinutes: 0,
    currency: 'EUR',
    colaIndex: 118,
    rentIndex: 132,
    purchasingPowerIndex: 108,
    remoteTier: 'tier-1-global',
    aliases: ['dublin', 'dub'],
    lat: 53.3498,
    lon: -6.2603,
  },
  {
    id: 'de-ber',
    city: 'Berlin',
    region: 'Berlin',
    country: 'Germany',
    countryCode: 'DE',
    timezone: 'Europe/Berlin',
    utcOffsetMinutes: 60,
    currency: 'EUR',
    colaIndex: 96,
    rentIndex: 94,
    purchasingPowerIndex: 118,
    remoteTier: 'tier-1-global',
    aliases: ['berlin', 'ber'],
    lat: 52.52,
    lon: 13.405,
  },
  {
    id: 'de-mun',
    city: 'Munich',
    region: 'Bavaria',
    country: 'Germany',
    countryCode: 'DE',
    timezone: 'Europe/Berlin',
    utcOffsetMinutes: 60,
    currency: 'EUR',
    colaIndex: 109,
    rentIndex: 115,
    purchasingPowerIndex: 121,
    remoteTier: 'tier-2-hub',
    aliases: ['munich', 'munchen', 'muenchen'],
    lat: 48.1351,
    lon: 11.582,
  },
  {
    id: 'nl-ams',
    city: 'Amsterdam',
    region: 'North Holland',
    country: 'Netherlands',
    countryCode: 'NL',
    timezone: 'Europe/Amsterdam',
    utcOffsetMinutes: 60,
    currency: 'EUR',
    colaIndex: 111,
    rentIndex: 118,
    purchasingPowerIndex: 116,
    remoteTier: 'tier-1-global',
    aliases: ['amsterdam', 'ams'],
    lat: 52.3676,
    lon: 4.9041,
  },
  {
    id: 'fr-par',
    city: 'Paris',
    region: 'Ile-de-France',
    country: 'France',
    countryCode: 'FR',
    timezone: 'Europe/Paris',
    utcOffsetMinutes: 60,
    currency: 'EUR',
    colaIndex: 115,
    rentIndex: 112,
    purchasingPowerIndex: 105,
    remoteTier: 'tier-1-global',
    aliases: ['paris', 'par'],
    lat: 48.8566,
    lon: 2.3522,
  },
  {
    id: 'ch-zur',
    city: 'Zurich',
    region: 'Zurich',
    country: 'Switzerland',
    countryCode: 'CH',
    timezone: 'Europe/Zurich',
    utcOffsetMinutes: 60,
    currency: 'CHF',
    colaIndex: 162,
    rentIndex: 149,
    purchasingPowerIndex: 158,
    remoteTier: 'tier-1-global',
    aliases: ['zurich', 'zuerich', 'zrh'],
    lat: 47.3769,
    lon: 8.5417,
  },
  {
    id: 'se-sto',
    city: 'Stockholm',
    region: 'Stockholm',
    country: 'Sweden',
    countryCode: 'SE',
    timezone: 'Europe/Stockholm',
    utcOffsetMinutes: 60,
    currency: 'SEK',
    colaIndex: 103,
    rentIndex: 99,
    purchasingPowerIndex: 114,
    remoteTier: 'tier-2-hub',
    aliases: ['stockholm', 'sto'],
    lat: 59.3293,
    lon: 18.0686,
  },
  {
    id: 'pl-waw',
    city: 'Warsaw',
    region: 'Masovian',
    country: 'Poland',
    countryCode: 'PL',
    timezone: 'Europe/Warsaw',
    utcOffsetMinutes: 60,
    currency: 'PLN',
    colaIndex: 66,
    rentIndex: 64,
    purchasingPowerIndex: 94,
    remoteTier: 'tier-2-hub',
    aliases: ['warsaw', 'warszawa', 'waw'],
    lat: 52.2297,
    lon: 21.0122,
  },
  {
    id: 'es-bcn',
    city: 'Barcelona',
    region: 'Catalonia',
    country: 'Spain',
    countryCode: 'ES',
    timezone: 'Europe/Madrid',
    utcOffsetMinutes: 60,
    currency: 'EUR',
    colaIndex: 87,
    rentIndex: 84,
    purchasingPowerIndex: 95,
    remoteTier: 'tier-2-hub',
    aliases: ['barcelona', 'bcn'],
    lat: 41.3874,
    lon: 2.1686,
  },
  {
    id: 'pt-lis',
    city: 'Lisbon',
    region: 'Lisbon',
    country: 'Portugal',
    countryCode: 'PT',
    timezone: 'Europe/Lisbon',
    utcOffsetMinutes: 0,
    currency: 'EUR',
    colaIndex: 78,
    rentIndex: 82,
    purchasingPowerIndex: 84,
    remoteTier: 'tier-2-hub',
    aliases: ['lisbon', 'lisboa', 'lis'],
    lat: 38.7223,
    lon: -9.1393,
  },
  {
    id: 'in-blr',
    city: 'Bengaluru',
    region: 'Karnataka',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    currency: 'INR',
    colaIndex: 38,
    rentIndex: 31,
    purchasingPowerIndex: 88,
    remoteTier: 'tier-1-global',
    aliases: ['bengaluru', 'bangalore', 'blr', 'electronic city', 'whitefield'],
    lat: 12.9716,
    lon: 77.5946,
  },
  {
    id: 'in-hyd',
    city: 'Hyderabad',
    region: 'Telangana',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    currency: 'INR',
    colaIndex: 34,
    rentIndex: 27,
    purchasingPowerIndex: 86,
    remoteTier: 'tier-2-hub',
    aliases: ['hyderabad', 'hyd', 'hitec city', 'gachibowli'],
    lat: 17.385,
    lon: 78.4867,
  },
  {
    id: 'in-pun',
    city: 'Pune',
    region: 'Maharashtra',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    currency: 'INR',
    colaIndex: 33,
    rentIndex: 25,
    purchasingPowerIndex: 84,
    remoteTier: 'tier-2-hub',
    aliases: ['pune', 'hinjewadi', 'pnq'],
    lat: 18.5204,
    lon: 73.8567,
  },
  {
    id: 'in-del',
    city: 'Gurugram',
    region: 'Haryana',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    currency: 'INR',
    colaIndex: 37,
    rentIndex: 32,
    purchasingPowerIndex: 83,
    remoteTier: 'tier-2-hub',
    aliases: ['gurugram', 'gurgaon', 'noida', 'delhi ncr', 'new delhi'],
    lat: 28.4595,
    lon: 77.0266,
  },
  {
    id: 'in-bom',
    city: 'Mumbai',
    region: 'Maharashtra',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    currency: 'INR',
    colaIndex: 42,
    rentIndex: 41,
    purchasingPowerIndex: 79,
    remoteTier: 'tier-2-hub',
    aliases: ['mumbai', 'navi mumbai', 'thane', 'bom'],
    lat: 19.076,
    lon: 72.8777,
  },
  {
    id: 'in-maa',
    city: 'Chennai',
    region: 'Tamil Nadu',
    country: 'India',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    currency: 'INR',
    colaIndex: 32,
    rentIndex: 24,
    purchasingPowerIndex: 82,
    remoteTier: 'tier-2-hub',
    aliases: ['chennai', 'maa', 'omr'],
    lat: 13.0827,
    lon: 80.2707,
  },
  {
    id: 'sg-sin',
    city: 'Singapore',
    region: 'Central',
    country: 'Singapore',
    countryCode: 'SG',
    timezone: 'Asia/Singapore',
    utcOffsetMinutes: 480,
    currency: 'SGD',
    colaIndex: 132,
    rentIndex: 158,
    purchasingPowerIndex: 129,
    remoteTier: 'tier-1-global',
    aliases: ['singapore', 'sg', 'sin'],
    lat: 1.3521,
    lon: 103.8198,
  },
  {
    id: 'jp-tyo',
    city: 'Tokyo',
    region: 'Kanto',
    country: 'Japan',
    countryCode: 'JP',
    timezone: 'Asia/Tokyo',
    utcOffsetMinutes: 540,
    currency: 'JPY',
    colaIndex: 95,
    rentIndex: 86,
    purchasingPowerIndex: 112,
    remoteTier: 'tier-1-global',
    aliases: ['tokyo', 'tyo', 'shibuya'],
    lat: 35.6762,
    lon: 139.6503,
  },
  {
    id: 'au-syd',
    city: 'Sydney',
    region: 'NSW',
    country: 'Australia',
    countryCode: 'AU',
    timezone: 'Australia/Sydney',
    utcOffsetMinutes: 600,
    currency: 'AUD',
    colaIndex: 121,
    rentIndex: 134,
    purchasingPowerIndex: 122,
    remoteTier: 'tier-1-global',
    aliases: ['sydney', 'syd', 'nsw'],
    lat: -33.8688,
    lon: 151.2093,
  },
  {
    id: 'au-mel',
    city: 'Melbourne',
    region: 'VIC',
    country: 'Australia',
    countryCode: 'AU',
    timezone: 'Australia/Melbourne',
    utcOffsetMinutes: 600,
    currency: 'AUD',
    colaIndex: 110,
    rentIndex: 115,
    purchasingPowerIndex: 120,
    remoteTier: 'tier-2-hub',
    aliases: ['melbourne', 'mel', 'vic'],
    lat: -37.8136,
    lon: 144.9631,
  },
  {
    id: 'ae-dxb',
    city: 'Dubai',
    region: 'Dubai',
    country: 'United Arab Emirates',
    countryCode: 'AE',
    timezone: 'Asia/Dubai',
    utcOffsetMinutes: 240,
    currency: 'AED',
    colaIndex: 98,
    rentIndex: 112,
    purchasingPowerIndex: 128,
    remoteTier: 'tier-2-hub',
    aliases: ['dubai', 'dxb', 'uae'],
    lat: 25.2048,
    lon: 55.2708,
  },
  {
    id: 'il-tlv',
    city: 'Tel Aviv',
    region: 'Tel Aviv',
    country: 'Israel',
    countryCode: 'IL',
    timezone: 'Asia/Jerusalem',
    utcOffsetMinutes: 120,
    currency: 'ILS',
    colaIndex: 129,
    rentIndex: 131,
    purchasingPowerIndex: 110,
    remoteTier: 'tier-1-global',
    aliases: ['tel aviv', 'tlv', 'herzliya'],
    lat: 32.0853,
    lon: 34.7818,
  },
  {
    id: 'br-sao',
    city: 'Sao Paulo',
    region: 'SP',
    country: 'Brazil',
    countryCode: 'BR',
    timezone: 'America/Sao_Paulo',
    utcOffsetMinutes: -180,
    currency: 'BRL',
    colaIndex: 54,
    rentIndex: 49,
    purchasingPowerIndex: 67,
    remoteTier: 'tier-3-emerging',
    aliases: ['sao paulo', 'são paulo', 'gru', 'sp'],
    lat: -23.5505,
    lon: -46.6333,
  },
  {
    id: 'mx-cdmx',
    city: 'Mexico City',
    region: 'CDMX',
    country: 'Mexico',
    countryCode: 'MX',
    timezone: 'America/Mexico_City',
    utcOffsetMinutes: -360,
    currency: 'MXN',
    colaIndex: 62,
    rentIndex: 66,
    purchasingPowerIndex: 72,
    remoteTier: 'tier-3-emerging',
    aliases: ['mexico city', 'cdmx', 'mex'],
    lat: 19.4326,
    lon: -99.1332,
  },
];

export interface ParsedLocationQuery {
  raw: string;
  isRemote: boolean;
  isHybrid: boolean;
  hub: TechHubRecord | null;
  normalizedLabel: string;
  countryCode: string | null;
  timezone: string | null;
}

export function normalizeLocation(input: string): TechHubRecord | null {
  const cleaned = input
    .toLowerCase()
    .replaceAll(/[()[\]]/g, ' ')
    .replaceAll(/\b(remote|hybrid|onsite|on-site)\b/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  for (const hub of TECH_HUB_DIRECTORY) {
    if (hub.city.toLowerCase() === cleaned || hub.id === cleaned) {
      return hub;
    }
  }

  for (const hub of TECH_HUB_DIRECTORY) {
    for (const alias of hub.aliases) {
      if (cleaned === alias || cleaned.includes(`${alias},`) || cleaned.startsWith(`${alias} `)) {
        return hub;
      }
    }
  }

  for (const hub of TECH_HUB_DIRECTORY) {
    if (cleaned.includes(hub.city.toLowerCase())) {
      return hub;
    }
    if (hub.aliases.some((alias) => alias.length >= 4 && cleaned.includes(alias))) {
      return hub;
    }
  }

  return null;
}

export function parseLocationQuery(raw: string): ParsedLocationQuery {
  const lower = raw.toLowerCase();
  const isRemote = /\b(remote|anywhere|wfh|distributed)\b/.test(lower);
  const isHybrid = /\bhybrid\b/.test(lower);
  const hub = normalizeLocation(raw);

  const normalizedLabel = hub
    ? `${hub.city}, ${hub.countryCode}${isRemote ? ' (Remote)' : isHybrid ? ' (Hybrid)' : ''}`
    : isRemote
      ? 'Remote'
      : raw.trim();

  return {
    raw,
    isRemote,
    isHybrid,
    hub,
    normalizedLabel,
    countryCode: hub?.countryCode ?? null,
    timezone: hub?.timezone ?? null,
  };
}

export interface ColaComparisonResult {
  fromHub: TechHubRecord;
  toHub: TechHubRecord;
  sourceSalary: number;
  equivalentTargetSalary: number;
  colaRatio: number;
  rentRatio: number;
  percentDifference: number;
}

export function compareCityPurchasingPower(
  sourceSalary: number,
  fromLocation: string,
  toLocation: string,
): ColaComparisonResult | null {
  const fromHub = normalizeLocation(fromLocation);
  const toHub = normalizeLocation(toLocation);
  if (!fromHub || !toHub || sourceSalary < 0) {
    return null;
  }

  const colaRatio = Number((toHub.colaIndex / fromHub.colaIndex).toFixed(4));
  const rentRatio = Number((toHub.rentIndex / fromHub.rentIndex).toFixed(4));
  const equivalentTargetSalary = Math.round(sourceSalary * colaRatio);
  const percentDifference = Number(((colaRatio - 1) * 100).toFixed(1));

  return {
    fromHub,
    toHub,
    sourceSalary,
    equivalentTargetSalary,
    colaRatio,
    rentRatio,
    percentDifference,
  };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestTechHubs(
  locationOrId: string,
  limit = 5,
): Array<{ hub: TechHubRecord; distanceKm: number; overlapHours: number }> {
  const origin = normalizeLocation(locationOrId);
  if (!origin) return [];

  return TECH_HUB_DIRECTORY.filter((h) => h.id !== origin.id)
    .map((hub) => {
      const distanceKm = Math.round(haversineKm(origin.lat, origin.lon, hub.lat, hub.lon));
      const hourDiff = Math.abs(origin.utcOffsetMinutes - hub.utcOffsetMinutes) / 60;
      const overlapHours = Math.max(0, Number((8 - Math.min(hourDiff, 24 - hourDiff)).toFixed(1)));
      return { hub, distanceKm, overlapHours };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, Math.max(1, limit));
}

export function convertMinutesBetweenHubs(
  sourceMinutesOfDay: number,
  fromLocation: string,
  toLocation: string,
): { targetMinutesOfDay: number; dayOffset: -1 | 0 | 1; formattedTime: string } | null {
  const fromHub = normalizeLocation(fromLocation);
  const toHub = normalizeLocation(toLocation);
  if (!fromHub || !toHub) return null;

  const delta = toHub.utcOffsetMinutes - fromHub.utcOffsetMinutes;
  const rawMinutes = sourceMinutesOfDay + delta;
  let dayOffset: -1 | 0 | 1 = 0;
  let normalized = rawMinutes;

  if (normalized < 0) {
    dayOffset = -1;
    normalized += 1440;
  } else if (normalized >= 1440) {
    dayOffset = 1;
    normalized -= 1440;
  }

  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const formattedTime = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  return { targetMinutesOfDay: normalized, dayOffset, formattedTime };
}
