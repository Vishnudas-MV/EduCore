import mongoose, { Schema, Types } from 'mongoose';

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'teacher'
  | 'student'
  | 'parent'
  | 'accountant'
  | 'librarian';

export interface IUser {
  _id: Types.ObjectId;
  institutionId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  roles: UserRole[];
  customPermissions: string[];
  portrait: number;
  subject?: string;
  phone?: string;
  address?: string;
  dateOfBirth?: string;
  gender?: string;
  employeeId?: string;
  qualification?: string;
  specialization?: string;
  department?: string;
  admissionNo?: string;
  emergencyContact?: {
    name?: string;
    phone?: string;
  };
  classId?: Types.ObjectId | null;
  seat?: number | null;
  guardian?: {
    name?: string;
    phone?: string;
  };
  childrenIds?: Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      required: true,
      enum: ['super_admin', 'admin', 'teacher', 'student', 'parent', 'accountant', 'librarian'],
      index: true,
    },
    roles: {
      type: [String],
      default: function (this: IUser | null) {
        return this?.role ? [this.role] : [];
      },
    },
    customPermissions: { type: [String], default: [] },
    portrait: { type: Number, default: 1 },
    subject: { type: String, trim: true },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    address: { type: String, trim: true, maxlength: 240, default: '' },
    dateOfBirth: { type: String, trim: true, maxlength: 20, default: '' },
    gender: { type: String, trim: true, maxlength: 30, default: '' },
    employeeId: { type: String, trim: true, maxlength: 40, default: '' },
    qualification: { type: String, trim: true, maxlength: 120, default: '' },
    specialization: { type: String, trim: true, maxlength: 120, default: '' },
    department: { type: String, trim: true, maxlength: 80, default: '' },
    admissionNo: { type: String, trim: true, maxlength: 40, default: '' },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 80, default: '' },
      phone: { type: String, trim: true, maxlength: 30, default: '' },
    },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', default: null, index: true },
    seat: { type: Number, min: 0, max: 23, default: null },
    guardian: {
      name: { type: String, trim: true, maxlength: 80 },
      phone: { type: String, trim: true, maxlength: 30 },
    },
    childrenIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ institutionId: 1, role: 1 });
userSchema.index({ institutionId: 1, classId: 1, seat: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
