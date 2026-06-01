import { io as ioClient, Socket } from 'socket.io-client';
import type { JobProgressPayload } from '../types/job.types';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = ioClient(process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:5000', {
      autoConnect: false,
      path: process.env.NEXT_PUBLIC_SOCKET_PATH ?? '/socket.io',
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}

export function connectSocket(): void {
  getSocket().connect();
}

export function disconnectSocket(): void {
  socket?.disconnect();
}

export function joinJobRoom(jobId: string): void {
  getSocket().emit('join:job', jobId);
}

export function onJobProgress(callback: (payload: JobProgressPayload) => void): () => void {
  const s = getSocket();
  s.on('job:progress', callback);
  return () => s.off('job:progress', callback);
}

export function onJobCompleted(callback: (payload: JobProgressPayload) => void): () => void {
  const s = getSocket();
  s.on('job:completed', callback);
  return () => s.off('job:completed', callback);
}

export function onJobFailed(callback: (payload: JobProgressPayload) => void): () => void {
  const s = getSocket();
  s.on('job:failed', callback);
  return () => s.off('job:failed', callback);
}
