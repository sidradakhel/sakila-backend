import { Router } from "express";
import { query } from "../db";

export const router = Router();

/**
 * GET /api/customers
 * Supports pagination and search by ID, first name, or last name.
 */
router.get("/", async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(20, Math.max(1, Number(req.query.pageSize) || 10));
  const offset = (page - 1) * pageSize;

  // Accept both "q" and "search" to match frontend flexibility
  const q = (req.query.search || req.query.q || "").toString().trim();

  try {
    let sql = `
      SELECT customer_id, first_name, last_name, email, active, create_date
      FROM customer
    `;
    const params: any[] = [];

    if (q) {
      sql += ` WHERE customer_id = ? OR first_name LIKE ? OR last_name LIKE ?`;
      params.push(Number(q) || 0, `%${q}%`, `%${q}%`);
    }

    sql += ` ORDER BY customer_id ASC LIMIT ? OFFSET ?`;
    params.push(pageSize, offset);

    const customers = await query(sql, params);

    const totalRows = await query(
      `SELECT COUNT(*) AS total FROM customer`
    );
    const total = totalRows[0].total;

    res.json({ results: customers, page, total });
  } catch (err) {
    console.error("❌ Failed to fetch customers:", err);
    res.status(500).json({ error: "Failed to fetch customers" });
  }
});

/**
 * GET /api/customers/:id
 * Fetch a single customer with rental history.
 */
router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid ID" });

  try {
    const [customer] = await query(
      `SELECT customer_id, first_name, last_name, email, active, create_date
       FROM customer WHERE customer_id = ?`,
      [id]
    );
    if (!customer) return res.status(404).json({ error: "Not found" });

    const rentals = await query(
      `SELECT r.rental_id, f.title, r.rental_date, r.return_date
       FROM rental r
       JOIN inventory i ON r.inventory_id = i.inventory_id
       JOIN film f ON i.film_id = f.film_id
       WHERE r.customer_id = ?
       ORDER BY r.rental_date DESC`,
      [id]
    );

    res.json({ ...customer, rentals });
  } catch (err) {
    console.error("❌ Failed to fetch customer details:", err);
    res.status(500).json({ error: "Failed to fetch customer details" });
  }
});

/**
 * POST /api/customers
 * Add a new customer.
 */
router.post("/", async (req, res) => {
  const { first_name, last_name, email, store_id } = req.body;
  if (!first_name || !last_name || !store_id)
    return res.status(400).json({ error: "Missing required fields" });

  try {
    await query(
      `INSERT INTO customer (store_id, first_name, last_name, email, address_id, active, create_date)
       VALUES (?, ?, ?, ?, 1, 1, NOW())`,
      [store_id, first_name, last_name, email || null]
    );
    res.json({ message: "✅ Customer added successfully" });
  } catch (err) {
    console.error("❌ Failed to add customer:", err);
    res.status(500).json({ error: "Failed to add customer" });
  }
});

/**
 * PUT /api/customers/:id
 * Update an existing customer's details.
 */
router.put("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { first_name, last_name, email, active } = req.body;

  try {
    await query(
      `UPDATE customer
       SET first_name = ?, last_name = ?, email = ?, active = ?
       WHERE customer_id = ?`,
      [first_name, last_name, email, active, id]
    );
    res.json({ message: "✏️ Customer updated successfully" });
  } catch (err) {
    console.error("❌ Failed to update customer:", err);
    res.status(500).json({ error: "Failed to update customer" });
  }
});

router.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid customer ID" });
  
    try {
      // Delete dependent records first
      await query(`DELETE FROM payment WHERE customer_id = ?`, [id]);
      await query(`DELETE FROM rental WHERE customer_id = ?`, [id]);
  
      // Delete customer
      const result: any = await query(`DELETE FROM customer WHERE customer_id = ?`, [id]);
  
      // ✅ Check if any row was deleted
      if (!Array.isArray(result) && result.affectedRows === 0) {
        return res.status(404).json({ error: "Customer not found" });
      }
  
      res.json({ message: "🗑️ Customer deleted successfully" });
    } catch (err) {
      console.error("❌ Failed to delete customer:", err);
      res.status(500).json({ error: "Failed to delete customer" });
    }
  });
  
  

router.post("/return/:rentalId", async (req, res) => {
  const rentalId = Number(req.params.rentalId);

  try {
    await query(
      `UPDATE rental SET return_date = NOW() WHERE rental_id = ?`,
      [rentalId]
    );
    res.json({ message: "🎬 Movie return marked successfully" });
  } catch (err) {
    console.error("❌ Failed to mark return:", err);
    res.status(500).json({ error: "Failed to mark return" });
  }
});
