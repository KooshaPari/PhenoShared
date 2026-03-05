'use client';

import { Clock, RotateCcw, User } from 'lucide-react';
import React, { useState } from 'react';

import { BlockVersion, VersionHistory as VersionHistoryType } from '@/components/custom/BlockCanvas/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface VersionHistoryProps {
    blockId: string;
    onRevert?: (version: BlockVersion) => void;
    canRevert?: boolean;
}

// Mock version history data
const MOCK_VERSIONS: BlockVersion[] = [
    {
        id: 'v-1',
        blockId: 'block-1',
        version: 3,
        content: { text: 'Latest version of the text content with recent updates.' },
        createdAt: new Date(),
        createdBy: 'user-1',
        createdByName: 'Alice Johnson',
        changeDescription: 'Updated content with latest requirements',
    },
    {
        id: 'v-2',
        blockId: 'block-1',
        version: 2,
        content: { text: 'Previous version of the text content.' },
        createdAt: new Date(Date.now() - 3600000), // 1 hour ago
        createdBy: 'user-2',
        createdByName: 'Bob Smith',
        changeDescription: 'Fixed formatting and added details',
    },
    {
        id: 'v-3',
        blockId: 'block-1',
        version: 1,
        content: { text: 'Initial version of the text content.' },
        createdAt: new Date(Date.now() - 7200000), // 2 hours ago
        createdBy: 'user-1',
        createdByName: 'Alice Johnson',
        changeDescription: 'Initial content creation',
    },
];

export const VersionHistory: React.FC<VersionHistoryProps> = ({
    blockId,
    onRevert,
    canRevert = false,
}) => {
    const [selectedVersion, setSelectedVersion] = useState<BlockVersion | null>(null);
    const [isOpen, setIsOpen] = useState(false);

    const versionHistory: VersionHistoryType = {
        versions: MOCK_VERSIONS,
        currentVersion: 3,
        canRevert,
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map(part => part[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    const formatDate = (date: Date) => {
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffHours / 24);

        if (diffHours < 1) {
            const diffMinutes = Math.floor(diffMs / (1000 * 60));
            return diffMinutes < 1 ? 'Just now' : `${diffMinutes}m ago`;
        } else if (diffHours < 24) {
            return `${diffHours}h ago`;
        } else if (diffDays < 7) {
            return `${diffDays}d ago`;
        } else {
            return date.toLocaleDateString();
        }
    };

    const handleRevert = (version: BlockVersion) => {
        if (onRevert && canRevert) {
            onRevert(version);
            setIsOpen(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    History
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Version History
                    </DialogTitle>
                </DialogHeader>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-[60vh]">
                    {/* Version List */}
                    <div className="space-y-2">
                        <h3 className="text-sm font-medium text-muted-foreground">Versions</h3>
                        <ScrollArea className="h-full">
                            <div className="space-y-2">
                                {versionHistory.versions.map((version, index) => (
                                    <div
                                        key={version.id}
                                        className={cn(
                                            'p-3 rounded-lg border cursor-pointer transition-colors',
                                            selectedVersion?.id === version.id
                                                ? 'border-primary bg-primary/5'
                                                : 'border-border hover:border-border/80 hover:bg-muted/50',
                                            version.version === versionHistory.currentVersion &&
                                                'ring-2 ring-green-500/20 border-green-500/50'
                                        )}
                                        onClick={() => setSelectedVersion(version)}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <Avatar className="h-6 w-6">
                                                    <AvatarFallback className="text-xs">
                                                        {getInitials(version.createdByName)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1">
                                                        <span className="text-sm font-medium">
                                                            v{version.version}
                                                        </span>
                                                        {version.version === versionHistory.currentVersion && (
                                                            <span className="text-xs bg-green-500/20 text-green-700 dark:text-green-300 px-1.5 py-0.5 rounded">
                                                                Current
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground truncate">
                                                        {version.createdByName}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                                                {formatDate(version.createdAt)}
                                            </span>
                                        </div>
                                        {version.changeDescription && (
                                            <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                                                {version.changeDescription}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>

                    {/* Version Preview */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-medium text-muted-foreground">Preview</h3>
                            {selectedVersion && 
                             selectedVersion.version !== versionHistory.currentVersion && 
                             canRevert && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleRevert(selectedVersion)}
                                    className="flex items-center gap-1"
                                >
                                    <RotateCcw className="h-3 w-3" />
                                    Revert
                                </Button>
                            )}
                        </div>
                        
                        {selectedVersion ? (
                            <div className="border rounded-lg p-4 h-full">
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2 text-sm">
                                        <User className="h-3 w-3" />
                                        <span>{selectedVersion.createdByName}</span>
                                        <span className="text-muted-foreground">•</span>
                                        <span className="text-muted-foreground">
                                            {formatDate(selectedVersion.createdAt)}
                                        </span>
                                    </div>
                                    
                                    <Separator />
                                    
                                    <div className="space-y-2">
                                        <h4 className="text-sm font-medium">Content</h4>
                                        <div className="bg-muted/30 rounded p-3 text-sm">
                                            {selectedVersion.content.text && (
                                                <p>{selectedVersion.content.text}</p>
                                            )}
                                            {selectedVersion.content.heading && (
                                                <div>
                                                    <span className="text-muted-foreground">
                                                        H{selectedVersion.content.heading.level}:
                                                    </span>{' '}
                                                    {selectedVersion.content.heading.text}
                                                </div>
                                            )}
                                            {selectedVersion.content.code && (
                                                <div>
                                                    <div className="text-muted-foreground text-xs mb-1">
                                                        {selectedVersion.content.code.language}
                                                    </div>
                                                    <pre className="text-xs">
                                                        {selectedVersion.content.code.code}
                                                    </pre>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    
                                    {selectedVersion.changeDescription && (
                                        <div className="space-y-2">
                                            <h4 className="text-sm font-medium">Changes</h4>
                                            <p className="text-sm text-muted-foreground">
                                                {selectedVersion.changeDescription}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="border rounded-lg p-4 h-full flex items-center justify-center text-muted-foreground">
                                Select a version to preview
                            </div>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};
