export const ATTENDANCE_TIMEZONE = process.env.ATTENDANCE_TIMEZONE || 'Asia/Kolkata';

export const SHOP_LATITUDE = 9.9312;
export const SHOP_LONGITUDE = 76.2673;
export const MAX_ATTENDANCE_DISTANCE_METERS = 100;

export const DEFAULT_SHOP_LOCATION = {
  latitude: SHOP_LATITUDE,
  longitude: SHOP_LONGITUDE,
  radiusInMeters: MAX_ATTENDANCE_DISTANCE_METERS
};

let shopLocationOverride = null;

export const isTestShopOverrideEnabled = () =>
  process.env.ALLOW_TEST_SHOP_OVERRIDE === 'true' || process.env.NODE_ENV !== 'production';

export const getShopLocation = () => {
  if (!shopLocationOverride) {
    return {
      ...DEFAULT_SHOP_LOCATION,
      isTestOverrideActive: false,
      defaultLocation: DEFAULT_SHOP_LOCATION
    };
  }

  return {
    ...shopLocationOverride,
    radiusInMeters: MAX_ATTENDANCE_DISTANCE_METERS,
    isTestOverrideActive: true,
    defaultLocation: DEFAULT_SHOP_LOCATION
  };
};

export const setShopLocationOverride = (latitude, longitude) => {
  shopLocationOverride = {
    latitude,
    longitude
  };

  return getShopLocation();
};

export const resetShopLocationOverride = () => {
  shopLocationOverride = null;
  return getShopLocation();
};

const EARTH_RADIUS = 6371000;

const toRad = (deg) => (deg * Math.PI) / 180;

export const calculateDistanceInMeters = (lat1, lon1, lat2, lon2) => {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS * c;
};

export const isWithinAttendanceRange = (distanceInMeters) => {
  return distanceInMeters <= getShopLocation().radiusInMeters;
};

export const getDateKey = (date = new Date(), timeZone = ATTENDANCE_TIMEZONE) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  return `${year}-${month}-${day}`;
};
