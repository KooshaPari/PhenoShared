"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Smile, Paperclip, AtSign, Send, File, Bot, Command } from "lucide-react";
import { CommandMenu } from "./CommandMenu";
import { EmojiPicker } from "./EmojiPicker";
import { Annotation } from "../hooks/useWebSocketMessages";

export interface MessageInputProps {
  onSendMessage: (content: string, annotations?: Annotation[]) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function MessageInput({ 
  onSendMessage, 
  disabled = false, 
  placeholder = "Type a message..."
}: MessageInputProps) {
  const [inputValue, setInputValue] = useState("");
  const [isCommandMenuOpen, setIsCommandMenuOpen] = useState(false);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [emojiPickerPosition, setEmojiPickerPosition] = useState({ x: 0, y: 0 });
  const [commandPrefix, setCommandPrefix] = useState("");
  const [currentAnnotations, setCurrentAnnotations] = useState<Annotation[]>([]);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    
    // Check for slash command
    if (value.startsWith("/") && !value.includes(" ")) {
      setCommandPrefix(value.substring(1));
      setIsCommandMenuOpen(true);
    } else if (isCommandMenuOpen) {
      setIsCommandMenuOpen(false);
    }
  };

  // Handle command selection
  const handleCommandSelect = (command: string) => {
    // Different behavior based on command
    switch (command) {
      case "tools":
        // Add a tools annotation
        setCurrentAnnotations([
          ...currentAnnotations,
          {
            type: "task",
            id: "tool-list",
            name: "MCP Tools",
            status: "active",
          }
        ]);
        setInputValue(`/tools`);
        break;
      case "linear":
        // Add a Linear annotation when creating a Linear issue
        setCurrentAnnotations([
          ...currentAnnotations,
          {
            type: "task",
            id: "linear-create",
            name: "Linear Issue",
            status: "in_progress",
          }
        ]);
        setInputValue(`/linear create issue`);
        break;
      case "task":
        setCurrentAnnotations([
          ...currentAnnotations,
          {
            type: "task",
            id: `task-${Date.now()}`,
            name: "New Task",
            status: "in_progress",
          }
        ]);
        setInputValue(`/task create`);
        break;
      case "workflow":
        setCurrentAnnotations([
          ...currentAnnotations,
          {
            type: "workflow",
            id: `workflow-${Date.now()}`,
            name: "New Workflow",
            status: "active",
          }
        ]);
        setInputValue(`/workflow create`);
        break;
      case "agent":
        setCurrentAnnotations([
          ...currentAnnotations,
          {
            type: "agent",
            id: `agent-${Date.now()}`,
            name: "Agent Invoke",
            status: undefined,
          }
        ]);
        setInputValue(`/agent invoke`);
        break;
      default:
        setInputValue(`/${command} `);
    }
    
    setIsCommandMenuOpen(false);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Handle emoji selection
  const handleEmojiSelect = (emoji: string) => {
    setInputValue(inputValue + emoji);
    setIsEmojiPickerOpen(false);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Handle emoji button click
  const handleEmojiButtonClick = () => {
    if (emojiButtonRef.current) {
      const rect = emojiButtonRef.current.getBoundingClientRect();
      setEmojiPickerPosition({
        x: rect.left,
        y: rect.top - 220, // Position above the button
      });
    }
    setIsEmojiPickerOpen(!isEmojiPickerOpen);
  };

  // Handle key press
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    } else if (e.key === 'Escape') {
      if (isCommandMenuOpen) {
        setIsCommandMenuOpen(false);
      } else if (isEmojiPickerOpen) {
        setIsEmojiPickerOpen(false);
      }
    }
  };

  // Process message content and send
  const handleSendMessage = () => {
    if (!inputValue.trim()) return;

    // Process special commands if not handled by menu
    if (inputValue.startsWith('/')) {
      const parts = inputValue.split(' ');
      const command = parts[0].substring(1);
      
      // Handle commands
      if (parts.length > 1) {
        switch (command) {
          case 'task':
          case 'workflow':
          case 'agent':
          case 'tools':
          case 'linear':
            // These already have annotations from above
            break;
          default:
            // For unhandled commands, add a general command annotation
            setCurrentAnnotations([
              ...currentAnnotations,
              {
                type: "task",
                id: `command-${Date.now()}`,
                name: `/${command}`,
                status: "active",
              }
            ]);
        }
      }
    }

    onSendMessage(inputValue, currentAnnotations.length > 0 ? currentAnnotations : undefined);
    setInputValue("");
    setCurrentAnnotations([]);
  };

  return (
    <div className="relative">
      {isCommandMenuOpen && (
        <CommandMenu
          searchText={commandPrefix}
          onSelectCommand={handleCommandSelect}
          onClose={() => setIsCommandMenuOpen(false)}
        />
      )}
      
      {isEmojiPickerOpen && (
        <EmojiPicker
          onSelect={handleEmojiSelect}
          onClose={() => setIsEmojiPickerOpen(false)}
          position={emojiPickerPosition}
        />
      )}
      
      {currentAnnotations.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {currentAnnotations.map((annotation, index) => (
            <div 
              key={index}
              className="px-2 py-1 rounded-full text-xs bg-[#7ebab5]/10 text-[#7ebab5] border border-[#7ebab5]/30 flex items-center"
            >
              {annotation.type === 'task' && <Command className="h-3 w-3 mr-1" />}
              {annotation.type === 'workflow' && <File className="h-3 w-3 mr-1" />}
              {annotation.type === 'agent' && <Bot className="h-3 w-3 mr-1" />}
              {annotation.name}
              <Button
                variant="ghost"
                size="sm"
                className="h-4 w-4 ml-1 p-0 hover:bg-transparent text-[#f6f5f5]/50 hover:text-[#f6f5f5]/80"
                onClick={() => {
                  setCurrentAnnotations(
                    currentAnnotations.filter((_, i) => i !== index)
                  );
                }}
              >
                ×
              </Button>
            </div>
          ))}
        </div>
      )}
      
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10"
          title="Attach file"
        >
          <Paperclip size={16} />
        </Button>
        
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10"
          title="Mention someone"
        >
          <AtSign size={16} />
        </Button>
        
        <Input
          ref={inputRef}
          placeholder={placeholder}
          className="flex-1 bg-[#1f2022]/50 border-[#7ebab5]/20 text-[#f6f5f5]"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyPress}
          disabled={disabled}
        />
        
        <Button
          ref={emojiButtonRef}
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10"
          onClick={handleEmojiButtonClick}
          title="Add emoji"
        >
          <Smile size={16} />
        </Button>
        
        <Button
          className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]"
          onClick={handleSendMessage}
          disabled={disabled || !inputValue.trim()}
        >
          <Send size={16} className="mr-1" />
          Send
        </Button>
      </div>
    </div>
  );
}
