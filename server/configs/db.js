import {neon} from '@neondatabase/serverless';

const cleanUrl = process.env.DATABASE_URL?.trim();
const sql = neon(cleanUrl);

export default sql;