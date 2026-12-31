import type { NextFunction, Request, Response } from 'express';
import { Book, BookLoan } from '../models/Library.js';
import { User } from '../models/User.js';
import { hasAnyRole } from '../policies/accessPolicy.js';
import { badRequest, notFound } from '../utils/errors.js';

export async function listBooks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const rx = new RegExp(req.query.q.trim(), 'i');
      filter.$or = [{ title: rx }, { author: rx }, { isbn: rx }, { category: rx }];
    }
    const books = await Book.find(filter).sort({ title: 1 }).lean();
    res.json(
      books.map((b) => ({
        id: b._id.toString(),
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        category: b.category,
        totalCopies: b.totalCopies,
        availableCopies: b.availableCopies,
        shelf: b.shelf,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const created = await Book.create({
      institutionId: req.user!.institutionId,
      availableCopies: req.body.totalCopies,
      ...req.body,
    });
    res.status(201).json({
      id: created._id.toString(),
      title: created.title,
      author: created.author,
      isbn: created.isbn,
      category: created.category,
      totalCopies: created.totalCopies,
      availableCopies: created.availableCopies,
      shelf: created.shelf,
    });
  } catch (err) {
    next(err);
  }
}

export async function listLoans(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (!hasAnyRole(req.user!, 'super_admin', 'admin', 'librarian')) {
      filter.borrowerId = req.user!.id;
    }
    const loans = await BookLoan.find(filter)
      .sort({ createdAt: -1 })
      .populate('bookId', 'title author isbn')
      .populate('borrowerId', 'name role')
      .lean();

    res.json(
      loans.map((l) => {
        const book = l.bookId as unknown as { _id?: { toString(): string }; title?: string; author?: string } | null;
        const borrower = l.borrowerId as unknown as { _id?: { toString(): string }; name?: string; role?: string } | null;
        return {
          id: l._id.toString(),
          book: book ? { id: book._id?.toString(), title: book.title, author: book.author } : null,
          borrower: borrower ? { id: borrower._id?.toString(), name: borrower.name, role: borrower.role } : null,
          status: l.status,
          dueDate: l.dueDate,
          issuedAt: l.issuedAt,
          returnedAt: l.returnedAt,
          fineAmount: l.fineAmount,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}

export async function issueBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const book = await Book.findOne({ _id: req.body.bookId, institutionId });
    if (!book) throw notFound('Book not found');
    if (book.availableCopies < 1) throw badRequest('No copies currently available');

    const borrower = await User.findOne({ _id: req.body.borrowerId, institutionId }).lean();
    if (!borrower) throw notFound('Borrower not found');

    book.availableCopies -= 1;
    await book.save();

    const loan = await BookLoan.create({
      institutionId,
      bookId: book._id,
      borrowerId: borrower._id,
      issuedBy: req.user!.id,
      issuedAt: new Date(),
      dueDate: req.body.dueDate,
      status: 'issued',
    });

    res.status(201).json({
      id: loan._id.toString(),
      status: loan.status,
      dueDate: loan.dueDate,
      availableCopies: book.availableCopies,
    });
  } catch (err) {
    next(err);
  }
}

export async function returnBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const loan = await BookLoan.findOne({ _id: req.params.id, institutionId });
    if (!loan) throw notFound('Loan record not found');
    if (loan.status === 'returned') throw badRequest('Book already returned');

    loan.status = 'returned';
    loan.returnedAt = new Date();
    loan.fineAmount = req.body?.fineAmount ?? 0;
    await loan.save();

    await Book.updateOne({ _id: loan.bookId, institutionId }, { $inc: { availableCopies: 1 } });

    res.json({ id: loan._id.toString(), status: loan.status, fineAmount: loan.fineAmount, returnedAt: loan.returnedAt });
  } catch (err) {
    next(err);
  }
}

export async function reserveBook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const book = await Book.findOne({ _id: req.params.id, institutionId }).lean();
    if (!book) throw notFound('Book not found');

    const reservation = await BookLoan.create({
      institutionId,
      bookId: book._id,
      borrowerId: req.user!.id,
      status: 'reserved',
    });

    res.status(201).json({ id: reservation._id.toString(), status: reservation.status });
  } catch (err) {
    next(err);
  }
}
