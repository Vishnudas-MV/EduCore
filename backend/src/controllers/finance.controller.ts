import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { FeeStructure, Invoice } from '../models/Finance.js';
import { User } from '../models/User.js';
import { hasAnyRole } from '../policies/accessPolicy.js';
import { recordAuditEvent } from '../services/audit.service.js';
import { badRequest, notFound } from '../utils/errors.js';

export async function listFeeStructures(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await FeeStructure.find({ institutionId: req.user!.institutionId }).sort({ createdAt: -1 }).lean();
    res.json(
      items.map((f) => ({
        id: f._id.toString(),
        name: f.name,
        classId: f.classId?.toString() ?? null,
        amount: f.amount,
        frequency: f.frequency,
        dueDate: f.dueDate,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createFeeStructure(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const created = await FeeStructure.create({ institutionId: req.user!.institutionId, ...req.body });
    res.status(201).json({
      id: created._id.toString(),
      name: created.name,
      classId: created.classId?.toString() ?? null,
      amount: created.amount,
      frequency: created.frequency,
      dueDate: created.dueDate,
    });
  } catch (err) {
    next(err);
  }
}

export async function listInvoices(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (hasAnyRole(req.user!, 'super_admin', 'admin', 'accountant')) {
      if (typeof req.query.studentId === 'string' && req.query.studentId) {
        filter.studentId = req.query.studentId;
      }
    } else if (hasAnyRole(req.user!, 'parent')) {
      filter.studentId = { $in: req.user!.childrenIds ?? [] };
    } else if (hasAnyRole(req.user!, 'student')) {
      filter.studentId = req.user!.id;
    }

    const invoices = await Invoice.find(filter)
      .sort({ dueDate: -1, createdAt: -1 })
      .populate('studentId', 'name email')
      .lean();

    res.json(
      invoices.map((inv) => {
        const stu = inv.studentId as unknown as { _id?: { toString(): string }; name?: string; email?: string } | null;
        const netAmount = Math.max(0, inv.amount - inv.concession);
        return {
          id: inv._id.toString(),
          invoiceNo: inv.invoiceNo,
          student: stu ? { id: stu._id?.toString(), name: stu.name, email: stu.email } : null,
          title: inv.title,
          amount: inv.amount,
          concession: inv.concession,
          netAmount,
          paidAmount: inv.paidAmount,
          balance: Math.max(0, netAmount - inv.paidAmount),
          status: inv.status,
          dueDate: inv.dueDate,
          payments: inv.payments,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}

export async function createInvoice(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const student = await User.findOne({ _id: req.body.studentId, institutionId, role: 'student' }).lean();
    if (!student) throw notFound('Student not found');

    const invoiceNo = `INV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const netAmount = Math.max(0, req.body.amount - (req.body.concession ?? 0));
    const created = await Invoice.create({
      institutionId,
      invoiceNo,
      createdBy: req.user!.id,
      status: netAmount === 0 ? 'paid' : 'unpaid',
      ...req.body,
    });

    await recordAuditEvent({
      actor: req.user,
      action: 'CREATE_INVOICE',
      resource: 'invoices',
      resourceId: created._id.toString(),
      metadata: { invoiceNo, amount: created.amount, concession: created.concession },
    });

    res.status(201).json({
      id: created._id.toString(),
      invoiceNo: created.invoiceNo,
      amount: created.amount,
      concession: created.concession,
      paidAmount: created.paidAmount,
      status: created.status,
      dueDate: created.dueDate,
    });
  } catch (err) {
    next(err);
  }
}

export async function recordPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!invoice) throw notFound('Invoice not found');

    const netAmount = Math.max(0, invoice.amount - invoice.concession);
    const remaining = Math.max(0, netAmount - invoice.paidAmount);
    if (req.body.amount > remaining) {
      throw badRequest(`Payment exceeds outstanding balance (${remaining})`);
    }

    const prevPaid = invoice.paidAmount;
    const prevStatus = invoice.status;
    const receiptNo = `RCPT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    invoice.payments.push({
      amount: req.body.amount,
      method: req.body.method,
      reference: req.body.reference || '',
      receiptNo,
      paidAt: new Date(),
      recordedBy: req.user!.id as unknown as typeof invoice.createdBy,
    });
    invoice.paidAmount += req.body.amount;
    invoice.status = invoice.paidAmount >= netAmount ? 'paid' : 'partial';
    await invoice.save();

    await recordAuditEvent({
      actor: req.user,
      action: 'RECORD_PAYMENT',
      resource: 'invoices',
      resourceId: invoice._id.toString(),
      changes: [
        { field: 'paidAmount', before: prevPaid, after: invoice.paidAmount },
        { field: 'status', before: prevStatus, after: invoice.status },
      ],
      metadata: { receiptNo, method: req.body.method },
    });

    res.json({
      id: invoice._id.toString(),
      receiptNo,
      paidAmount: invoice.paidAmount,
      balance: Math.max(0, netAmount - invoice.paidAmount),
      status: invoice.status,
    });
  } catch (err) {
    next(err);
  }
}

export async function getFinanceSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const invoices = await Invoice.find({ institutionId: req.user!.institutionId }).lean();
    let totalBilled = 0;
    let totalConcessions = 0;
    let totalCollected = 0;
    for (const inv of invoices) {
      totalBilled += inv.amount;
      totalConcessions += inv.concession;
      totalCollected += inv.paidAmount;
    }
    const netReceivable = Math.max(0, totalBilled - totalConcessions);
    const outstanding = Math.max(0, netReceivable - totalCollected);
    res.json({
      invoiceCount: invoices.length,
      totalBilled,
      totalConcessions,
      netReceivable,
      totalCollected,
      outstanding,
    });
  } catch (err) {
    next(err);
  }
}
