import express from 'express';
import cors from 'cors';
import fetchProfileRouter from './api/linkedin/fetch-profile.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/linkedin', fetchProfileRouter);

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
