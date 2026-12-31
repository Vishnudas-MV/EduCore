import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { Institution } from '../models/Institution.js';
import { User } from '../models/User.js';
import { recordAuditEvent } from '../services/audit.service.js';
import { conflict, notFound } from '../utils/errors.js';

export async function listInstitutions(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutions = await Institution.find().sort({ createdAt: -1 }).lean();
    res.json(
      institutions.map((i) => ({
        id: i._id.toString(),
        slug: i.slug,
        name: i.name,
        domain: i.domain,
        email: i.email,
        phone: i.phone,
        address: i.address,
        plan: i.plan,
        subscriptionStatus: i.subscriptionStatus,
        maxStudents: i.maxStudents,
        maxTeachers: i.maxTeachers,
        settings: i.settings,
        isActive: i.isActive,
        createdAt: i.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createInstitution(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body;
    const existing = await Institution.findOne({ slug: body.slug }).lean();
    if (existing) {
      throw conflict('Institution slug already exists');
    }

    const inst = await Institution.create({
      slug: body.slug,
      name: body.name,
      domain: body.domain,
      email: body.email,
      phone: body.phone,
      address: body.address,
      plan: body.plan,
      subscriptionStatus: body.subscriptionStatus,
      maxStudents: body.maxStudents,
      maxTeachers: body.maxTeachers,
    });

    let createdAdmin: { id: string; email: string; oneTimePassword: string } | undefined;
    if (body.initialAdmin) {
      const oneTimePassword = crypto.randomBytes(9).toString('base64url');
      const passwordHash = await bcrypt.hash(oneTimePassword, 10);
      const adminUser = await User.create({
        institutionId: inst.slug,
        name: body.initialAdmin.name,
        email: body.initialAdmin.email.toLowerCase(),
        passwordHash,
        role: 'admin',
        roles: ['admin'],
      });
      createdAdmin = {
        id: adminUser._id.toString(),
        email: adminUser.email,
        oneTimePassword,
      };
    }

    await recordAuditEvent({
      actor: req.user,
      institutionId: inst.slug,
      action: 'CREATE_INSTITUTION',
      resource: 'institutions',
      resourceId: inst._id.toString(),
      statusCode: 201,
      metadata: { slug: inst.slug, plan: inst.plan },
    });

    res.status(201).json({
      id: inst._id.toString(),
      slug: inst.slug,
      name: inst.name,
      plan: inst.plan,
      subscriptionStatus: inst.subscriptionStatus,
      initialAdmin: createdAdmin,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateInstitution(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const inst = await Institution.findById(req.params.id);
    if (!inst) {
      throw notFound('Institution not found');
    }

    const before = {
      name: inst.name,
      plan: inst.plan,
      subscriptionStatus: inst.subscriptionStatus,
      isActive: inst.isActive,
    };

    Object.assign(inst, {
      ...(req.body.name !== undefined && { name: req.body.name }),
      ...(req.body.domain !== undefined && { domain: req.body.domain }),
      ...(req.body.email !== undefined && { email: req.body.email }),
      ...(req.body.phone !== undefined && { phone: req.body.phone }),
      ...(req.body.address !== undefined && { address: req.body.address }),
      ...(req.body.plan !== undefined && { plan: req.body.plan }),
      ...(req.body.subscriptionStatus !== undefined && { subscriptionStatus: req.body.subscriptionStatus }),
      ...(req.body.maxStudents !== undefined && { maxStudents: req.body.maxStudents }),
      ...(req.body.maxTeachers !== undefined && { maxTeachers: req.body.maxTeachers }),
      ...(req.body.isActive !== undefined && { isActive: req.body.isActive }),
    });

    if (req.body.settings) {
      inst.settings = { ...inst.settings, ...req.body.settings };
    }

    await inst.save();

    await recordAuditEvent({
      actor: req.user,
      institutionId: inst.slug,
      action: 'UPDATE_INSTITUTION',
      resource: 'institutions',
      resourceId: inst._id.toString(),
      changes: [
        { field: 'plan', before: before.plan, after: inst.plan },
        { field: 'subscriptionStatus', before: before.subscriptionStatus, after: inst.subscriptionStatus },
        { field: 'isActive', before: before.isActive, after: inst.isActive },
      ].filter((c) => c.before !== c.after),
    });

    res.json({
      id: inst._id.toString(),
      slug: inst.slug,
      name: inst.name,
      plan: inst.plan,
      subscriptionStatus: inst.subscriptionStatus,
      maxStudents: inst.maxStudents,
      maxTeachers: inst.maxTeachers,
      settings: inst.settings,
      isActive: inst.isActive,
    });
  } catch (err) {
    next(err);
  }
}

export async function listPlatformAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const filter: Record<string, unknown> = {};
    if (typeof req.query.institutionId === 'string' && req.query.institutionId) {
      filter.institutionId = req.query.institutionId;
    }
    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('actorId', 'name email role')
      .lean();

    res.json(
      logs.map((l) => {
        const actor = l.actorId as unknown as { _id?: { toString(): string }; name?: string; email?: string } | null;
        return {
          id: l._id.toString(),
          institutionId: l.institutionId,
          actor: actor ? { id: actor._id?.toString(), name: actor.name, email: actor.email } : null,
          actorRole: l.actorRole,
          action: l.action,
          resource: l.resource,
          resourceId: l.resourceId,
          statusCode: l.statusCode,
          reason: l.reason,
          changes: l.changes ?? [],
          createdAt: l.createdAt,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}
