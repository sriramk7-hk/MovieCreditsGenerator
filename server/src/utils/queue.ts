import { JobProgressPayload, JobStatus, JobType } from '../types/job.types';
import { QueueEvents } from 'bullmq';
import { redisConnectionOptions } from '../utils/redis';
import { io } from './socket';
import { setJobProgress } from './progressStore';

// ---- BullMQ QueueEvents → Socket.io bridge ----
function attachQueueEvents(queueName: string, jobType: JobType): void {
    const queueEvents = new QueueEvents(queueName, { connection: redisConnectionOptions });
    console.log(`🔍 [QueueEvents] Attaching listeners to ${queueName}`);

    queueEvents.on('progress', ({ jobId, data }) => {
        const raw = data as any;
        const progress: number = typeof raw === 'number' ? raw : (raw?.progress ?? 0);
        const message: string = typeof raw === 'object' ? (raw?.message ?? '') : '';
        const parentId: string | undefined = typeof raw === 'object' ? raw?.parentId : undefined;

        const payload: JobProgressPayload = {
            jobId,
            jobType,
            status: JobStatus.ACTIVE,
            progress,
            message,
        };

        // Forward to the chunk job's own room
        io.to(`job:${jobId}`).emit('job:progress', payload);

        // Forward to the parent assembler's room (the ID the client subscribed to)
        if (parentId) {
            const parentPayload = { ...payload, jobId: parentId };
            io.to(`job:${parentId}`).emit('job:progress', parentPayload);

            // Persist for reconnecting clients
            setJobProgress(parentId, {
                progress,
                message,
                status: 'active',
                updatedAt: Date.now(),
            });
        }

        setJobProgress(jobId, {
            progress,
            message,
            status: 'active',
            updatedAt: Date.now(),
        });
    });

    queueEvents.on('completed', ({ jobId, returnvalue }) => {
        const result = typeof returnvalue === 'string'
            ? (() => { try { return JSON.parse(returnvalue); } catch { return {}; } })()
            : (returnvalue ?? {});

        const payload: JobProgressPayload = {
            jobId,
            jobType,
            status: JobStatus.COMPLETED,
            progress: 100,
            message: 'Completed',
            outputUrl: (result as any)?.outputUrl,
        };

        io.to(`job:${jobId}`).emit('job:completed', payload);

        setJobProgress(jobId, {
            progress: 100,
            message: 'Completed',
            status: 'completed',
            outputUrl: (result as any)?.outputUrl,
            parseResult: jobType === JobType.PARSE ? result : undefined,
            updatedAt: Date.now(),
        });
    });

    queueEvents.on('failed', ({ jobId, failedReason }) => {
        const payload: JobProgressPayload = {
            jobId,
            jobType,
            status: JobStatus.FAILED,
            progress: 0,
            message: 'Failed',
            error: failedReason,
        };

        io.to(`job:${jobId}`).emit('job:failed', payload);

        setJobProgress(jobId, {
            progress: 0,
            message: failedReason ?? 'Failed',
            status: 'failed',
            error: failedReason,
            updatedAt: Date.now(),
        });
    });
}

export { attachQueueEvents };
