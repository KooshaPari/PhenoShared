"use client";

import { useState, useRef, useEffect } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
	Paperclip,
	Send,
	Loader2,
	Code,
	ImageIcon,
	BarChart3,
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import jarvisService, {
	JarvisMessage,
	JarvisMessageType,
} from "@/lib/jarvis";
import { ConnectionStatus } from "@/lib/websocket";

// Initialize messages with a greeting
const initialMessages: JarvisMessage[] = [
	{
		id: "1",
		content: "Hello! I'm Jarvis, your AI assistant. How can I help you today?",
		role: "assistant",
		timestamp: new Date(Date.now() - 60000),
		type: "text",
	},
];

// Component to render different message types
const MessageContent = ({ message }: { message: JarvisMessage }) => {
	switch (message.type) {
		case "code":
			return (
				<div className='w-full'>
					{message.metadata?.title && (
						<div className='text-xs font-medium mb-1'>
							{message.metadata.title}
						</div>
					)}
					<SyntaxHighlighter
						language={message.metadata?.language || "javascript"}
						style={vscDarkPlus}
						customStyle={{ borderRadius: "0.375rem", fontSize: "0.875rem" }}>
						{message.content}
					</SyntaxHighlighter>
				</div>
			);

		case "image":
			return (
				<div className='w-full'>
					{message.metadata?.title && (
						<div className='text-xs font-medium mb-1'>
							{message.metadata.title}
						</div>
					)}
					<div className='bg-muted rounded-md p-4 flex items-center justify-center'>
						<div className='text-center'>
							<ImageIcon className='h-16 w-16 mx-auto mb-2 text-muted-foreground' />
							<p className='text-sm text-muted-foreground'>Image placeholder</p>
						</div>
					</div>
				</div>
			);

		case "chart":
			return (
				<div className='w-full'>
					<div className='bg-muted rounded-md p-4 flex items-center justify-center'>
						<div className='text-center'>
							<BarChart3 className='h-16 w-16 mx-auto mb-2 text-muted-foreground' />
							<p className='text-sm text-muted-foreground'>
								Chart visualization would render here
							</p>
							<p className='text-xs text-muted-foreground mt-1'>
								Data: {message.metadata?.chartData?.labels.join(", ")}
							</p>
						</div>
					</div>
				</div>
			);

		case "file":
			return (
				<div className='bg-muted rounded-md p-3 flex items-center gap-3'>
					<div className='bg-background rounded p-2'>
						<Code className='h-5 w-5' />
					</div>
					<div>
						<p className='text-sm font-medium'>
							{message.metadata?.fileName || "File"}
						</p>
						<p className='text-xs text-muted-foreground'>
							{message.metadata?.fileType || "Unknown type"}
						</p>
					</div>
				</div>
			);

		case "tool_call":
			return (
				<div className='bg-muted rounded-md p-3'>
					<p className='text-sm font-medium'>
						Running tool: {message.metadata?.toolName}
					</p>
					<p className='text-xs text-muted-foreground mt-1'>
						{JSON.stringify(message.metadata?.toolArgs || {}, null, 2)}
					</p>
				</div>
			);

		case "tool_result":
			return (
				<div className='bg-muted rounded-md p-3'>
					<p className='text-sm font-medium'>
						Tool result: {message.metadata?.toolName}
					</p>
					<p className='text-xs text-muted-foreground mt-1'>
						{JSON.stringify(message.metadata?.toolResult || {}, null, 2)}
					</p>
				</div>
			);

		case "system":
			return (
				<div className='text-sm italic text-muted-foreground'>
					{message.content}
				</div>
			);

		case "text":
		default:
			return <p className='text-sm'>{message.content}</p>;
	}
};

export function JarvisChat() {
	const [messages, setMessages] = useState<JarvisMessage[]>(initialMessages);
	const [input, setInput] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [isStreaming, setIsStreaming] = useState(false);
	const [streamedText, setStreamedText] = useState("");
	const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
		ConnectionStatus.DISCONNECTED
	);
	const messagesEndRef = useRef<HTMLDivElement>(null);
	const { toast } = useToast();

	const scrollToBottom = () => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	};

	useEffect(() => {
		scrollToBottom();
	}, [messages, streamedText]);

	// Connect to Jarvis when component mounts
	useEffect(() => {
		// Setup event listeners
		jarvisService.on("user_message", handleUserMessage);
		jarvisService.on("assistant_message", handleAssistantMessage);
		jarvisService.on("tool_call", handleToolCall);
		jarvisService.on("tool_result", handleToolResult);
		jarvisService.on("thinking", handleThinking);
		jarvisService.on("error", handleError);
		jarvisService.on("stream_start", handleStreamStart);
		jarvisService.on("stream_token", handleStreamToken);
		jarvisService.on("stream_end", handleStreamEnd);
		jarvisService.on("connection_status", handleConnectionStatus);

		// Add conversation_cleared event listener
		jarvisService.on("conversation_cleared", handleConversationCleared);

		// Listen for clear conversation event from header component
		const handleClearConversation = () => {
			jarvisService.clearConversation();
		};

		window.addEventListener(
			"jarvis_clear_conversation",
			handleClearConversation
		);

		// Connect to Jarvis
		jarvisService.connect();

		// Cleanup event listeners when component unmounts
		return () => {
			jarvisService.removeAllListeners();
			jarvisService.disconnect();
			window.removeEventListener(
				"jarvis_clear_conversation",
				handleClearConversation
			);
		};
	}, []);

	// Handle connection status changes
	const handleConnectionStatus = (status: ConnectionStatus) => {
		setConnectionStatus(status);
	};

	// Handle user message
	const handleUserMessage = (message: JarvisMessage) => {
		setMessages((prev) => [...prev, message]);
	};

	// Handle assistant message
	const handleAssistantMessage = (message: JarvisMessage) => {
		setIsLoading(false);
		setMessages((prev) => [...prev, message]);
	};

	// Handle tool calls
	const handleToolCall = (message: JarvisMessage) => {
		setMessages((prev) => [...prev, message]);
	};

	// Handle tool results
	const handleToolResult = (message: JarvisMessage) => {
		setMessages((prev) => [...prev, message]);
	};

	// Handle thinking messages
	const handleThinking = (message: JarvisMessage) => {
		setMessages((prev) => [...prev, message]);
	};

	// Handle error messages
	const handleError = (message: JarvisMessage) => {
		setIsLoading(false);
		setIsStreaming(false);
		setMessages((prev) => [...prev, message]);
	};

	// Handle stream start
	const handleStreamStart = (message: JarvisMessage) => {
		setIsStreaming(true);
		setStreamedText("");
	};

	// Handle stream tokens
	const handleStreamToken = (data: {
		id: string;
		token: string;
		content: string;
	}) => {
		setStreamedText(data.content);
	};

	// Handle stream end
	const handleStreamEnd = (message: JarvisMessage) => {
		setIsStreaming(false);
		setIsLoading(false);
		setMessages((prev) => [...prev, message]);
	};

	// Handle conversation cleared
	const handleConversationCleared = () => {
		// Reset messages to initial state
		setMessages([
			{
				id: Date.now().toString(),
				content:
					"Hello! I'm Jarvis, your AI assistant. How can I help you today?",
				role: "assistant",
				timestamp: new Date(),
				type: "text",
			},
		]);
		setIsLoading(false);
		setIsStreaming(false);
		setStreamedText("");
		setInput("");
	};

	const handleSendMessage = async () => {
		if (!input.trim()) {
			return;
		}

		// Add user message (this will be emitted by jarvisService too, but we add it immediately for UI responsiveness)
		const userMessage: JarvisMessage = {
			id: Date.now().toString(),
			content: input,
			role: "user",
			timestamp: new Date(),
			type: "text",
		};

		setMessages((prev) => [...prev, userMessage]);
		setInput("");
		setIsLoading(true);

		try {
			// Send message to Jarvis
			await jarvisService.sendMessage(input);
		} catch (error) {
			console.error("Error sending message:", error);
			setIsLoading(false);
			toast({
				title: "Error",
				description: "Failed to send message to Jarvis",
				variant: "destructive",
			});
		}
	};

	const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) {
			return;
		}

		setIsLoading(true);

		try {
			// Add file upload message
			const fileMessage: JarvisMessage = {
				id: Date.now().toString(),
				content: `Uploading file: ${file.name}`,
				role: "user",
				timestamp: new Date(),
				type: "file",
				metadata: {
					fileName: file.name,
					fileType: file.type,
				},
			};

			setMessages((prev) => [...prev, fileMessage]);

			// Upload file to Jarvis
			const fileId = await jarvisService.uploadFile(file);

			// Update file message with file ID
			setMessages((prev) =>
				prev.map((msg) =>
					msg.id === fileMessage.id
						? {
								...msg,
								content: `Uploaded file: ${file.name}`,
								metadata: {
									...msg.metadata,
									fileId,
								},
						  }
						: msg
				)
			);
		} catch (error) {
			console.error("Error uploading file:", error);
			toast({
				title: "Error",
				description: "Failed to upload file",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className='flex flex-col h-full'>
			{/* Connection status indicator */}
			{connectionStatus !== ConnectionStatus.CONNECTED && (
				<div className='p-2 bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100 text-sm flex items-center justify-center'>
					{connectionStatus === ConnectionStatus.CONNECTING &&
						"Connecting to Jarvis..."}
					{connectionStatus === ConnectionStatus.DISCONNECTED &&
						"Disconnected from Jarvis. Trying to reconnect..."}
					{connectionStatus === ConnectionStatus.ERROR &&
						"Error connecting to Jarvis. Trying to reconnect..."}
				</div>
			)}

			{/* Chat messages */}
			<div className='flex-1 overflow-y-auto p-4 space-y-4'>
				{messages.map((message) => (
					<div
						key={message.id}
						className={`flex items-start gap-3 ${
							message.role === "user"
								? "justify-end"
								: message.role === "system"
								? "justify-center"
								: ""
						}`}>
						{message.role !== "user" && message.role !== "system" && (
							<Avatar className='w-8 h-8'>
								<AvatarImage src='/assets/jarvis-avatar.png' alt='Jarvis' />
								<AvatarFallback>AI</AvatarFallback>
							</Avatar>
						)}

						<Card
							className={`p-3 max-w-[85%] ${
								message.role === "user"
									? "bg-primary/10 dark:bg-primary/20"
									: message.role === "system"
									? "bg-muted/50 w-full max-w-full text-center"
									: ""
							}`}>
							<MessageContent message={message} />
							<div className='text-xs text-muted-foreground mt-1'>
								{message.timestamp.toLocaleTimeString()}
							</div>
						</Card>

						{message.role === "user" && (
							<Avatar className='w-8 h-8'>
								<AvatarImage src='/assets/user-avatar.png' alt='User' />
								<AvatarFallback>You</AvatarFallback>
							</Avatar>
						)}
					</div>
				))}

				{isStreaming && (
					<div className='flex items-start gap-3'>
						<Avatar className='w-8 h-8'>
							<AvatarImage src='/assets/jarvis-avatar.png' alt='Jarvis' />
							<AvatarFallback>AI</AvatarFallback>
						</Avatar>
						<Card className='p-3 max-w-[85%]'>
							<p className='text-sm'>{streamedText}</p>
							<div className='text-xs text-muted-foreground mt-1'>
								{new Date().toLocaleTimeString()}
							</div>
						</Card>
					</div>
				)}

				{isLoading && !isStreaming && (
					<div className='flex items-center justify-center py-4'>
						<Loader2 className='h-6 w-6 animate-spin text-muted-foreground' />
					</div>
				)}

				<div ref={messagesEndRef} />
			</div>

			{/* Input area */}
			<div className='p-4 border-t'>
				<div className='flex items-center gap-2'>
					<Button
						size='icon'
						variant='outline'
						type='button'
						onClick={() => document.getElementById("file-upload")?.click()}
						disabled={
							isLoading || connectionStatus !== ConnectionStatus.CONNECTED
						}>
						<Paperclip className='h-5 w-5' />
						<input
							id='file-upload'
							type='file'
							className='hidden'
							onChange={handleFileUpload}
							disabled={
								isLoading || connectionStatus !== ConnectionStatus.CONNECTED
							}
							aria-label='Upload file'
						/>
					</Button>
					<Input
						placeholder='Type your message...'
						value={input}
						onChange={(e) => setInput(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter" && !e.shiftKey) {
								e.preventDefault();
								handleSendMessage();
							}
						}}
						disabled={
							isLoading || connectionStatus !== ConnectionStatus.CONNECTED
						}
						className='flex-1'
					/>
					<Button
						onClick={handleSendMessage}
						disabled={
							!input.trim() ||
							isLoading ||
							connectionStatus !== ConnectionStatus.CONNECTED
						}>
						{isLoading ? (
							<Loader2 className='h-5 w-5 animate-spin' />
						) : (
							<Send className='h-5 w-5' />
						)}
					</Button>
				</div>
			</div>
		</div>
	);
}
