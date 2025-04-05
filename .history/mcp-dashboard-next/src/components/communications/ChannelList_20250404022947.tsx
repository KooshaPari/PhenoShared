'use client'; // Add this directive for client components

import React, { useState } from 'react';
// Import specific types along with mock data
import { mockChannels, mockUser, Channel, User } from '@/data/mock-chat'; // Use correct path alias
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils"; // Assuming you have a utility for class names

// Define the expected prop type
interface ChannelListProps {
  onSelectChannel: (channelId: string) => void;
}

const ChannelList: React.FC<ChannelListProps> = ({ onSelectChannel }) => {
  // Initialize with the first channel's ID or null if mockChannels is empty
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(mockChannels[0]?.id ?? null);

  const handleSelect = (channelId: string) => {
    setSelectedChannelId(channelId);
    onSelectChannel(channelId);
  };

  return (
    <div className="flex flex-col h-full bg-[#1f2022] text-[#f6f5f5]"> {/* Added background and text color */}
      <h2 className="text-lg font-semibold p-4 border-b border-border">Channels & DMs</h2>
      <ScrollArea className="flex-grow">
        <div className="p-2">
          <h3 className="text-xs font-semibold uppercase text-muted-foreground px-2 mb-2">Channels</h3>
          {/* Add type annotation for 'channel' */}
          {mockChannels.filter((c: Channel) => c.type === 'channel').map((channel: Channel) => (
            <Button
              key={channel.id}
              variant="ghost"
              className={cn(
                "w-full justify-start mb-1 px-2 text-[#f6f5f5] hover:bg-muted/50", // Adjusted colors
                selectedChannelId === channel.id && "bg-[#7ebab5]/20 text-[#7ebab5]" // Adjusted selected colors
              )}
              onClick={() => handleSelect(channel.id)}
            >
              # {channel.name}
              {/* Add conditional check for unreadCount > 0 */}
              {channel.unreadCount && channel.unreadCount > 0 && (
                <span className="ml-auto bg-[#7ebab5] text-[#1f2022] rounded-full px-2 py-0.5 text-xs font-semibold"> {/* Adjusted badge colors */}
                  {channel.unreadCount}
                </span>
              )}
            </Button>
          ))}
        </div>
        <div className="p-2">
          <h3 className="text-xs font-semibold uppercase text-muted-foreground px-2 mb-2">Direct Messages</h3>
          {/* Add type annotation for 'dm' */}
          {mockChannels.filter((c: Channel) => c.type === 'dm').map((dm: Channel) => {
             // Simple logic to find the other member in a DM for display
             // Add type annotation for 'm'
             const otherMember = dm.members?.find((m: User) => m.id !== mockUser.id);
             const displayName = otherMember ? otherMember.name : 'Unknown User';
             const avatarUrl = otherMember?.avatarUrl;
             const fallback = displayName.substring(0, 1).toUpperCase();

            return (
             <Button
                key={dm.id}
                variant="ghost"
                 className={cn(
                  "w-full justify-start mb-1 px-2 h-10 text-[#f6f5f5] hover:bg-muted/50", // Adjusted colors and height
                  selectedChannelId === dm.id && "bg-[#7ebab5]/20 text-[#7ebab5]" // Adjusted selected colors
                )}
                onClick={() => handleSelect(dm.id)}
              >
                 <Avatar className="h-6 w-6 mr-2">
                     <AvatarImage src={avatarUrl} alt={displayName} />
                     <AvatarFallback>{fallback}</AvatarFallback>
                 </Avatar>
                 <span className="truncate">{displayName}</span>
                 {/* Add conditional check for unreadCount > 0 */}
                 {dm.unreadCount && dm.unreadCount > 0 && (
                   <span className="ml-auto bg-[#7ebab5] text-[#1f2022] rounded-full px-2 py-0.5 text-xs font-semibold"> {/* Adjusted badge colors */}
                     {dm.unreadCount}
                   </span>
                 )}
              </Button>
            );
            })}
        </div>
      </ScrollArea>
    </div>
  );
};

export default ChannelList;
