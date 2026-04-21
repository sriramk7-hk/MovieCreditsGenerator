import { JobProgressPayload, JobStatus, JobType } from '../types/job.types';
import { QueueEvents } from 'bullmq';
import redis from '../utils/redis';
import { io } from './socket';

// ---- BullMQ QueueEvents → Socket.io bridge ----
function attachQueueEvents(queueName: string, jobType: JobType): void {
    const queueEvents = new QueueEvents(queueName, { connection: redis });
    console.log(`🔍 [QueueEvents] Attaching listeners to ${queueName} for job type ${jobType}`);
    queueEvents.on('progress', ({ jobId, data }) => {
        console.log(`📊 [QueueEvents] Job ${jobId} progress:`, data);
        const progress = typeof data === 'number' ? data : (data as { progress: number }).progress ?? 0;
        const message = typeof data === 'object' ? (data as { message?: string }).message ?? 'Processing...' : 'Processing...';

        const payload: JobProgressPayload = {
            jobId,
            jobType,
            status: JobStatus.ACTIVE,
            progress,
            message,
        };

        // Emit to the job's own room
        io.to(`job:${jobId}`).emit('job:progress', payload);

        // If it's a chunk with a parent, also emit to the parent's room
        if (typeof data === 'object' && (data as any).parentId) {
            io.to(`job:${(data as any).parentId}`).emit('job:progress', {
                ...payload,
                jobId: (data as any).parentId // Spoof the jobId so the frontend is happy
            });
        }
    });

    queueEvents.on('completed', ({ jobId, returnvalue }) => {
        const result = typeof returnvalue === 'string' ? JSON.parse(returnvalue) : returnvalue;
        const payload: JobProgressPayload = {
            jobId,
            jobType,
            status: JobStatus.COMPLETED,
            progress: 100,
            message: 'Completed',
            outputUrl: result?.outputUrl,
        };
        io.to(`job:${jobId}`).emit('job:completed', payload);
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
    });
}

export { attachQueueEvents }