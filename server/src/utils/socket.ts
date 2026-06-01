import { Server as SocketIO } from 'socket.io';
import { getJobProgress } from './progressStore';

let io: SocketIO;

const init = (httpServer: any) => {
    io = new SocketIO(httpServer, {
        path: process.env.SOCKET_PATH ?? '/socket.io',
        cors: {
            origin: process.env.CLIENT_URL || true,
            methods: ['GET', 'POST'],
            credentials: true,
        },
        transports: ['websocket', 'polling'],
    });

    io.on('connection', (socket: any) => {
        console.log(`🔌 Client connected: ${socket.id}`);

        socket.on('join:job', (jobId: string) => {
            socket.join(`job:${jobId}`);
            console.log(`Socket ${socket.id} joined room job:${jobId}`);

            // Immediately replay the last known state so the client is in sync
            // even when loading the page mid-render or reconnecting.
            const cached = getJobProgress(jobId);
            if (!cached) return;

            if (cached.status === 'completed') {
                socket.emit('job:completed', {
                    jobId,
                    jobType: 'render',
                    status: 'completed',
                    progress: 100,
                    message: 'Completed',
                    outputUrl: cached.outputUrl,
                });
            } else if (cached.status === 'failed') {
                socket.emit('job:failed', {
                    jobId,
                    jobType: 'render',
                    status: 'failed',
                    progress: 0,
                    message: cached.message,
                    error: cached.error,
                });
            } else if (cached.progress > 0) {
                socket.emit('job:progress', {
                    jobId,
                    jobType: 'render',
                    status: 'active',
                    progress: cached.progress,
                    message: cached.message,
                });
            }
        });

        socket.on('disconnect', () =>
            console.log(`🔌 Client disconnected: ${socket.id}`)
        );
    });

    return io;
};

export { io, init };
