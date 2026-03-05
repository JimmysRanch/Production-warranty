import type { VercelRequest, VercelResponse } from '@vercel/node';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { z } from 'zod';
import { contactSubmissions, insertContactSchema } from '../shared/schema';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(500).json({ message: 'Database not configured' });
  }

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

  try {
    const input = insertContactSchema.parse(req.body);
    const db = drizzle(pool);
    const [submission] = await db.insert(contactSubmissions).values(input).returning();
    return res.status(201).json(submission);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        message: err.errors[0].message,
        field: err.errors[0].path.join('.'),
      });
    }
    console.error('Contact submission error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  } finally {
    await pool.end();
  }
}
