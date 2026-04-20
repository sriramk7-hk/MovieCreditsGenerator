import { Server as SocketIO } from 'socket.io';

let io: SocketIO;

const init = (httpServer: any) => {
    io = new SocketIO(httpServer, {
        cors: { 
            origin: process.env.CLIENT_URL || true, 
            methods: ['GET', 'POST'],
            credentials: true
        },
        transports: ['websocket', 'polling']
    });

    io.on('connection', (socket: any) => {
        console.log(`🔌 Client connected: ${socket.id}`);
        socket.on('join:job', (jobId: string) => {
            socket.join(`job:${jobId}`);
            console.log(`Socket ${socket.id} joined room job:${jobId}`);
        });
        socket.on('disconnect', () => console.log(`🔌 Client disconnected: ${socket.id}`));
    });

    return io;
}

export { io, init }