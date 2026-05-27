
import mongoose, { ConnectOptions } from 'mongoose';
import '../models'; // Ensure all models are registered
import { ensureVectorIndex, ensureReferenceProjectVectorIndex } from './vectorIndex';

const dbs = {
    mongo: true
};


type InitCallback = (err?: Error) => void;


const init = async (cb: InitCallback): Promise<void> => {
    const MONGO_HOST: string = process.env.MONGO_HOST!;
    const MONGO_PORT: string = process.env.MONGO_PORT!;
    const MONGO_DB: string = process.env.MONGO_DB!;

    // MONGO_URI (Atlas SRV string) takes precedence over MONGO_HOST/PORT for Vector Search support
    const MONGO_URL = process.env.MONGO_URI ?? `mongodb://${MONGO_HOST}:${MONGO_PORT}/${MONGO_DB}`;

    const options: ConnectOptions = {
        serverSelectionTimeoutMS: 5000,
    };

    try {
        await mongoose.connect(MONGO_URL, options);
        ensureVectorIndex(); // fire-and-forget; Atlas-only feature, safe to skip on local
        ensureReferenceProjectVectorIndex(); // fire-and-forget; Atlas-only feature, safe to skip on local
        process.nextTick(() => {
            cb();
        });
    } catch (err) {
        process.nextTick(() => {
            cb(err as Error);
        });
    }
};

const getInstance = () => mongoose

const getObjectId = (id: any): mongoose.Types.ObjectId => {
    return new mongoose.Types.ObjectId(id);
};

const close = () => {
    if (dbs.mongo) mongoose.connection.close();
};

export default {
    init,
    getInstance,
    getObjectId,
    close,
};
