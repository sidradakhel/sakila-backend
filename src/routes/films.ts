import { Router } from 'express';
import { query } from '../db';


export const router = Router();


router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 10)));
  const offset = (page - 1) * pageSize;

  try {
    const rows = await query(`
      SELECT f.film_id, f.title, c.name AS category, f.rating
      FROM film f
      JOIN film_category fc ON f.film_id = fc.film_id
      JOIN category c ON fc.category_id = c.category_id
      ORDER BY f.film_id ASC
      LIMIT ? OFFSET ?;
    `, [pageSize, offset]);

    // count total films
    const totalRows = await query(`SELECT COUNT(*) AS count FROM film`);
    const total = totalRows[0].count;

    res.json({ results: rows, page, pageSize, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load films' });
  }
});


router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 10)));
  const offset = (page - 1) * pageSize;

  if (!q || q.length > 100) {
    return res.status(400).json({ error: 'Invalid query string (q)' });
  }

  try {
    const sql = `
      SELECT DISTINCT f.film_id, f.title, c.name AS category, f.rating
      FROM film f
      JOIN film_category fc ON f.film_id = fc.film_id
      JOIN category c ON fc.category_id = c.category_id
      LEFT JOIN film_actor fa ON f.film_id = fa.film_id
      LEFT JOIN actor a ON fa.actor_id = a.actor_id
      WHERE f.title LIKE CONCAT('%', ?, '%')
         OR c.name LIKE CONCAT('%', ?, '%')
         OR CONCAT(a.first_name, ' ', a.last_name) LIKE CONCAT('%', ?, '%')
      ORDER BY f.title ASC
      LIMIT ? OFFSET ?;
    `;

    const results = await query(sql, [q, q, q, pageSize, offset]);

    // total count of matching films
    const countSql = `
      SELECT COUNT(DISTINCT f.film_id) AS count
      FROM film f
      JOIN film_category fc ON f.film_id = fc.film_id
      JOIN category c ON fc.category_id = c.category_id
      LEFT JOIN film_actor fa ON f.film_id = fa.film_id
      LEFT JOIN actor a ON fa.actor_id = a.actor_id
      WHERE f.title LIKE CONCAT('%', ?, '%')
         OR c.name LIKE CONCAT('%', ?, '%')
         OR CONCAT(a.first_name, ' ', a.last_name) LIKE CONCAT('%', ?, '%');
    `;
    const totalRows = await query(countSql, [q, q, q]);
    const total = totalRows[0].count;

    res.json({ results, page, pageSize, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Search failed' });
  }
});

router.get('/:filmId', async (req, res) => {
  const filmId = Number(req.params.filmId);
  if (!Number.isInteger(filmId) || filmId <= 0) {
    return res.status(400).json({ error: 'Invalid filmId' });
  }

  try {
    const rows = await query(`
      SELECT
        f.film_id, f.title, f.description, f.release_year,
        l.name AS language, c.name AS category,
        f.length, f.rating, f.rental_rate, f.replacement_cost
      FROM film f
      JOIN language l ON f.language_id = l.language_id
      JOIN film_category fc ON f.film_id = fc.film_id
      JOIN category c ON fc.category_id = c.category_id
      WHERE f.film_id = ?;
    `, [filmId]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Film not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load film details' });
  }
});



router.post('/:filmId/rent', async (req, res) => {
  const filmId = Number(req.params.filmId);
  const { customerId, staffId, storeId } = req.body;

  if (!Number.isInteger(filmId) || filmId <= 0) {
    return res.status(400).json({ error: 'Invalid filmId' });
  }
  if (!Number.isInteger(customerId) || customerId <= 0) {
    return res.status(400).json({ error: 'Invalid customerId' });
  }
  if (!Number.isInteger(staffId) || staffId <= 0) {
    return res.status(400).json({ error: 'Invalid staffId' });
  }
  if (!Number.isInteger(storeId) || storeId <= 0) {
    return res.status(400).json({ error: 'Invalid storeId' });
  }

  try {
    
    const inventoryRows = await query(`
      SELECT i.inventory_id
      FROM inventory i
      LEFT JOIN rental r 
        ON i.inventory_id = r.inventory_id AND r.return_date IS NULL
      WHERE i.film_id = ? AND i.store_id = ? AND r.rental_id IS NULL
      LIMIT 1;
    `, [filmId, storeId]);

    if (inventoryRows.length === 0) {
      return res.status(400).json({ error: 'No available copies of this film in store' });
    }

    const inventoryId = inventoryRows[0].inventory_id;

    // 2. Insert rental
    await query(`
      INSERT INTO rental (rental_date, inventory_id, customer_id, staff_id)
      VALUES (NOW(), ?, ?, ?);
    `, [inventoryId, customerId, staffId]);

    res.json({ message: 'Film rented successfully', inventoryId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to rent film' });
  }
});
