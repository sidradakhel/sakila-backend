import { Router } from 'express';
import { query } from '../db';

export const router = Router();

// Top 5 rented films of all time
router.get('/top-films', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        f.film_id,
        f.title,
        c.name AS category,
        COUNT(r.rental_id) AS rental_count
      FROM rental r
      JOIN inventory i      ON r.inventory_id = i.inventory_id
      JOIN film f           ON i.film_id      = f.film_id
      JOIN film_category fc ON f.film_id      = fc.film_id
      JOIN category c       ON fc.category_id = c.category_id
      GROUP BY f.film_id, f.title, c.name
      ORDER BY rental_count DESC, f.title ASC
      LIMIT 5;
    `);
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Failed to load top films' });
  }
});

// Top 5 actors that are part of films in the store
router.get('/top-actors', async (_req, res) => {
  try {
    const rows = await query(`
      SELECT
        a.actor_id,
        a.first_name,
        a.last_name,
        COUNT(DISTINCT f.film_id) AS films_in_store
      FROM inventory i
      JOIN film f       ON i.film_id   = f.film_id
      JOIN film_actor fa ON f.film_id  = fa.film_id
      JOIN actor a       ON fa.actor_id = a.actor_id
      GROUP BY a.actor_id
      ORDER BY films_in_store DESC, a.last_name ASC
      LIMIT 5;
    `);
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Failed to load top actors' });
  }
});

// Film details
router.get('/film/:id', async (req, res) => {
  const filmId = Number(req.params.id);
  if (!Number.isInteger(filmId) || filmId <= 0) {
    return res.status(400).json({ error: 'Invalid filmId' });
  }
  try {
    const rows = await query(`
      SELECT
        f.film_id,
        f.title,
        f.description,
        f.release_year,
        c.name AS category,
        f.length,
        f.rating
      FROM film f
      JOIN film_category fc ON f.film_id = fc.film_id
      JOIN category c       ON fc.category_id = c.category_id
      WHERE f.film_id = ?;
    `, [filmId]);

    if (rows.length === 0) return res.status(404).json({ error: 'Film not found' });
    res.json(rows[0]);
  } catch {
    res.status(500).json({ error: 'Failed to load film details' });
  }
});

// Actor details + top 5 rented films
router.get('/actor/:id', async (req, res) => {
  const actorId = Number(req.params.id);
  if (!Number.isInteger(actorId) || actorId <= 0) {
    return res.status(400).json({ error: 'Invalid actorId' });
  }
  try {
    // Basic actor info
    const actorRows = await query(`
      SELECT actor_id, first_name, last_name
      FROM actor
      WHERE actor_id = ?;
    `, [actorId]);

    if (actorRows.length === 0) return res.status(404).json({ error: 'Actor not found' });

    // Top 5 rented films for that actor
    const filmRows = await query(`
      SELECT
        f.film_id,
        f.title,
        COUNT(r.rental_id) AS rental_count
      FROM film f
      JOIN film_actor fa ON f.film_id = fa.film_id
      JOIN inventory i   ON f.film_id = i.film_id
      LEFT JOIN rental r ON i.inventory_id = r.inventory_id
      WHERE fa.actor_id = ?
      GROUP BY f.film_id, f.title
      ORDER BY rental_count DESC, f.title ASC
      LIMIT 5;
    `, [actorId]);

    res.json({
      actor: actorRows[0],
      topFilms: filmRows,
    });
  } catch {
    res.status(500).json({ error: 'Failed to load actor details' });
  }
});

