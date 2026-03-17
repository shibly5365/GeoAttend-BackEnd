import Attendance from '../models/Attendance.js';
import User from '../models/User.js';
import {
  calculateDistanceInMeters,
  DEFAULT_SHOP_LOCATION,
  getShopLocation,
  getDateKey,
  isTestShopOverrideEnabled,
  isWithinAttendanceRange,
  resetShopLocationOverride,
  setShopLocationOverride
} from '../utils/attendance.js';
import { deleteFileIfExists } from '../utils/file.js';

const parseFloatOrThrow = (value, name) => {
  const parsed = Number.parseFloat(value);

  if (Number.isNaN(parsed)) {
    const err = new Error(`${name} must be a number`);
    err.statusCode = 400;
    throw err;
  }

  return parsed;
};

const parseCoordinate = (value, name, min, max) => {
  const parsed = parseFloatOrThrow(value, name);

  if (parsed < min || parsed > max) {
    const err = new Error(`${name} must be between ${min} and ${max}`);
    err.statusCode = 400;
    throw err;
  }

  return parsed;
};

const parseTimestamp = (value) => {
  if (!value) {
    return new Date();
  }

  const timestamp = new Date(value);

  if (Number.isNaN(timestamp.getTime())) {
    const err = new Error('timestamp must be a valid date');
    err.statusCode = 400;
    throw err;
  }

  return timestamp;
};

const assertAuthorizedUser = (requestedUserId, authenticatedUserId) => {
  if (!requestedUserId) {
    const err = new Error('user_id is required');
    err.statusCode = 400;
    throw err;
  }

  if (authenticatedUserId && requestedUserId !== authenticatedUserId) {
    const err = new Error('You can only access your own attendance records');
    err.statusCode = 403;
    throw err;
  }
};

const assertTestOverrideEnabled = () => {
  if (isTestShopOverrideEnabled()) {
    return;
  }

  const err = new Error('Test shop override is disabled');
  err.statusCode = 403;
  throw err;
};

const buildEvent = (time, latitude, longitude, distanceInMeters, selfieImageUrl) => ({
  time,
  latitude,
  longitude,
  distanceInMeters,
  selfieImageUrl
});

const removeUploadedFile = async (req) => {
  if (req.file?.path) {
    await deleteFileIfExists(req.file.path);
  }
};

export const checkIn = async (req, res, next) => {
  try {
    if (!req.file) {
      const err = new Error('Image is required');
      err.statusCode = 400;
      throw err;
    }

    const userId = String(req.body.user_id || req.user?.userId || '').trim();
    const latitude = parseCoordinate(req.body.latitude, 'latitude', -90, 90);
    const longitude = parseCoordinate(req.body.longitude, 'longitude', -180, 180);
    const timestamp = parseTimestamp(req.body.timestamp);

    assertAuthorizedUser(userId, req.user?.userId);

    const user = await User.findOne({ userId });

    if (!user) {
      await removeUploadedFile(req);
      const err = new Error('User not found');
      err.statusCode = 404;
      throw err;
    }

    const shopLocation = getShopLocation();
    const distanceInMeters = calculateDistanceInMeters(
      latitude,
      longitude,
      shopLocation.latitude,
      shopLocation.longitude
    );

    if (!isWithinAttendanceRange(distanceInMeters)) {
      await removeUploadedFile(req);
      const err = new Error('You are not near the shop. Please move closer to mark attendance.');
      err.statusCode = 400;
      throw err;
    }

    const dateKey = getDateKey(timestamp);
    const existingAttendance = await Attendance.findOne({ userId, date: dateKey });

    if (existingAttendance?.checkIn) {
      await removeUploadedFile(req);
      const err = new Error('Already checked in today');
      err.statusCode = 409;
      throw err;
    }

    const selfieUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

    const attendance = await Attendance.create({
      user: user._id,
      userName: user.name,
      userId,
      date: dateKey,
      status: 'checked_in',
      checkIn: buildEvent(timestamp, latitude, longitude, distanceInMeters, selfieUrl)
    });

    res.status(201).json({
      success: true,
      message: 'Check-in successful.',
      data: attendance
    });
  } catch (err) {
    await removeUploadedFile(req);
    next(err);
  }
};

export const checkOut = async (req, res, next) => {
  try {
    if (!req.file) {
      const err = new Error('Image is required');
      err.statusCode = 400;
      throw err;
    }

    const userId = String(req.body.user_id || req.user?.userId || '').trim();
    const latitude = parseCoordinate(req.body.latitude, 'latitude', -90, 90);
    const longitude = parseCoordinate(req.body.longitude, 'longitude', -180, 180);
    const timestamp = parseTimestamp(req.body.timestamp);

    assertAuthorizedUser(userId, req.user?.userId);

    const attendance = await Attendance.findOne({ userId, date: getDateKey(timestamp) });

    if (!attendance?.checkIn) {
      await removeUploadedFile(req);
      const err = new Error('You need to check in before checking out');
      err.statusCode = 400;
      throw err;
    }

    if (attendance.checkOut) {
      await removeUploadedFile(req);
      const err = new Error('Already checked out');
      err.statusCode = 409;
      throw err;
    }

    const shopLocation = getShopLocation();
    const distanceInMeters = calculateDistanceInMeters(
      latitude,
      longitude,
      shopLocation.latitude,
      shopLocation.longitude
    );

    if (!isWithinAttendanceRange(distanceInMeters)) {
      await removeUploadedFile(req);
      const err = new Error('You are not near the shop. Please move closer to mark attendance.');
      err.statusCode = 400;
      throw err;
    }

    const selfieUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

    attendance.checkOut = buildEvent(timestamp, latitude, longitude, distanceInMeters, selfieUrl);
    attendance.status = 'completed';
    await attendance.save();

    res.json({
      success: true,
      message: 'Check-out successful.',
      data: attendance
    });
  } catch (err) {
    await removeUploadedFile(req);
    next(err);
  }
};

export const getUserHistory = async (req, res, next) => {
  try {
    const userId = String(req.params.user_id || '').trim();

    assertAuthorizedUser(userId, req.user?.userId);

    const history = await Attendance.find({ userId }).sort({ date: -1, createdAt: -1 }).lean();
    const todayAttendance = history.find((record) => record.date === getDateKey(new Date())) || null;
    const summary = {
      totalDays: history.length,
      completedDays: history.filter((record) => Boolean(record.checkIn && record.checkOut)).length,
      openDays: history.filter((record) => Boolean(record.checkIn && !record.checkOut)).length
    };

    res.json({
      success: true,
      data: {
        userId,
        todayAttendance,
        history,
        records: history,
        summary,
        shopLocation: getShopLocation()
      }
    });
  } catch (err) {
    next(err);
  }
};

export const setCurrentTestShopLocation = async (req, res, next) => {
  try {
    assertTestOverrideEnabled();

    const latitude = parseCoordinate(req.body.latitude, 'latitude', -90, 90);
    const longitude = parseCoordinate(req.body.longitude, 'longitude', -180, 180);
    const shopLocation = setShopLocationOverride(latitude, longitude);

    res.json({
      success: true,
      message: 'Test shop location updated to your current coordinates.',
      data: {
        shopLocation
      }
    });
  } catch (err) {
    next(err);
  }
};

export const resetCurrentTestShopLocation = async (_req, res, next) => {
  try {
    assertTestOverrideEnabled();

    const shopLocation = resetShopLocationOverride();

    res.json({
      success: true,
      message: 'Shop location reset to the assignment coordinates.',
      data: {
        shopLocation,
        defaultShopLocation: DEFAULT_SHOP_LOCATION
      }
    });
  } catch (err) {
    next(err);
  }
};
