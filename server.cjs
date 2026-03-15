// Basic Express server for API proxying
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// Mount LinkedIn API route
app.use('/api/linkedin', require('./api/linkedin/fetch-profile'));

// You can add more API routes here as needed

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
