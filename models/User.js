import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  userId: { type: String, required: true, trim: true, unique: true }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
export default User;
