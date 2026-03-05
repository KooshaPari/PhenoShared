'use client';

import { Users, Wifi, WifiOff } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { CollaborationState, UserPresence } from '@/components/custom/BlockCanvas/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface CollaborationPresenceProps {
    documentId: string;
    currentUserId: string;
    currentUserName: string;
    currentUserAvatar?: string;
}

// Mock collaboration state for demonstration
const MOCK_USERS: UserPresence[] = [
    {
        userId: 'user-1',
        userName: 'Alice Johnson',
        userAvatar: undefined,
        lastSeen: new Date(),
        color: '#3B82F6',
    },
    {
        userId: 'user-2',
        userName: 'Bob Smith',
        userAvatar: undefined,
        lastSeen: new Date(Date.now() - 30000), // 30 seconds ago
        color: '#10B981',
    },
    {
        userId: 'user-3',
        userName: 'Carol Davis',
        userAvatar: undefined,
        blockId: 'block-123',
        lastSeen: new Date(),
        color: '#F59E0B',
    },
];

export const CollaborationPresence: React.FC<CollaborationPresenceProps> = ({
    documentId,
    currentUserId,
    currentUserName,
    currentUserAvatar,
}) => {
    const [collaborationState, setCollaborationState] = useState<CollaborationState>({
        activeUsers: [],
        currentUser: {
            userId: currentUserId,
            userName: currentUserName,
            userAvatar: currentUserAvatar,
            lastSeen: new Date(),
            color: '#8B5CF6',
        },
        isConnected: false,
    });

    // Simulate real-time collaboration
    useEffect(() => {
        // Simulate connection
        const connectTimer = setTimeout(() => {
            setCollaborationState(prev => ({
                ...prev,
                isConnected: true,
                activeUsers: MOCK_USERS.filter(user => user.userId !== currentUserId),
            }));
        }, 1000);

        // Simulate user activity updates
        const activityTimer = setInterval(() => {
            setCollaborationState(prev => ({
                ...prev,
                activeUsers: prev.activeUsers.map(user => ({
                    ...user,
                    lastSeen: Math.random() > 0.7 ? new Date() : user.lastSeen,
                    blockId: Math.random() > 0.8 ? `block-${Math.floor(Math.random() * 10)}` : user.blockId,
                })),
            }));
        }, 5000);

        return () => {
            clearTimeout(connectTimer);
            clearInterval(activityTimer);
        };
    }, [currentUserId]);

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map(part => part[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    const getTimeAgo = (date: Date) => {
        const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
        
        if (seconds < 30) return 'just now';
        if (seconds < 60) return `${seconds}s ago`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        return `${Math.floor(seconds / 3600)}h ago`;
    };

    const activeUsers = collaborationState.activeUsers.filter(
        user => new Date().getTime() - user.lastSeen.getTime() < 300000 // 5 minutes
    );

    return (
        <TooltipProvider>
            <div className="flex items-center gap-2 px-3 py-2 bg-background/80 backdrop-blur-sm border rounded-lg">
                {/* Connection Status */}
                <div className="flex items-center gap-1">
                    {collaborationState.isConnected ? (
                        <Wifi className="h-3 w-3 text-green-500" />
                    ) : (
                        <WifiOff className="h-3 w-3 text-red-500" />
                    )}
                    <span className="text-xs text-muted-foreground">
                        {collaborationState.isConnected ? 'Connected' : 'Connecting...'}
                    </span>
                </div>

                {/* Active Users Count */}
                {activeUsers.length > 0 && (
                    <>
                        <div className="w-px h-4 bg-border" />
                        <div className="flex items-center gap-1">
                            <Users className="h-3 w-3 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">
                                {activeUsers.length + 1} online
                            </span>
                        </div>
                    </>
                )}

                {/* User Avatars */}
                {activeUsers.length > 0 && (
                    <>
                        <div className="w-px h-4 bg-border" />
                        <div className="flex items-center -space-x-1">
                            {activeUsers.slice(0, 3).map((user) => (
                                <Tooltip key={user.userId}>
                                    <TooltipTrigger asChild>
                                        <div className="relative">
                                            <Avatar className="h-6 w-6 border-2 border-background">
                                                <AvatarImage src={user.userAvatar} />
                                                <AvatarFallback 
                                                    className="text-xs"
                                                    style={{ backgroundColor: user.color + '20', color: user.color }}
                                                >
                                                    {getInitials(user.userName)}
                                                </AvatarFallback>
                                            </Avatar>
                                            {/* Active indicator */}
                                            <div 
                                                className={cn(
                                                    'absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-background',
                                                    new Date().getTime() - user.lastSeen.getTime() < 30000
                                                        ? 'bg-green-500'
                                                        : 'bg-yellow-500'
                                                )}
                                            />
                                        </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom" className="text-xs">
                                        <div className="space-y-1">
                                            <div className="font-medium">{user.userName}</div>
                                            <div className="text-muted-foreground">
                                                {getTimeAgo(user.lastSeen)}
                                            </div>
                                            {user.blockId && (
                                                <Badge variant="secondary" className="text-xs">
                                                    Editing block
                                                </Badge>
                                            )}
                                        </div>
                                    </TooltipContent>
                                </Tooltip>
                            ))}
                            
                            {/* Show overflow count */}
                            {activeUsers.length > 3 && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <div className="h-6 w-6 rounded-full bg-muted border-2 border-background flex items-center justify-center">
                                            <span className="text-xs font-medium">
                                                +{activeUsers.length - 3}
                                            </span>
                                        </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom" className="text-xs">
                                        <div className="space-y-1">
                                            {activeUsers.slice(3).map(user => (
                                                <div key={user.userId}>{user.userName}</div>
                                            ))}
                                        </div>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    </>
                )}
            </div>
        </TooltipProvider>
    );
};
