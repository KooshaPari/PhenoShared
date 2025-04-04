"use client";

import React, { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
	MoreHorizontal,
	Reply,
	ThumbsUp,
	Smile,
	Link as LinkIcon,
	Copy,
} from "lucide-react";
import { MessageAnnotation } from "@/app/communications/components/MessageAnnotation";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Annotation } from "../hooks/useWebSocketMessages";

export interface MessageProps {
	id: string;
	content: string;
	sender_id: string;
	sender_name: string;
	timestamp: string;
	thread_id?: string;
	parent_id?: string;
	annotations?: Annotation[];
	reactions?: { emoji: string; count: number; users: string[] }[];
	isCurrentUser?: boolean;
	onReply?: (messageId: string) => void;
	onReaction?: (messageId: string, emoji: string) => void;
}

export function Message({
	id,
	content,
	sender_id,
	sender_name,
	timestamp,
	annotations = [],
	reactions = [],
	isCurrentUser = false,
	onReply,
	onReaction,
}: MessageProps) {
	const [showActions, setShowActions] = useState(false);

	// Format timestamp
	const formatTimestamp = (timestamp: string) => {
		const date = new Date(timestamp);
		const now = new Date();
		const diffMs = now.getTime() - date.getTime();
		const diffMins = Math.round(diffMs / 60000);
		const diffHours = Math.round(diffMs / 3600000);
		const diffDays = Math.round(diffMs / 86400000);

		if (diffMins < 1) return "Just now";
		if (diffMins < 60) return `${diffMins}m ago`;
		if (diffHours < 24) return `${diffHours}h ago`;
		if (diffDays < 7) return `${diffDays}d ago`;

		return date.toLocaleDateString();
	};

	// Process message content to detect URLs and make them clickable
	const processContent = (content: string) => {
		// Guard clause to handle undefined content
		if (!content) return [<span key="empty"></span>];
		
		// Simple URL regex
		const urlRegex = /(https?:\/\/[^\s]+)/g;

		// Split content by URLs
		const parts = content.split(urlRegex);

		// Find all URLs in content
		const urls = content.match(urlRegex) || [];

		// Combine parts and URLs
		const result = [];
		for (let i = 0; i < parts.length; i++) {
			if (parts[i]) {
				result.push(<span key={`text-${i}`}>{parts[i]}</span>);
			}
			if (urls[i]) {
				result.push(
					<a
						key={`url-${i}`}
						href={urls[i]}
						target='_blank'
						rel='noopener noreferrer'
						className='text-[#7ebab5] hover:underline'>
						{urls[i]}
					</a>
				);
			}
		}

		return result;
	};

	// Handle annotation click
	const handleAnnotationClick = (annotation: Annotation) => {
		console.log("Annotation clicked:", annotation);
		// In a real app, this would navigate to the item or show a modal with details
	};

	// Handle copy message
	const handleCopyMessage = () => {
		navigator.clipboard.writeText(content);
	};

	// Handle copy link to message
	const handleCopyLink = () => {
		// In a real app, this would copy a link to the specific message
		navigator.clipboard.writeText(`https://example.com/messages/${id}`);
	};

	return (
		<div
			className='flex gap-3 py-4 group'
			onMouseEnter={() => setShowActions(true)}
			onMouseLeave={() => setShowActions(false)}>
			<Avatar className='h-8 w-8 mt-1'>
				<AvatarImage src={`/avatars/${sender_id}.png`} alt={sender_name} />
				<AvatarFallback>
					{sender_name ? sender_name.charAt(0) : "?"}
				</AvatarFallback>
			</Avatar>

			<div className='flex-1'>
				<div className='flex items-center gap-2'>
					<span
						className={`font-semibold ${
							isCurrentUser ? "text-[#7ebab5]" : "text-[#f6f5f5]"
						}`}>
						{sender_name || "Unknown User"}
					</span>
					<span className='text-xs text-[#f6f5f5]/50'>
						{formatTimestamp(timestamp)}
					</span>

					{showActions && (
						<div className='flex items-center gap-1 ml-auto'>
							<Button
								variant='ghost'
								size='icon'
								className='h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10'
								onClick={() => onReaction && onReaction(id, "👍")}>
								<ThumbsUp className='h-4 w-4' />
							</Button>

							<Button
								variant='ghost'
								size='icon'
								className='h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10'
								onClick={() => onReply && onReply(id)}>
								<Reply className='h-4 w-4' />
							</Button>

							<Button
								variant='ghost'
								size='icon'
								className='h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10'
								onClick={() => onReaction && onReaction(id, "")}>
								<Smile className='h-4 w-4' />
							</Button>

							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button
										variant='ghost'
										size='icon'
										className='h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10'>
										<MoreHorizontal className='h-4 w-4' />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent
									align='end'
									className='bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]'>
									<DropdownMenuItem
										onClick={handleCopyMessage}
										className='cursor-pointer'>
										<Copy className='h-4 w-4 mr-2' />
										Copy message
									</DropdownMenuItem>
									<DropdownMenuItem
										onClick={handleCopyLink}
										className='cursor-pointer'>
										<LinkIcon className='h-4 w-4 mr-2' />
										Copy link to message
									</DropdownMenuItem>
									<DropdownMenuSeparator className='bg-[#7ebab5]/10' />
									<DropdownMenuItem className='text-red-500 cursor-pointer'>
										Delete message
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					)}
				</div>

				<div className='mt-1 text-[#f6f5f5]/90 whitespace-pre-wrap'>
					{processContent(content)}
				</div>

				{Array.isArray(annotations) && annotations.length > 0 && (
					<div className='mt-2 flex flex-wrap gap-2'>
						{annotations.map((annotation, index) => (
							<MessageAnnotation
								key={index}
								{...annotation}
								onClick={() => handleAnnotationClick(annotation)}
							/>
						))}
					</div>
				)}
				
				{/* Message Reactions */}
				{Array.isArray(reactions) && reactions.length > 0 && (
					<div className="mt-2 flex flex-wrap gap-1">
						{reactions.map((reaction, index) => (
							<Button
								key={index}
								variant="outline"
								size="sm"
								className="h-6 px-2 py-1 rounded-full bg-[#2d3748]/40 border-[#7ebab5]/10 text-[#f6f5f5]/90 hover:bg-[#7ebab5]/20"
								onClick={() => onReaction && onReaction(id, reaction.emoji)}
							>
								<span className="mr-1">{reaction.emoji}</span>
								<span className="text-xs">{reaction.count}</span>
							</Button>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
