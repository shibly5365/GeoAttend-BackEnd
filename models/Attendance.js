import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  time: { type: Date, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  distanceInMeters: { type: Number, required: true },
  selfieImageUrl: { type: String, required: true }
}, { _id: false });

const attendanceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  userId: { type: String, required: true },
  date: { type: String, required: true },
  status: { type: String, enum: ['checked_in', 'completed'], default: 'checked_in' },
  checkIn: eventSchema,
  checkOut: eventSchema
}, { timestamps: true });

attendanceSchema.index({ userId: 1, date: 1 }, { unique: true });

const Attendance = mongoose.model('Attendance', attendanceSchema);
export default Attendance;
