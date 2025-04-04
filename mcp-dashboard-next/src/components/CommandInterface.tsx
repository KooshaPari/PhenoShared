"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from './ui/card';

interface CommandInterfaceProps {
  onCommand: (command: string) => void;
  isProcessing?: boolean;
  lastResponse?: string;
}

const CommandInterface: React.FC<CommandInterfaceProps> = ({
  onCommand,
  isProcessing = false,
  lastResponse = ''
}) => {
  const [command, setCommand] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [responseHistory, setResponseHistory] = useState<string[]>([]);
  const terminalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Add new response to history
  useEffect(() => {
    if (lastResponse && !responseHistory.includes(lastResponse)) {
      setResponseHistory(prev => [...prev, lastResponse]);
      
      // Scroll to bottom of terminal
      if (terminalRef.current) {
        terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
      }
    }
  }, [lastResponse, responseHistory]);

  // Handle command submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!command.trim() || isProcessing) return;
    
    // Add command to history
    setCommandHistory(prev => [...prev, command]);
    
    // Reset history index
    setHistoryIndex(-1);
    
    // Execute command
    onCommand(command);
    
    // Clear input
    setCommand('');
  };

  // Handle keyboard navigation through command history
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      
      if (commandHistory.length > 0) {
        const newIndex = historyIndex < commandHistory.length - 1 ? historyIndex + 1 : historyIndex;
        setHistoryIndex(newIndex);
        setCommand(commandHistory[commandHistory.length - 1 - newIndex] || '');
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setCommand(commandHistory[commandHistory.length - 1 - newIndex] || '');
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setCommand('');
      }
    }
  };

  // Focus input when component mounts
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  return (
    <Card className="bg-[#1f2022] border-[#7ebab5] border-2">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-[#7ebab5] font-bold">JARVIS Command Interface</h3>
          <div className="flex items-center">
            <div className={`w-3 h-3 rounded-full mr-2 ${isProcessing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`}></div>
            <span className="text-[#f6f5f5] text-xs">{isProcessing ? 'Processing...' : 'Ready'}</span>
          </div>
        </div>
        
        <div 
          ref={terminalRef}
          className="bg-[#1f2022] text-[#f6f5f5] font-mono text-sm p-3 h-64 overflow-y-auto mb-2 rounded border border-[#7ebab5]/30"
        >
          {/* Welcome message */}
          <div className="mb-2">
            <span className="text-[#7ebab5]">JARVIS&gt;</span> Welcome to the MCP Agent Network.
            <br />
            <span className="text-[#7ebab5]">JARVIS&gt;</span> Type <span className="text-yellow-400">help</span> for available commands.
          </div>
          
          {/* Command and response history */}
          {commandHistory.map((cmd, index) => (
            <div key={`cmd-${index}`} className="mb-2">
              <div>
                <span className="text-[#7ebab5]">USER&gt;</span> <span className="text-[#f6f5f5]">{cmd}</span>
              </div>
              {responseHistory[index] && (
                <div>
                  <span className="text-[#7ebab5]">JARVIS&gt;</span> <span className="text-[#f6f5f5]">{responseHistory[index]}</span>
                </div>
              )}
            </div>
          ))}
          
          {/* Processing indicator */}
          {isProcessing && (
            <div>
              <span className="text-[#7ebab5]">JARVIS&gt;</span> <span className="text-yellow-400 animate-pulse">Processing request...</span>
            </div>
          )}
        </div>
        
        <form onSubmit={handleSubmit} className="flex items-center">
          <span className="text-[#7ebab5] mr-2">USER&gt;</span>
          <input
            ref={inputRef}
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isProcessing}
            className="flex-1 bg-[#2d3748] text-[#f6f5f5] border border-[#7ebab5]/30 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#7ebab5]"
            placeholder="Enter command..."
          />
          <button
            type="submit"
            disabled={isProcessing}
            className="ml-2 bg-[#7ebab5] text-[#1f2022] px-4 py-2 rounded font-medium hover:bg-[#7ebab5]/80 focus:outline-none focus:ring-2 focus:ring-[#7ebab5] disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </CardContent>
    </Card>
  );
};

export default CommandInterface;
