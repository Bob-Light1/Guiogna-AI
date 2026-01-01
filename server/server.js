import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { clerkMiddleware, requireAuth } from '@clerk/express'
import aiRouter from './routes/aiRoutes.js';
import connectCloudinary from './configs/cloudinary.js';


const app = express();

await connectCloudinary()

app.use(cors())
app.use(express.json())
app.use(clerkMiddleware())

const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => res.send('server is Live !'))

app.use(requireAuth())

app.use('/api/ai', aiRouter)

app.listen(PORT, () => {
    console.log(`Example app listening at http://localhost:${PORT}`)
})