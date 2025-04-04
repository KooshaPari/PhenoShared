"use client";

import React, { useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";

// Common emoji sets for reactions
const commonEmojis = [
  "👍", "👎", "👏", "🎉", "🚀", "❤️", "😊", "🔥", "✅", "❌", 
  "⭐", "🙌", "💯", "🤔", "😂", "😍", "🙏", "👀", "💪", "🙂"
];

// Task/workflow related emojis
const workEmojis = [
  "📝", "✏️", "📊", "📈", "📉", "📌", "🔍", "⚠️", "🚧", "⏱️",
  "🔄", "📤", "📥", "📎", "🔗", "💡", "🔒", "🔑", "🛠️", "🧪"
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  position: {
    x: number;
    y: number;
  };
}

export function EmojiPicker({ onSelect, onClose, position }: EmojiPickerProps) {
  const pickerRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]);

  // Adjust position to ensure it doesn't go off-screen
  const adjustedPosition = {
    x: Math.min(position.x, window.innerWidth - 320),
    y: Math.min(position.y, window.innerHeight - 200),
  };

  return (
    <div
      ref={pickerRef}
      className="absolute z-50 p-2 bg-[#2d3748] border border-[#7ebab5]/20 rounded-md shadow-lg"
      style={{
        left: `${adjustedPosition.x}px`,
        top: `${adjustedPosition.y}px`,
        width: "300px",
      }}
    >
      <div className="mb-2 pb-2 border-b border-[#7ebab5]/20">
        <h3 className="text-sm font-medium text-[#f6f5f5]">Common</h3>
        <div className="grid grid-cols-10 gap-1 mt-1">
          {commonEmojis.map((emoji, index) => (
            <Button
              key={index}
              variant="ghost"
              className="h-8 w-8 p-0 hover:bg-[#7ebab5]/20"
              onClick={() => onSelect(emoji)}
            >
              {emoji}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-sm font-medium text-[#f6f5f5]">Work</h3>
        <div className="grid grid-cols-10 gap-1 mt-1">
          {workEmojis.map((emoji, index) => (
            <Button
              key={index}
              variant="ghost"
              className="h-8 w-8 p-0 hover:bg-[#7ebab5]/20"
              onClick={() => onSelect(emoji)}
            >
              {emoji}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
