import type { VercelRequest, VercelResponse } from '@vercel/node';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { z } from 'zod';
import { contactSubmissions, insertContactSchema } from '../shared/schema';

// Reuse pool across warm invocations
let pool: pg.Pool | null = null;

function getPool() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pool;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(500).json({ message: 'Database not configured' });
  }

  try {
    const input = insertContactSchema.parse(req.body);
    const db = drizzle(getPool());
    const rows = await db.insert(contactSubmissions).values(input).returning();
    if (!rows[0]) {
      return res.status(500).json({ message: 'Failed to create submission' });
    }
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        message: err.errors[0].message,
        field: err.errors[0].path.join('.'),
      });
    }
    console.error('Contact submission error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
}
