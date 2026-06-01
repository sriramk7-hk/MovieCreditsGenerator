import dotenv from 'dotenv';
import path from 'path';
import { distAwarePath } from './utils/paths';

const serverDir = distAwarePath(__dirname, '../', '../../../');
dotenv.config({ path: path.join(serverDir, '.env') });

console.log('✅ [Config] Environment variables loaded');
