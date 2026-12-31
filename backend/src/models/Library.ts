import mongoose, { Schema, Types } from 'mongoose';

export interface IBook {
  _id: Types.ObjectId;
  institutionId: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  totalCopies: number;
  availableCopies: number;
  shelf: string;
  createdAt: Date;
  updatedAt: Date;
}

const bookSchema = new Schema<IBook>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    author: { type: String, required: true, trim: true, maxlength: 120 },
    isbn: { type: String, trim: true, default: '', maxlength: 32 },
    category: { type: String, trim: true, default: 'General', maxlength: 60 },
    totalCopies: { type: Number, required: true, default: 1, min: 1 },
    availableCopies: { type: Number, required: true, default: 1, min: 0 },
    shelf: { type: String, trim: true, default: '', maxlength: 40 },
  },
  { timestamps: true }
);
bookSchema.index({ institutionId: 1, title: 1 });

export const Book = mongoose.model<IBook>('Book', bookSchema);

export interface IBookLoan {
  _id: Types.ObjectId;
  institutionId: string;
  bookId: Types.ObjectId;
  borrowerId: Types.ObjectId;
  issuedBy?: Types.ObjectId | null;
  issuedAt?: Date | null;
  dueDate?: string;
  returnedAt?: Date | null;
  fineAmount: number;
  status: 'reserved' | 'issued' | 'returned';
  createdAt: Date;
  updatedAt: Date;
}

const bookLoanSchema = new Schema<IBookLoan>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true, index: true },
    borrowerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    issuedAt: { type: Date, default: null },
    dueDate: { type: String, default: '' },
    returnedAt: { type: Date, default: null },
    fineAmount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['reserved', 'issued', 'returned'], default: 'issued', index: true },
  },
  { timestamps: true }
);

export const BookLoan = mongoose.model<IBookLoan>('BookLoan', bookLoanSchema);
