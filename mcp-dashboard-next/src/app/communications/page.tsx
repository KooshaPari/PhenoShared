"use client";

import React, { useState, useEffect } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "../../components/ui/tabs";
import { Badge } from "../../components/ui/badge";
import { ScrollArea } from "../../components/ui/scroll-area";
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "../../components/ui/avatar";
import {
	Search,
	Plus,
	MessageSquare,
	Users,
	Hash,
	Send,
	Paperclip,
	Smile,
	MoreHorizontal,
	Clock,
} from "lucide-react";
import { useApi } from "../../contexts/ApiContext";
import { MessageAnnotation } from "./components/MessageAnnotation";
import { Message } from "./components/Message";
import { useWebSocketMessages } from "./hooks/useWebSocketMessages";

// Mock data for development
const mockThreads = [
	{
		id: "thread-1",
		title: "Project Planning Discussion",
		participants: ["agent-1", "agent-2", "agent-3"],
		created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
		updated_at: new Date(Date.now() - 3600000).toISOString(),
		message_count: 24,
		unread_count: 3,
		last_message: {
			content: "I think we should prioritize the API integration first.",
			sender_name: "Research Agent",
			timestamp: new Date(Date.now() - 3600000).toISOString(),
		},
	},
	{
		id: "thread-2",
		title: "Bug Triage",
		participants: ["agent-1", "agent-4"],
		created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
		updated_at: new Date(Date.now() - 86400000).toISOString(),
		message_count: 18,
		unread_count: 0,
		last_message: {
			content: "All critical bugs have been addressed.",
			sender_name: "QA Agent",
			timestamp: new Date(Date.now() - 86400000).toISOString(),
		},
	},
	{
		id: "thread-3",
		title: "Weekly Status Update",
		participants: ["agent-1", "agent-2", "agent-3", "agent-4"],
		created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
		updated_at: new Date(Date.now() - 86400000 * 7).toISOString(),
		message_count: 32,
		unread_count: 0,
		last_message: {
			content: "Great progress this week, team!",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 7).toISOString(),
		},
	},
];

const mockDirectMessages = [
	{
		id: "dm-1",
		participant: {
			id: "agent-2",
			name: "Research Agent",
			avatar: "/avatars/research-agent.png",
			status: "online",
		},
		unread_count: 2,
		last_message: {
			content: "I've completed the market analysis you requested.",
			timestamp: new Date(Date.now() - 7200000).toISOString(),
		},
	},
	{
		id: "dm-2",
		participant: {
			id: "agent-3",
			name: "Writing Agent",
			avatar: "/avatars/writing-agent.png",
			status: "away",
		},
		unread_count: 0,
		last_message: {
			content: "The draft is ready for your review.",
			timestamp: new Date(Date.now() - 86400000).toISOString(),
		},
	},
	{
		id: "dm-3",
		participant: {
			id: "agent-4",
			name: "QA Agent",
			avatar: "/avatars/qa-agent.png",
			status: "offline",
		},
		unread_count: 0,
		last_message: {
			content: "All tests are passing now.",
			timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
		},
	},
];

const mockChannels = [
	{
		id: "channel-1",
		name: "general",
		description: "General discussion",
		members: 12,
		unread_count: 5,
	},
	{
		id: "channel-2",
		name: "development",
		description: "Development discussions",
		members: 8,
		unread_count: 0,
	},
	{
		id: "channel-3",
		name: "announcements",
		description: "Important announcements",
		members: 15,
		unread_count: 1,
	},
];

// Mock messages for different threads
const mockMessagesByThread = {
	"thread-1": [
		{
			id: "msg-1-1",
			content: "I've started working on the new feature implementation.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-123",
					name: "Implement new feature",
					status: "in_progress",
				},
			],
			reactions: [
				{ emoji: "👍", count: 3, users: ["agent-2", "agent-3", "current-user"] },
				{ emoji: "🚀", count: 2, users: ["agent-4", "agent-2"] }
			],
		},
		{
			id: "msg-1-2",
			content:
				"The API integration is complete. Here's the documentation link: https://api.example.com/docs",
			sender_id: "agent-2",
			sender_name: "Research Agent",
			timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-124",
					name: "API Integration",
					status: "completed",
				},
			],
		},
		{
			id: "msg-1-3",
			content: "Great work team! Let's move on to the next phase.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 3600000 * 1).toISOString(),
		},
	],
	"thread-2": [
		{
			id: "msg-2-1",
			content: "We need to fix these critical bugs before the release.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-200",
					name: "Fix critical bugs",
					status: "in_progress",
				},
			],
		},
		{
			id: "msg-2-2",
			content: "I've identified three critical issues in the authentication flow.",
			sender_id: "agent-4",
			sender_name: "QA Agent",
			timestamp: new Date(Date.now() - 86400000 * 1.5).toISOString(),
		},
		{
			id: "msg-2-3",
			content: "All critical bugs have been addressed.",
			sender_id: "agent-4",
			sender_name: "QA Agent",
			timestamp: new Date(Date.now() - 86400000).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-200",
					name: "Fix critical bugs",
					status: "completed",
				},
			],
		},
	],
	"thread-3": [
		{
			id: "msg-3-1",
			content: "Let's review what we've accomplished this week.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 7.2).toISOString(),
		},
		{
			id: "msg-3-2",
			content: "I've completed the data migration task ahead of schedule.",
			sender_id: "agent-2",
			sender_name: "Research Agent",
			timestamp: new Date(Date.now() - 86400000 * 7.15).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-301",
					name: "Data Migration",
					status: "completed",
				},
			],
		},
		{
			id: "msg-3-3",
			content: "The documentation has been updated with the latest changes.",
			sender_id: "agent-3",
			sender_name: "Writing Agent",
			timestamp: new Date(Date.now() - 86400000 * 7.1).toISOString(),
		},
		{
			id: "msg-3-4",
			content: "All tests are passing on the new infrastructure.",
			sender_id: "agent-4",
			sender_name: "QA Agent",
			timestamp: new Date(Date.now() - 86400000 * 7.05).toISOString(),
		},
		{
			id: "msg-3-5",
			content: "Great progress this week, team!",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 7).toISOString(),
			reactions: [
				{ emoji: "🎉", count: 4, users: ["agent-2", "agent-3", "agent-4", "current-user"] },
				{ emoji: "👏", count: 3, users: ["agent-2", "agent-3", "current-user"] }
			],
		},
	],
};

// Mock messages for direct messages
const mockMessagesByDM = {
	"dm-1": [
		{
			id: "dm-1-1",
			content: "Can you provide an update on the market analysis?",
			sender_id: "current-user",
			sender_name: "Current User",
			timestamp: new Date(Date.now() - 86400000).toISOString(),
		},
		{
			id: "dm-1-2",
			content: "I'm almost done. Just finalizing the competitive landscape section.",
			sender_id: "agent-2",
			sender_name: "Research Agent",
			timestamp: new Date(Date.now() - 43200000).toISOString(),
		},
		{
			id: "dm-1-3",
			content: "I've completed the market analysis you requested.",
			sender_id: "agent-2",
			sender_name: "Research Agent",
			timestamp: new Date(Date.now() - 7200000).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-dm1",
					name: "Market Analysis",
					status: "completed",
				},
			],
		},
	],
	"dm-2": [
		{
			id: "dm-2-1",
			content: "How's the documentation draft coming along?",
			sender_id: "current-user",
			sender_name: "Current User",
			timestamp: new Date(Date.now() - 259200000).toISOString(),
		},
		{
			id: "dm-2-2",
			content: "I'm making good progress. Working on the API reference section now.",
			sender_id: "agent-3",
			sender_name: "Writing Agent",
			timestamp: new Date(Date.now() - 172800000).toISOString(),
		},
		{
			id: "dm-2-3",
			content: "The draft is ready for your review.",
			sender_id: "agent-3",
			sender_name: "Writing Agent",
			timestamp: new Date(Date.now() - 86400000).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-dm2",
					name: "Documentation Draft",
					status: "completed",
				},
			],
		},
	],
	"dm-3": [
		{
			id: "dm-3-1",
			content: "How are the regression tests going?",
			sender_id: "current-user",
			sender_name: "Current User",
			timestamp: new Date(Date.now() - 86400000 * 5).toISOString(),
		},
		{
			id: "dm-3-2",
			content: "Found a few edge cases that need fixing. Working on it now.",
			sender_id: "agent-4",
			sender_name: "QA Agent",
			timestamp: new Date(Date.now() - 86400000 * 4).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-dm3",
					name: "Regression Testing",
					status: "in_progress",
				},
			],
		},
		{
			id: "dm-3-3",
			content: "All tests are passing now.",
			sender_id: "agent-4",
			sender_name: "QA Agent",
			timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
			annotations: [
				{
					type: "task",
					id: "task-dm3",
					name: "Regression Testing",
					status: "completed",
				},
			],
		},
	],
};

// Mock messages for channels
const mockMessagesByChannel = {
	"channel-1": [
		{
			id: "ch-1-1",
			content: "Welcome to the general channel! This is where we discuss everything project-related.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 30).toISOString(),
		},
		{
			id: "ch-1-2",
			content: "Has anyone seen the latest product metrics? They're looking good!",
			sender_id: "agent-2",
			sender_name: "Research Agent",
			timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
		},
		{
			id: "ch-1-3",
			content: "We're planning to deploy the new version this weekend. Please make sure all your changes are merged by Friday.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000).toISOString(),
			annotations: [
				{
					type: "project",
					id: "project-general",
					name: "Weekly Release",
					status: "active",
				},
			],
		},
	],
	"channel-2": [
		{
			id: "ch-2-1",
			content: "Welcome to the development channel. Technical discussions only, please.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 60).toISOString(),
		},
		{
			id: "ch-2-2",
			content: "We should consider migrating to the new API version soon.",
			sender_id: "agent-2",
			sender_name: "Research Agent",
			timestamp: new Date(Date.now() - 86400000 * 5).toISOString(),
		},
		{
			id: "ch-2-3",
			content: "I've pushed the latest changes to the repository.",
			sender_id: "agent-3",
			sender_name: "Writing Agent",
			timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
			annotations: [
				{
					type: "workflow",
					id: "workflow-2",
					name: "Code Deployment",
					status: "active",
				},
			],
		},
	],
	"channel-3": [
		{
			id: "ch-3-1",
			content: "This channel is for important announcements only.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 90).toISOString(),
		},
		{
			id: "ch-3-2",
			content: "We're proud to announce that our project has reached 1.0! Thanks everyone for your hard work.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 30).toISOString(),
			annotations: [
				{
					type: "project",
					id: "project-milestone",
					name: "Version 1.0 Release",
					status: "completed",
				},
			],
			reactions: [
				{ emoji: "🎉", count: 5, users: ["agent-2", "agent-3", "agent-4", "current-user", "agent-5"] },
				{ emoji: "🥳", count: 3, users: ["agent-2", "agent-3", "current-user"] },
				{ emoji: "👏", count: 4, users: ["agent-2", "agent-4", "agent-3", "agent-5"] }
			],
		},
		{
			id: "ch-3-3",
			content: "Starting next week, we'll be implementing a new sprint structure. Details will be shared in the team meeting.",
			sender_id: "agent-1",
			sender_name: "Manager Agent",
			timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
		},
	],
};

// Default messages to show initially
const mockMessages = mockMessagesByThread["thread-1"];

// Thread List Item component
const ThreadListItem = ({ thread, isActive, onClick }) => {
	return (
		<div
			className={`flex flex-col p-3 cursor-pointer hover:bg-[#1f2022]/50 ${
				isActive ? "bg-[#7ebab5]/10" : ""
			}`}
			onClick={onClick}>
			<div className='flex justify-between items-start'>
				<div className='font-medium text-[#f6f5f5]'>{thread.title}</div>
				{thread.unread_count > 0 && (
					<Badge className='bg-[#7ebab5] text-[#1f2022]'>
						{thread.unread_count}
					</Badge>
				)}
			</div>
			<div className='text-sm text-[#f6f5f5]/70 mt-1 line-clamp-1'>
				{thread.last_message?.content}
			</div>
			<div className='flex justify-between items-center mt-2 text-xs text-[#f6f5f5]/50'>
				<div className='flex items-center'>
					<MessageSquare className='h-3 w-3 mr-1' />
					<span>{thread.message_count}</span>
				</div>
				<div className='flex items-center'>
					<Clock className='h-3 w-3 mr-1' />
					<span>{new Date(thread.updated_at).toLocaleDateString()}</span>
				</div>
			</div>
		</div>
	);
};

// Direct Message List Item component
const DMListItem = ({ dm, isActive, onClick }) => {
	return (
		<div
			className={`flex items-center p-3 cursor-pointer hover:bg-[#1f2022]/50 ${
				isActive ? "bg-[#7ebab5]/10" : ""
			}`}
			onClick={onClick}>
			<Avatar className='h-8 w-8 mr-3'>
				<AvatarImage src={dm.participant.avatar} alt={dm.participant.name} />
				<AvatarFallback>{dm.participant.name.charAt(0)}</AvatarFallback>
			</Avatar>
			<div className='flex-1'>
				<div className='flex justify-between items-center'>
					<div className='font-medium text-[#f6f5f5]'>
						{dm.participant.name}
					</div>
					{dm.unread_count > 0 && (
						<Badge className='bg-[#7ebab5] text-[#1f2022]'>
							{dm.unread_count}
						</Badge>
					)}
				</div>
				<div className='text-sm text-[#f6f5f5]/70 line-clamp-1'>
					{dm.last_message?.content}
				</div>
			</div>
		</div>
	);
};

// Channel List Item component
const ChannelListItem = ({ channel, isActive, onClick }) => {
	return (
		<div
			className={`flex items-center p-3 cursor-pointer hover:bg-[#1f2022]/50 ${
				isActive ? "bg-[#7ebab5]/10" : ""
			}`}
			onClick={onClick}>
			<Hash className='h-5 w-5 mr-3 text-[#f6f5f5]/70' />
			<div className='flex-1'>
				<div className='flex justify-between items-center'>
					<div className='font-medium text-[#f6f5f5]'>{channel.name}</div>
					{channel.unread_count > 0 && (
						<Badge className='bg-[#7ebab5] text-[#1f2022]'>
							{channel.unread_count}
						</Badge>
					)}
				</div>
				<div className='text-xs text-[#f6f5f5]/50 flex items-center'>
					<Users className='h-3 w-3 mr-1' />
					<span>{channel.members} members</span>
				</div>
			</div>
		</div>
	);
};

// Main Communications Page component
export default function CommunicationsPage() {
	const { wsStatus } = useApi();
	const [activeView, setActiveView] = useState("threads");
	const [selectedItemId, setSelectedItemId] = useState(null);
	const [messageInput, setMessageInput] = useState("");
	const [currentMessages, setCurrentMessages] = useState([]);
	const [searchQuery, setSearchQuery] = useState("");
	const [emojiPickerState, setEmojiPickerState] = useState({
		isOpen: false,
		targetMessageId: null,
		position: { x: 0, y: 0 }
	});

	// Set initial selection
	useEffect(() => {
		if (mockThreads.length > 0 && activeView === "threads") {
			const initialThreadId = mockThreads[0].id;
			setSelectedItemId(initialThreadId);
			setCurrentMessages(mockMessagesByThread[initialThreadId] || []);
		} else if (mockDirectMessages.length > 0 && activeView === "dms") {
			const initialDmId = mockDirectMessages[0].id;
			setSelectedItemId(initialDmId);
			setCurrentMessages(mockMessagesByDM[initialDmId] || []);
		} else if (mockChannels.length > 0 && activeView === "channels") {
			const initialChannelId = mockChannels[0].id;
			setSelectedItemId(initialChannelId);
			setCurrentMessages(mockMessagesByChannel[initialChannelId] || []);
		}
	}, [activeView]);

	// Handle item selection
	const handleItemSelect = (id) => {
		setSelectedItemId(id);
		
		// Set the appropriate messages based on the active view and selected item
		if (activeView === "threads") {
			setCurrentMessages(mockMessagesByThread[id] || []);
		} else if (activeView === "dms") {
			setCurrentMessages(mockMessagesByDM[id] || []);
		} else if (activeView === "channels") {
			setCurrentMessages(mockMessagesByChannel[id] || []);
		}
	};

	// Handle message send
	const handleSendMessage = () => {
		if (!messageInput.trim() || !selectedItemId) return;

		// In a real app, we would send the message to the server
		const newMessage = {
			id: `msg-${Date.now()}`,
			content: messageInput,
			sender_id: "current-user",
			sender_name: "Current User",
			timestamp: new Date().toISOString(),
			reactions: []
		};

		// Add the message to the correct conversation
		setCurrentMessages([...currentMessages, newMessage]);
		
		// Also update the appropriate mock data store so if the user switches views and comes back,
		// the new message is still there
		if (activeView === "threads" && mockMessagesByThread[selectedItemId]) {
			mockMessagesByThread[selectedItemId] = [...mockMessagesByThread[selectedItemId], newMessage];
		} else if (activeView === "dms" && mockMessagesByDM[selectedItemId]) {
			mockMessagesByDM[selectedItemId] = [...mockMessagesByDM[selectedItemId], newMessage];
		} else if (activeView === "channels" && mockMessagesByChannel[selectedItemId]) {
			mockMessagesByChannel[selectedItemId] = [...mockMessagesByChannel[selectedItemId], newMessage];
		}
		
		setMessageInput("");
	};
	
	// Handle reply to message
	const handleReplyToMessage = (messageId) => {
		// Find the message being replied to
		const replyToMessage = currentMessages.find(msg => msg.id === messageId);
		if (!replyToMessage) return;
		
		// Focus the input and add a quote/reference
		const replyPrefix = `Replying to ${replyToMessage.sender_name}: `;
		setMessageInput(replyPrefix);
		
		// In a real app, we would also set a parent_id on the new message
		// to create a threaded conversation
		
		// Focus the input field
		const inputEl = document.querySelector('input[placeholder="Type a message..."]');
		if (inputEl) {
			inputEl.focus();
		}
	};
	
	// Handle reactions
	const handleReaction = (messageId, emoji) => {
		// If no emoji was selected (user clicked the emoji button to open picker)
		if (!emoji) {
			// In a real app, this would open an emoji picker
			// For now, we'll just use a default emoji
			emoji = "👍";
		}
		
		// Update the messages with the new reaction
		const updatedMessages = currentMessages.map(message => {
			if (message.id === messageId) {
				// Create a copy of the message
				const updatedMessage = { ...message };
				
				// Initialize reactions array if it doesn't exist
				if (!updatedMessage.reactions) {
					updatedMessage.reactions = [];
				}
				
				// Check if this reaction already exists
				const existingReaction = updatedMessage.reactions.find(r => r.emoji === emoji);
				
				if (existingReaction) {
					// Check if the current user has already added this reaction
					const userIndex = existingReaction.users.indexOf("current-user");
					
					if (userIndex >= 0) {
						// User has already reacted, remove their reaction
						existingReaction.users = existingReaction.users.filter(u => u !== "current-user");
						existingReaction.count--;
						
						// If no users left with this reaction, remove it
						if (existingReaction.count === 0) {
							updatedMessage.reactions = updatedMessage.reactions.filter(r => r.emoji !== emoji);
						}
					} else {
						// Add user's reaction
						existingReaction.users.push("current-user");
						existingReaction.count++;
					}
				} else {
					// Add new reaction
					updatedMessage.reactions.push({
						emoji,
						count: 1,
						users: ["current-user"]
					});
				}
				
				return updatedMessage;
			}
			return message;
		});
		
		// Update current messages
		setCurrentMessages(updatedMessages);
		
		// Update the appropriate mock data store
		if (activeView === "threads" && mockMessagesByThread[selectedItemId]) {
			mockMessagesByThread[selectedItemId] = updatedMessages;
		} else if (activeView === "dms" && mockMessagesByDM[selectedItemId]) {
			mockMessagesByDM[selectedItemId] = updatedMessages;
		} else if (activeView === "channels" && mockMessagesByChannel[selectedItemId]) {
			mockMessagesByChannel[selectedItemId] = updatedMessages;
		}
	};

	// Filter items based on search query
	const filteredThreads = mockThreads.filter((thread) =>
		thread.title.toLowerCase().includes(searchQuery.toLowerCase())
	);

	const filteredDMs = mockDirectMessages.filter((dm) =>
		dm.participant.name.toLowerCase().includes(searchQuery.toLowerCase())
	);

	const filteredChannels = mockChannels.filter((channel) =>
		channel.name.toLowerCase().includes(searchQuery.toLowerCase())
	);

	// Get current conversation title
	const getCurrentTitle = () => {
		if (activeView === "threads") {
			const thread = mockThreads.find((t) => t.id === selectedItemId);
			return thread ? thread.title : "";
		} else if (activeView === "dms") {
			const dm = mockDirectMessages.find((d) => d.id === selectedItemId);
			return dm ? dm.participant.name : "";
		} else if (activeView === "channels") {
			const channel = mockChannels.find((c) => c.id === selectedItemId);
			return channel ? `#${channel.name}` : "";
		}
		return "";
	};

	return (
		<div className='container mx-auto h-[calc(100vh-4rem)]'>
			<div className='flex h-full overflow-hidden rounded-lg border border-[#7ebab5]/20 bg-[#2d3748]/80 backdrop-blur-md relative'>
				{/* Mobile sidebar menu - hidden by default */}
				<div className='sidebar-mobile-menu hidden absolute top-0 left-0 h-full z-10 w-4/5 max-w-xs bg-[#2d3748] border-r border-[#7ebab5]/20 shadow-lg sm:hidden'>
					<div className='flex justify-between items-center p-3 border-b border-[#7ebab5]/20'>
						<h3 className='font-medium text-[#7ebab5]'>Conversations</h3>
						<Button
							variant='ghost'
							size='icon'
							className='h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]'
							onClick={() => document.querySelector('.sidebar-mobile-menu').classList.add('hidden')}>
							<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
						</Button>
					</div>
					{/* Mobile sidebar content - duplicated from desktop sidebar */}
					<div className='flex-1 flex flex-col overflow-hidden'>
						<Tabs
							defaultValue='threads'
							className='flex-1 flex flex-col'
							onValueChange={setActiveView}>
							<TabsList className='bg-[#1f2022]/30 border-b border-[#7ebab5]/20 rounded-none justify-start px-2'>
								<TabsTrigger
									value='threads'
									className='data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]'>
									Threads
								</TabsTrigger>
								<TabsTrigger
									value='dms'
									className='data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]'>
									DMs
								</TabsTrigger>
								<TabsTrigger
									value='channels'
									className='data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]'>
									Channels
								</TabsTrigger>
							</TabsList>

							<ScrollArea className='flex-1'>
								<TabsContent value='threads' className='m-0 p-0'>
									<div className='flex justify-between items-center p-3 border-b border-[#7ebab5]/10'>
										<h3 className='text-sm font-medium text-[#f6f5f5]'>
											Threads
										</h3>
										<Button
											variant='ghost'
											size='icon'
											className='h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
											<Plus size={16} />
										</Button>
									</div>
									<div>
										{filteredThreads.map((thread) => (
											<ThreadListItem
												key={thread.id}
												thread={thread}
												isActive={selectedItemId === thread.id}
												onClick={() => {
													handleItemSelect(thread.id);
													document.querySelector('.sidebar-mobile-menu').classList.add('hidden');
												}}
											/>
										))}
									</div>
								</TabsContent>

								<TabsContent value='dms' className='m-0 p-0'>
									<div className='flex justify-between items-center p-3 border-b border-[#7ebab5]/10'>
										<h3 className='text-sm font-medium text-[#f6f5f5]'>
											Direct Messages
										</h3>
										<Button
											variant='ghost'
											size='icon'
											className='h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
											<Plus size={16} />
										</Button>
									</div>
									<div>
										{filteredDMs.map((dm) => (
											<DMListItem
												key={dm.id}
												dm={dm}
												isActive={selectedItemId === dm.id}
												onClick={() => {
													handleItemSelect(dm.id);
													document.querySelector('.sidebar-mobile-menu').classList.add('hidden');
												}}
											/>
										))}
									</div>
								</TabsContent>

								<TabsContent value='channels' className='m-0 p-0'>
									<div className='flex justify-between items-center p-3 border-b border-[#7ebab5]/10'>
										<h3 className='text-sm font-medium text-[#f6f5f5]'>
											Channels
										</h3>
										<Button
											variant='ghost'
											size='icon'
											className='h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
											<Plus size={16} />
										</Button>
									</div>
									<div>
										{filteredChannels.map((channel) => (
											<ChannelListItem
												key={channel.id}
												channel={channel}
												isActive={selectedItemId === channel.id}
												onClick={() => {
													handleItemSelect(channel.id);
													document.querySelector('.sidebar-mobile-menu').classList.add('hidden');
												}}
											/>
										))}
									</div>
								</TabsContent>
							</ScrollArea>

							<div className='p-3 border-t border-[#7ebab5]/20'>
								<div className='flex items-center justify-between'>
									<div className='flex items-center'>
										<Badge
											variant='outline'
											className={
												wsStatus === "connected"
													? "bg-green-500/10 text-green-500 border-green-500/20"
													: "bg-red-500/10 text-red-500 border-red-500/20"
											}>
											{wsStatus === "connected" ? "Connected" : "Disconnected"}
										</Badge>
									</div>
								</div>
							</div>
						</Tabs>
					</div>
				</div>
				
				{/* Desktop Left Sidebar */}
				<div className='w-64 md:w-80 border-r border-[#7ebab5]/20 flex flex-col hidden sm:flex'>
					<div className='p-3 border-b border-[#7ebab5]/20'>
						<div className='relative'>
							<Search
								className='absolute left-2 top-1/2 transform -translate-y-1/2 text-[#f6f5f5]/50'
								size={16}
							/>
							<Input
								placeholder='Search...'
								className='pl-8 bg-[#1f2022]/50 border-[#7ebab5]/20 text-[#f6f5f5]'
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
							/>
						</div>
					</div>

					<Tabs
						defaultValue='threads'
						className='flex-1 flex flex-col'
						onValueChange={setActiveView}>
						<TabsList className='bg-[#1f2022]/30 border-b border-[#7ebab5]/20 rounded-none justify-start px-2'>
							<TabsTrigger
								value='threads'
								className='data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]'>
								Threads
							</TabsTrigger>
							<TabsTrigger
								value='dms'
								className='data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]'>
								DMs
							</TabsTrigger>
							<TabsTrigger
								value='channels'
								className='data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]'>
								Channels
							</TabsTrigger>
						</TabsList>

						<ScrollArea className='flex-1'>
							<TabsContent value='threads' className='m-0 p-0'>
								<div className='flex justify-between items-center p-3 border-b border-[#7ebab5]/10'>
									<h3 className='text-sm font-medium text-[#f6f5f5]'>
										Threads
									</h3>
									<Button
										variant='ghost'
										size='icon'
										className='h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
										<Plus size={16} />
									</Button>
								</div>
								<div>
									{filteredThreads.map((thread) => (
										<ThreadListItem
											key={thread.id}
											thread={thread}
											isActive={selectedItemId === thread.id}
											onClick={() => handleItemSelect(thread.id)}
										/>
									))}
								</div>
							</TabsContent>

							<TabsContent value='dms' className='m-0 p-0'>
								<div className='flex justify-between items-center p-3 border-b border-[#7ebab5]/10'>
									<h3 className='text-sm font-medium text-[#f6f5f5]'>
										Direct Messages
									</h3>
									<Button
										variant='ghost'
										size='icon'
										className='h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
										<Plus size={16} />
									</Button>
								</div>
								<div>
									{filteredDMs.map((dm) => (
										<DMListItem
											key={dm.id}
											dm={dm}
											isActive={selectedItemId === dm.id}
											onClick={() => handleItemSelect(dm.id)}
										/>
									))}
								</div>
							</TabsContent>

							<TabsContent value='channels' className='m-0 p-0'>
								<div className='flex justify-between items-center p-3 border-b border-[#7ebab5]/10'>
									<h3 className='text-sm font-medium text-[#f6f5f5]'>
										Channels
									</h3>
									<Button
										variant='ghost'
										size='icon'
										className='h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
										<Plus size={16} />
									</Button>
								</div>
								<div>
									{filteredChannels.map((channel) => (
										<ChannelListItem
											key={channel.id}
											channel={channel}
											isActive={selectedItemId === channel.id}
											onClick={() => handleItemSelect(channel.id)}
										/>
									))}
								</div>
							</TabsContent>
						</ScrollArea>

						<div className='p-3 border-t border-[#7ebab5]/20'>
							<div className='flex items-center justify-between'>
								<div className='flex items-center'>
									<Badge
										variant='outline'
										className={
											wsStatus === "connected"
												? "bg-green-500/10 text-green-500 border-green-500/20"
												: "bg-red-500/10 text-red-500 border-red-500/20"
										}>
										{wsStatus === "connected" ? "Connected" : "Disconnected"}
									</Badge>
								</div>
							</div>
						</div>
					</Tabs>
				</div>

				{/* Main Chat Area */}
				<div className='flex-1 flex flex-col w-full'>
					{/* Chat Header */}
					<div className='p-3 border-b border-[#7ebab5]/20 flex justify-between items-center'>
						<div className="flex items-center">
							<Button 
								variant="ghost" 
								size="icon" 
								className="mr-2 sm:hidden text-[#7ebab5]"
								onClick={() => document.querySelector('.sidebar-mobile-menu').classList.toggle('hidden')}>
								<MessageSquare className="h-5 w-5" />
							</Button>
							<h2 className='text-lg font-semibold text-[#7ebab5]'>
								{getCurrentTitle()}
							</h2>
						</div>
						<div className='flex items-center gap-2'>
							<Button
								variant='ghost'
								size='icon'
								className='h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
								<Users size={16} />
							</Button>
							<Button
								variant='ghost'
								size='icon'
								className='h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
								<MoreHorizontal size={16} />
							</Button>
						</div>
					</div>

					{/* Messages */}
					<ScrollArea className='flex-1 p-4'>
						<div className='space-y-1'>
							{currentMessages && currentMessages.length > 0 ? (
								currentMessages.map((message) => (
									<Message 
										key={message?.id || `msg-${Math.random()}`} 
										{...message}
										isCurrentUser={message.sender_id === "current-user"}
										onReply={(messageId) => handleReplyToMessage(messageId)}
										onReaction={(messageId, emoji) => handleReaction(messageId, emoji)}
									/>
								))
							) : (
								<div className="text-center text-[#f6f5f5]/50 py-8">
									No messages yet
								</div>
							)}
						</div>
					</ScrollArea>

					{/* Message Input */}
					<div className='p-3 border-t border-[#7ebab5]/20'>
						<div className='flex items-center gap-2'>
							<Button
								variant='ghost'
								size='icon'
								className='h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
								<Paperclip size={16} />
							</Button>
							<Input
								placeholder='Type a message...'
								className='flex-1 bg-[#1f2022]/50 border-[#7ebab5]/20 text-[#f6f5f5]'
								value={messageInput}
								onChange={(e) => setMessageInput(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter" && !e.shiftKey) {
										e.preventDefault();
										handleSendMessage();
									}
								}}
							/>
							<Button
								variant='ghost'
								size='icon'
								className='h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
								<Smile size={16} />
							</Button>
							<Button
								className='bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]'
								onClick={handleSendMessage}
								disabled={!messageInput.trim()}>
								<Send size={16} className='mr-1 sm:block hidden' />
								<span className="hidden sm:inline">Send</span>
								<Send size={16} className='sm:hidden block' />
							</Button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}