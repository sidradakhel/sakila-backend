// routes/actors.ts
import { Router } from "express";
import { query } from "../db";

export const router = Router();

router.get("/:actorId", async (req, res) => {
  const actorId = Number(req.params.actorId);

  if (!Number.isInteger(actorId)) {
    return res.status(400).json({ error: "Invalid actorId" });
  }

  try {
    const rows = await query(
      `
      SELECT 
        a.actor_id,
        a.first_name,
        a.last_name,
        COUNT(fa.film_id) AS total_films
      FROM actor a
      LEFT JOIN film_actor fa ON a.actor_id = fa.actor_id
      WHERE a.actor_id = ?
      GROUP BY a.actor_id, a.first_name, a.last_name;
      `,
      [actorId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Actor not found" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch actor details" });
  }
});
// Top 5 rented films for an actor
router.get("/:actorId/top-rented", async (req, res) => {
  const actorId = Number(req.params.actorId);

  if (!Number.isInteger(actorId)) {
    return res.status(400).json({ error: "Invalid actorId" });
  }

  try {
    const rows = await query(
      `
      SELECT f.film_id, f.title, COUNT(r.rental_id) AS rental_count
      FROM film f
      JOIN film_actor fa ON f.film_id = fa.film_id
      JOIN inventory i   ON f.film_id = i.film_id
      LEFT JOIN rental r ON i.inventory_id = r.inventory_id
      WHERE fa.actor_id = ?
      GROUP BY f.film_id, f.title
      ORDER BY rental_count DESC, f.title ASC
      LIMIT 5;
      `,
      [actorId]
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load actor top rentals" });
  }
});
