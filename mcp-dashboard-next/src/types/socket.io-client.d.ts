declare module 'socket.io-client' {
  import { Manager } from 'socket.io-client';
  
  export interface SocketOptions {
    forceNew?: boolean;
    multiplex?: boolean;
    transports?: string[];
    reconnection?: boolean;
    reconnectionAttempts?: number;
    reconnectionDelay?: number;
    reconnectionDelayMax?: number;
    timeout?: number;
    autoConnect?: boolean;
    query?: { [key: string]: string };
    extraHeaders?: { [key: string]: string };
  }
  
  export interface Socket {
    id: string;
    connected: boolean;
    disconnected: boolean;
    open(): Socket;
    connect(): Socket;
    send(...args: any[]): Socket;
    emit(event: string, ...args: any[]): Socket;
    on(event: string, fn: Function): Socket;
    once(event: string, fn: Function): Socket;
    off(event?: string, fn?: Function): Socket;
    removeListener(event: string, fn?: Function): Socket;
    removeAllListeners(event?: string): Socket;
    disconnect(): Socket;
    close(): Socket;
    join(room: string): void;
    leave(room: string): void;
    to(room: string): Socket;
    compress(compress: boolean): Socket;
    volatile: Socket;
    binary(binary: boolean): Socket;
  }
  
  export function io(uri: string, opts?: SocketOptions): Socket;
  export function connect(uri: string, opts?: SocketOptions): Socket;
  export default io;
}
