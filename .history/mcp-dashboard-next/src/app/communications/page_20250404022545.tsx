"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  CheckCircle2,
  AlertCircle,
  Workflow,
  Briefcase,
  Bot
} from "lucide-react";
import { useApi } from "@/contexts/ApiContext";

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
      timestamp: new Date(Date.now() - 3600000).toISOString()
    }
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
      timestamp: new Date(Date.now() - 86400000).toISOString()
    }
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
      timestamp: new Date(Date.now() - 86400000 * 7).toISOString()
    }
  }
];

const mockDirectMessages = [
  {
    id: "dm-1",
    participant: {
      id: "agent-2",
      name: "Research Agent",
      avatar: "/avatars/research-agent.png",
      status: "online"
    },
    unread_count: 2,
    last_message: {
      content: "I've completed the market analysis you requested.",
      timestamp: new Date(Date.now() - 7200000).toISOString()
    }
  },
  {
    id: "dm-2",
    participant: {
      id: "agent-3",
      name: "Writing Agent",
      avatar: "/avatars/writing-agent.png",
      status: "away"
    },
    unread_count: 0,
    last_message: {
      content: "The draft is ready for your review.",
      timestamp: new Date(Date.now() - 86400000).toISOString()
    }
  },
  {
    id: "dm-3",
    participant: {
      id: "agent-4",
      name: "QA Agent",
      avatar: "/avatars/qa-agent.png",
      status: "offline"
    },
    unread_count: 0,
    last_message: {
      content: "All tests are passing now.",
      timestamp: new Date(Date.now() - 86400000 * 3).toISOString()
    }
  }
];

const mockChannels = [
  {
    id: "channel-1",
    name: "general",
    description: "General discussion",
    members: 12,
    unread_count: 5
  },
  {
    id: "channel-2",
    name: "development",
    description: "Development discussions",
    members: 8,
    unread_count: 0
  },
  {
    id: "channel-3",
    name: "announcements",
    description: "Important announcements",
    members: 15,
    unread_count: 1
  }
];

const mockMessages = [
  {
    id: "msg-1",
    content: "I've started working on the new feature implementation.",
    sender_id: "agent-1",
    sender_name: "Manager Agent",
    timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
    annotations: [
      {
        type: "task",
        id: "task-123",
        name: "Implement new feature",
        status: "in_progress"
      }
    ]
  },
  {
    id: "msg-2",
    content: "The API integration is complete. Here's the documentation link: https://api.example.com/docs",
    sender_id: "agent-2",
    sender_name: "Research Agent",
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    annotations: [
      {
        type: "task",
        id: "task-124",
        name: "API Integration",
        status: "completed"
      }
    ]
  },
  {
    id: "msg-3",
    content: "I've reviewed the code and found a few issues that need to be addressed.",
    sender_id: "agent-4",
    sender_name: "QA Agent",
    timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
    annotations: [
      {
        type: "workflow",
        id: "workflow-1",
        name: "Code Review Process",
        status: "active"
      }
    ]
  },
  {
    id: "msg-4",
    content: "The project timeline has been updated. We need to deliver by next Friday.",
    sender_id: "agent-1",
    sender_name: "Manager Agent",
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    annotations: [
      {
        type: "project",
        id: "project-1",
        name: "Feature Development",
        status: "active"
      }
    ]
  },
  {
    id: "msg-5",
    content: "I'm working on fixing those issues now. Should be done by EOD.",
    sender_id: "agent-3",
    sender_name: "Writing Agent",
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    annotations: [
      {
        type: "task",
        id: "task-125",
        name: "Fix code issues",
        status: "in_progress"
      }
    ]
  }
];

// Message Annotation component
const MessageAnnotation = ({ annotation }) => {
  const getAnnotationColor = (type, status) => {
    if (type === "task") {
      switch (status) {
        case "completed": return "bg-green-500/10 text-green-500 border-green-500/30";
        case "in_progress": return "bg-blue-500/10 text-blue-500 border-blue-500/30";
        case "blocked": return "bg-red-500/10 text-red-500 border-red-500/30";
        default: return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      }
    } else if (type === "workflow") {
      switch (status) {
        case "active": return "bg-purple-500/10 text-purple-500 border-purple-500/30";
        case "paused": return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
        default: return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      }
    } else if (type === "project") {
      switch (status) {
        case "active": return "bg-[#7ebab5]/10 text-[#7ebab5] border-[#7ebab5]/30";
        case "completed": return "bg-green-500/10 text-green-500 border-green-500/30";
        default: return "bg-gray-500/10 text-gray-500 border-gray-500/30";
      }
    }
    return "bg-gray-500/10 text-gray-500 border-gray-500/30";
  };

  const getAnnotationIcon = (type) => {
    switch (type) {
      case "task": return <CheckCircle2 className="h-3 w-3 mr-1" />;
      case "workflow": return <Workflow className="h-3 w-3 mr-1" />;
      case "project": return <Briefcase className="h-3 w-3 mr-1" />;
      case "agent": return <Bot className="h-3 w-3 mr-1" />;
      default: return null;
    }
  };

  return (
    <Badge 
      variant="outline" 
      className={`${getAnnotationColor(annotation.type, annotation.status)} cursor-pointer hover:opacity-80 transition-opacity`}
    >
      <div className="flex items-center">
        {getAnnotationIcon(annotation.type)}
        <span>{annotation.name}</span>
      </div>
    </Badge>
  );
};

// Message component
const Message = ({ message }) => {
  return (
    <div className="flex gap-3 py-4 group">
      <Avatar className="h-8 w-8">
        <AvatarImage src={`/avatars/${message.sender_id}.png`} alt={message.sender_name} />
        <AvatarFallback>{message.sender_name.charAt(0)}</AvatarFallback>
      </Avatar>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#f6f5f5]">{message.sender_name}</span>
          <span className="text-xs text-[#f6f5f5]/50">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity">
            <MoreHorizontal className="h-4 w-4 text-[#f6f5f5]/50" />
          </Button>
        </div>
        <div className="mt-1 text-[#f6f5f5]/90">{message.content}</div>
        {message.annotations && message.annotations.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {message.annotations.map((annotation, index) => (
              <MessageAnnotation key={index} annotation={annotation} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Thread List Item component
const ThreadListItem = ({ thread, isActive, onClick }) => {
  return (
    <div 
      className={`flex flex-col p-3 cursor-pointer hover:bg-[#1f2022]/50 ${isActive ? 'bg-[#7ebab5]/10' : ''}`}
      onClick={onClick}
    >
      <div className="flex justify-between items-start">
        <div className="font-medium text-[#f6f5f5]">{thread.title}</div>
        {thread.unread_count > 0 && (
          <Badge className="bg-[#7ebab5] text-[#1f2022]">{thread.unread_count}</Badge>
        )}
      </div>
      <div className="text-sm text-[#f6f5f5]/70 mt-1 line-clamp-1">
        {thread.last_message?.content}
      </div>
      <div className="flex justify-between items-center mt-2 text-xs text-[#f6f5f5]/50">
        <div className="flex items-center">
          <MessageSquare className="h-3 w-3 mr-1" />
          <span>{thread.message_count}</span>
        </div>
        <div className="flex items-center">
          <Clock className="h-3 w-3 mr-1" />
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
      className={`flex items-center p-3 cursor-pointer hover:bg-[#1f2022]/50 ${isActive ? 'bg-[#7ebab5]/10' : ''}`}
      onClick={onClick}
    >
      <Avatar className="h-8 w-8 mr-3">
        <AvatarImage src={dm.participant.avatar} alt={dm.participant.name} />
        <AvatarFallback>{dm.participant.name.charAt(0)}</AvatarFallback>
      </Avatar>
      <div className="flex-1">
        <div className="flex justify-between items-center">
          <div className="font-medium text-[#f6f5f5]">{dm.participant.name}</div>
          {dm.unread_count > 0 && (
            <Badge className="bg-[#7ebab5] text-[#1f2022]">{dm.unread_count}</Badge>
          )}
        </div>
        <div className="text-sm text-[#f6f5f5]/70 line-clamp-1">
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
      className={`flex items-center p-3 cursor-pointer hover:bg-[#1f2022]/50 ${isActive ? 'bg-[#7ebab5]/10' : ''}`}
      onClick={onClick}
    >
      <Hash className="h-5 w-5 mr-3 text-[#f6f5f5]/70" />
      <div className="flex-1">
        <div className="flex justify-between items-center">
          <div className="font-medium text-[#f6f5f5]">{channel.name}</div>
          {channel.unread_count > 0 && (
            <Badge className="bg-[#7ebab5] text-[#1f2022]">{channel.unread_count}</Badge>
          )}
        </div>
        <div className="text-xs text-[#f6f5f5]/50 flex items-center">
          <Users className="h-3 w-3 mr-1" />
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

  // Set initial selection
  useEffect(() => {
    if (mockThreads.length > 0 && activeView === "threads") {
      setSelectedItemId(mockThreads[0].id);
      setCurrentMessages(mockMessages);
    } else if (mockDirectMessages.length > 0 && activeView === "dms") {
      setSelectedItemId(mockDirectMessages[0].id);
      setCurrentMessages(mockMessages);
    } else if (mockChannels.length > 0 && activeView === "channels") {
      setSelectedItemId(mockChannels[0].id);
      setCurrentMessages(mockMessages);
    }
  }, [activeView]);

  // Handle item selection
  const handleItemSelect = (id) => {
    setSelectedItemId(id);
    // In a real app, we would fetch messages for the selected item
    setCurrentMessages(mockMessages);
  };

  // Handle message send
  const handleSendMessage = () => {
    if (!messageInput.trim()) return;
    
    // In a real app, we would send the message to the server
    const newMessage = {
      id: `msg-${Date.now()}`,
      content: messageInput,
      sender_id: "current-user",
      sender_name: "Current User",
      timestamp: new Date().toISOString(),
    };
    
    setCurrentMessages([...currentMessages, newMessage]);
    setMessageInput("");
  };

  // Filter items based on search query
  const filteredThreads = mockThreads.filter(thread => 
    thread.title.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  const filteredDMs = mockDirectMessages.filter(dm => 
    dm.participant.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  const filteredChannels = mockChannels.filter(channel => 
    channel.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get current conversation title
  const getCurrentTitle = () => {
    if (activeView === "threads") {
      const thread = mockThreads.find(t => t.id === selectedItemId);
      return thread ? thread.title : "";
    } else if (activeView === "dms") {
      const dm = mockDirectMessages.find(d => d.id === selectedItemId);
      return dm ? dm.participant.name : "";
    } else if (activeView === "channels") {
      const channel = mockChannels.find(c => c.id === selectedItemId);
      return channel ? `#${channel.name}` : "";
    }
    return "";
  };

  return (
    <div className="container mx-auto h-[calc(100vh-4rem)]">
      <div className="flex h-full overflow-hidden rounded-lg border border-[#7ebab5]/20 bg-[#2d3748]/80 backdrop-blur-md">
        {/* Left Sidebar */}
        <div className="w-64 border-r border-[#7ebab5]/20 flex flex-col">
          <div className="p-3 border-b border-[#7ebab5]/20">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-[#f6f5f5]/50" size={16} />
              <Input
                placeholder="Search..."
                className="pl-8 bg-[#1f2022]/50 border-[#7ebab5]/20 text-[#f6f5f5]"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          
          <Tabs defaultValue="threads" className="flex-1 flex flex-col" onValueChange={setActiveView}>
            <TabsList className="bg-[#1f2022]/30 border-b border-[#7ebab5]/20 rounded-none justify-start px-2">
              <TabsTrigger value="threads" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
                Threads
              </TabsTrigger>
              <TabsTrigger value="dms" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
                DMs
              </TabsTrigger>
              <TabsTrigger value="channels" className="data-[state=active]:bg-[#7ebab5]/10 data-[state=active]:text-[#7ebab5]">
                Channels
              </TabsTrigger>
            </TabsList>
            
            <ScrollArea className="flex-1">
              <TabsContent value="threads" className="m-0 p-0">
                <div className="flex justify-between items-center p-3 border-b border-[#7ebab5]/10">
                  <h3 className="text-sm font-medium text-[#f6f5f5]">Threads</h3>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                    <Plus size={16} />
                  </Button>
                </div>
                <div>
                  {filteredThreads.map(thread => (
                    <ThreadListItem 
                      key={thread.id} 
                      thread={thread} 
                      isActive={selectedItemId === thread.id}
                      onClick={() => handleItemSelect(thread.id)}
                    />
                  ))}
                </div>
              </TabsContent>
              
              <TabsContent value="dms" className="m-0 p-0">
                <div className="flex justify-between items-center p-3 border-b border-[#7ebab5]/10">
                  <h3 className="text-sm font-medium text-[#f6f5f5]">Direct Messages</h3>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                    <Plus size={16} />
                  </Button>
                </div>
                <div>
                  {filteredDMs.map(dm => (
                    <DMListItem 
                      key={dm.id} 
                      dm={dm} 
                      isActive={selectedItemId === dm.id}
                      onClick={() => handleItemSelect(dm.id)}
                    />
                  ))}
                </div>
              </TabsContent>
              
              <TabsContent value="channels" className="m-0 p-0">
                <div className="flex justify-between items-center p-3 border-b border-[#7ebab5]/10">
                  <h3 className="text-sm font-medium text-[#f6f5f5]">Channels</h3>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                    <Plus size={16} />
                  </Button>
                </div>
                <div>
                  {filteredChannels.map(channel => (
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
            
            <div className="p-3 border-t border-[#7ebab5]/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Badge 
                    variant="outline" 
                    className={wsStatus === 'connected' 
                      ? 'bg-green-500/10 text-green-500 border-green-500/20' 
                      : 'bg-red-500/10 text-red-500 border-red-500/20'
                    }
                  >
                    {wsStatus === 'connected' ? 'Connected' : 'Disconnected'}
                  </Badge>
                </div>
              </div>
            </div>
          </Tabs>
        </div>
        
        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col">
          {/* Chat Header */}
          <div className="p-3 border-b border-[#7ebab5]/20 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-[#7ebab5]">{getCurrentTitle()}</h2>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                <Users size={16} />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                <MoreHorizontal size={16} />
              </Button>
            </div>
          </div>
          
          {/* Messages */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-1">
              {currentMessages.map(message => (
                <Message key={message.id} message={message} />
              ))}
            </div>
          </ScrollArea>
          
          {/* Message Input */}
          <div className="p-3 border-t border-[#7ebab5]/20">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                <Paperclip size={16} />
              </Button>
              <Input
                placeholder="Type a message..."
                className="flex-1 bg-[#1f2022]/50 border-[#7ebab5]/20 text-[#f6f5f5]"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
              />
              <Button variant="ghost" size="icon" className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]">
                <Smile size={16} />
              </Button>
              <Button 
                className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]"
                onClick={handleSendMessage}
                disabled={!messageInput.trim()}
              >
                <Send size={16} className="mr-1" />
                Send
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
