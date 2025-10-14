import express from 'express';
import cors from 'cors';
import { pingDB } from './db';   
import { router as landing } from './routes/landing';
import { router as films } from './routes/films';
import { router as actors } from './routes/actors';
import { router as rentals } from './routes/rentals';
import { router as rentalsRouter } from "./routes/rentals";
import { router as customersRouter } from "./routes/customers";



const app = express();
app.use(cors());
app.use(express.json());


// Health check that also tests DB
app.get('/api/health', async (_req, res) => {
  try {
    await pingDB();
    res.json({ ok: true, db: 'up' });
  } catch (e) {
    res.status(500).json({ ok: false, db: 'down' });
  }
});
app.use('/api/landing', landing);
app.use('/api/films', films);
app.use('/api/actors', actors);
app.use('/api/rentals', rentals);
app.use("/api/rentals", rentalsRouter);
app.use("/api/customers", customersRouter);

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});
