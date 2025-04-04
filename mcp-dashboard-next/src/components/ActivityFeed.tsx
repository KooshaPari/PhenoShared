"use client";

import React, { useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

interface ActivityEvent {
  id: string;
  timestamp: string;
  type: 'message' | 'status' | 'task' | 'error' | 'system';
  source: string;
  target?: string;
  content: string;
}

interface ActivityFeedProps {
  events: ActivityEvent[];
  maxEvents?: number;
  title?: string;
}

const ActivityFeed: React.FC<ActivityFeedProps> = ({
  events,
  maxEvents = 50,
  title = "Activity Feed"
}) => {
  const feedRef = useRef<HTMLDivElement>(null);
  
  // Auto-scroll to bottom when new events arrive
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [events]);
  
  // Limit the number of events shown
  const displayEvents = events.slice(-maxEvents);
  
  // Format timestamp to readable time
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };
  
  // Get icon for event type
  const getEventIcon = (type: string) => {
    switch (type) {
      case 'message':
        return '💬';
      case 'status':
        return '🔄';
      case 'task':
        return '📋';
      case 'error':
        return '⚠️';
      case 'system':
        return '🔧';
      default:
        return '•';
    }
  };
  
  // Get color class for event type
  const getEventColorClass = (type: string) => {
    switch (type) {
      case 'message':
        return 'border-blue-500 bg-blue-50 dark:bg-blue-900/20';
      case 'status':
        return 'border-green-500 bg-green-50 dark:bg-green-900/20';
      case 'task':
        return 'border-purple-500 bg-purple-50 dark:bg-purple-900/20';
      case 'error':
        return 'border-red-500 bg-red-50 dark:bg-red-900/20';
      case 'system':
        return 'border-gray-500 bg-gray-50 dark:bg-gray-700/20';
      default:
        return 'border-gray-300 bg-gray-50 dark:bg-gray-800/50';
    }
  };
  
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div 
          ref={feedRef}
          className="h-[400px] overflow-y-auto pr-2 space-y-2"
        >
          {displayEvents.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              No activity to display
            </div>
          ) : (
            displayEvents.map((event) => (
              <div 
                key={event.id}
                className={`p-2 border-l-4 rounded ${getEventColorClass(event.type)}`}
              >
                <div className="flex items-start">
                  <span className="mr-2">{getEventIcon(event.type)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start">
                      <div className="font-medium truncate">
                        {event.source}
                        {event.target && (
                          <span className="text-muted-foreground"> → {event.target}</span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground ml-2 whitespace-nowrap">
                        {formatTime(event.timestamp)}
                      </div>
                    </div>
                    <p className="text-sm mt-1 break-words">{event.content}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ActivityFeed;
