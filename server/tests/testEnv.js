import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

if (process.env.MONGODB_URI) {
  const parsed = new URL(process.env.MONGODB_URI);
  parsed.pathname = '/decora_test';
  process.env.MONGODB_URI = parsed.toString();
}
