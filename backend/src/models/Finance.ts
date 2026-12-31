import mongoose, { Schema, Types } from 'mongoose';

export interface IFeeStructure {
  _id: Types.ObjectId;
  institutionId: string;
  name: string;
  classId?: Types.ObjectId | null;
  amount: number;
  frequency: 'monthly' | 'term' | 'annual' | 'one_time';
  dueDate?: string;
  createdAt: Date;
  updatedAt: Date;
}

const feeStructureSchema = new Schema<IFeeStructure>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', default: null },
    amount: { type: Number, required: true, min: 0 },
    frequency: { type: String, enum: ['monthly', 'term', 'annual', 'one_time'], default: 'term' },
    dueDate: { type: String, default: '' },
  },
  { timestamps: true }
);
export const FeeStructure = mongoose.model<IFeeStructure>('FeeStructure', feeStructureSchema);

export interface IPaymentRecord {
  amount: number;
  method: 'cash' | 'card' | 'bank_transfer' | 'online';
  reference: string;
  receiptNo: string;
  paidAt: Date;
  recordedBy: Types.ObjectId;
}

export interface IInvoice {
  _id: Types.ObjectId;
  institutionId: string;
  invoiceNo: string;
  studentId: Types.ObjectId;
  feeStructureId?: Types.ObjectId | null;
  title: string;
  amount: number;
  concession: number;
  paidAmount: number;
  status: 'unpaid' | 'partial' | 'paid';
  dueDate: string;
  payments: IPaymentRecord[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    invoiceNo: { type: String, required: true, trim: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    feeStructureId: { type: Schema.Types.ObjectId, ref: 'FeeStructure', default: null },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    amount: { type: Number, required: true, min: 0 },
    concession: { type: Number, default: 0, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid', index: true },
    dueDate: { type: String, required: true },
    payments: [
      {
        amount: { type: Number, required: true, min: 0.01 },
        method: { type: String, enum: ['cash', 'card', 'bank_transfer', 'online'], default: 'bank_transfer' },
        reference: { type: String, trim: true, default: '' },
        receiptNo: { type: String, required: true },
        paidAt: { type: Date, default: Date.now },
        recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
invoiceSchema.index({ institutionId: 1, invoiceNo: 1 }, { unique: true });

export const Invoice = mongoose.model<IInvoice>('Invoice', invoiceSchema);
