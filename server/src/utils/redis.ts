
import { Redis } from 'ioredis';

export const redisConnectionOptions = {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD,
};

export const redisClient = new Redis({
    ...redisConnectionOptions,
    maxRetriesPerRequest: null, // Required by BullMQ
});

export const connectRedis = async () => {
    let r = redisClient.status;

    if (r !== 'ready') {
        await redisClient.connect();
    }
};

redisClient.on('connect', () => console.log('✅ Redis connected'));
redisClient.on('error', (err: any) => console.error('❌ Redis error:', err));

export default redisClient;