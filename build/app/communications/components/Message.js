"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage, } from "../../../components/ui/avatar.js";
import { Button } from "../../../components/ui/button.js";
import { MoreHorizontal, Reply, ThumbsUp, Smile, Link as LinkIcon, Copy, } from "lucide-react";
import { MessageAnnotation } from "./MessageAnnotation.js";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, } from "../../../components/ui/dropdown-menu.js";
export function Message({ id, content, sender_id, sender_name, timestamp, annotations = [], isCurrentUser = false, onReply, onReaction, }) {
    const [showActions, setShowActions] = useState(false);
    // Format timestamp
    const formatTimestamp = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.round(diffMs / 60000);
        const diffHours = Math.round(diffMs / 3600000);
        const diffDays = Math.round(diffMs / 86400000);
        if (diffMins < 1)
            return "Just now";
        if (diffMins < 60)
            return `${diffMins}m ago`;
        if (diffHours < 24)
            return `${diffHours}h ago`;
        if (diffDays < 7)
            return `${diffDays}d ago`;
        return date.toLocaleDateString();
    };
    // Process message content to detect URLs and make them clickable
    const processContent = (content) => {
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
                result.push(_jsx("span", { children: parts[i] }, `text-${i}`));
            }
            if (urls[i]) {
                result.push(_jsx("a", { href: urls[i], target: '_blank', rel: 'noopener noreferrer', className: 'text-[#7ebab5] hover:underline', children: urls[i] }, `url-${i}`));
            }
        }
        return result;
    };
    // Handle annotation click
    const handleAnnotationClick = (annotation) => {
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
    return (_jsxs("div", { className: 'flex gap-3 py-4 group', onMouseEnter: () => setShowActions(true), onMouseLeave: () => setShowActions(false), role: 'article', "aria-labelledby": `message-${id}-sender`, children: [_jsxs(Avatar, { className: 'h-8 w-8 mt-1', children: [_jsx(AvatarImage, { src: `/avatars/${sender_id}.png`, alt: sender_name }), _jsx(AvatarFallback, { children: sender_name ? sender_name.charAt(0) : "?" })] }), _jsxs("div", { className: 'flex-1', children: [_jsxs("div", { className: 'flex items-center gap-2', children: [_jsx("span", { id: `message-${id}-sender`, className: `font-semibold ${isCurrentUser ? "text-[#7ebab5]" : "text-[#f6f5f5]"}`, children: sender_name || "Unknown User" }), _jsx("span", { className: 'text-xs text-[#f6f5f5]/50', children: formatTimestamp(timestamp) }), showActions && (_jsxs("div", { className: 'flex items-center gap-1 ml-auto', children: [_jsx(Button, { variant: 'ghost', size: 'icon', className: 'h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10', onClick: () => onReaction && onReaction(id, "👍"), "aria-label": 'Like message', children: _jsx(ThumbsUp, { className: 'h-4 w-4' }) }), _jsx(Button, { variant: 'ghost', size: 'icon', className: 'h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10', onClick: () => onReply && onReply(id), "aria-label": 'Reply to message', children: _jsx(Reply, { className: 'h-4 w-4' }) }), _jsx(Button, { variant: 'ghost', size: 'icon', className: 'h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10', onClick: () => onReaction && onReaction(id, ""), "aria-label": 'Add reaction', children: _jsx(Smile, { className: 'h-4 w-4' }) }), _jsxs(DropdownMenu, { children: [_jsx(DropdownMenuTrigger, { asChild: true, children: _jsx(Button, { variant: 'ghost', size: 'icon', className: 'h-7 w-7 text-[#f6f5f5]/50 hover:text-[#7ebab5] hover:bg-[#7ebab5]/10', "aria-label": 'More options', children: _jsx(MoreHorizontal, { className: 'h-4 w-4' }) }) }), _jsxs(DropdownMenuContent, { align: 'end', className: 'bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]', children: [_jsxs(DropdownMenuItem, { onClick: handleCopyMessage, className: 'cursor-pointer', children: [_jsx(Copy, { className: 'h-4 w-4 mr-2' }), "Copy message"] }), _jsxs(DropdownMenuItem, { onClick: handleCopyLink, className: 'cursor-pointer', children: [_jsx(LinkIcon, { className: 'h-4 w-4 mr-2' }), "Copy link to message"] }), _jsx(DropdownMenuSeparator, { className: 'bg-[#7ebab5]/10' }), _jsx(DropdownMenuItem, { className: 'text-red-500 cursor-pointer', children: "Delete message" })] })] })] }))] }), _jsx("div", { className: 'mt-1 text-[#f6f5f5]/90 whitespace-pre-wrap', children: processContent(content) }), annotations && annotations.length > 0 && (_jsx("div", { className: 'mt-2 flex flex-wrap gap-2', children: annotations.map((annotation, index) => (_jsx(MessageAnnotation, { ...annotation, onClick: () => handleAnnotationClick(annotation) }, `annotation-${annotation.id || index}`))) }))] })] }));
}
