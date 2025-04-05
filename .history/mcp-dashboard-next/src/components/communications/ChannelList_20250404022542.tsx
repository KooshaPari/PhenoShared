'use client'; // Add this directive for client components

import React, { useState } from 'react';
import { mockChannels, mockUser } from '@/data/mock-chat'; // Adjust path as needed
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils"; // Assuming you have a utility for class names

// Define the expected prop type
interface ChannelListProps {
  onSelectChannel: (channelId: string) => void;
}

const ChannelList: React.FC<ChannelListProps> = ({ onSelectChannel }) => {
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(mockChannels[0]?.id || null);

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
          {mockChannels.filter(c => c.type === 'channel').map((channel) => (
            <Button
