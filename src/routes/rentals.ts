import { Router } from 'express';
import { pool } from '../db';

export const router = Router();

// Rent a film to a customer
router.post('/rent', async (req, res) => {
  const film_id = Number(req.body?.film_id);
  const customer_id = Number(req.body?.customer_id);

  if (!Number.isInteger(film_id) || film_id <= 0 ||
      !Number.isInteger(customer_id) || customer_id <= 0) {
    return res.status(400).json({ error: 'film_id and customer_id must be positive integers' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Find an available copy
    const [invRows]: any = await conn.query(
      `
      SELECT i.inventory_id
      FROM inventory i
      LEFT JOIN rental r
        ON r.inventory_id = i.inventory_id
        AND r.return_date IS NULL
      WHERE i.film_id = ?
        AND r.rental_id IS NULL
      LIMIT 1;
      `,
      [film_id]
    );

    if (invRows.length === 0) {
      await conn.rollback();
      return res.status(409).json({ error: 'No available copies' });
    }

    const inventory_id = invRows[0].inventory_id;

    const [custRows]: any = await conn.query(
      `SELECT customer_id FROM customer WHERE customer_id = ?`,
      [customer_id]
    );
    if (custRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ error: 'Invalid customer_id' });
    }

   
    await conn.query(
      `
      INSERT INTO rental (rental_date, inventory_id, customer_id, staff_id)
      VALUES (NOW(), ?, ?, 1);
      `,
      [inventory_id, customer_id]
    );

    await conn.commit();
    res.json({ ok: true, inventory_id });
  } catch {
    await conn.rollback();
    res.status(500).json({ error: 'Failed to rent' });
  } finally {
    conn.release();
  }
});
