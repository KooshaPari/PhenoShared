import { Server as SocketIOServer } from "socket.io";
import { RedisClientType } from "redis";
import { NatsConnection } from "nats";
type TaskQueue = any;
type CapabilityRegistry = any;
type ResultAggregator = any;
export declare enum MessageType {
    AGENT_STATUS = "agent_status",
    AGENT_MESSAGE = "agent_message",
    THREAD_UPDATE = "thread_update",
    PROJECT_UPDATE = "project_update",
    WORKFLOW_UPDATE = "workflow_update",
    SYSTEM_NOTIFICATION = "system_notification",
    CLIENT_REGISTER = "client_register",
    CLIENT_DEREGISTER = "client_deregister",
    CLIENT_HEARTBEAT = "client_heartbeat",
    TASK_REQUEST = "task_request",
    TASK_RESPONSE = "task_response",
    QUERY_REQUEST = "query_request",
    QUERY_RESPONSE = "query_response",
    DISPATCH_TASK = "dispatch_task"
}
export interface WebSocketMessage {
    type: MessageType;
    payload: any;
    timestamp: string;
}
export declare const setupWebSocketServer: (io: SocketIOServer, redisClient: RedisClientType, // Use the explicitly imported RedisClientType
natsClient: NatsConnection, taskQueue: TaskQueue, capabilityRegistry: CapabilityRegistry, resultAggregator: ResultAggregator) => {
    io: SocketIOServer<import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, any>;
    cleanup: () => void;
};
export {};
