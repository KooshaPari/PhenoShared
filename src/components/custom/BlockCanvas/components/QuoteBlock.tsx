'use client';

import { GripVertical, Quote, Trash2 } from 'lucide-react';
import React, { useState, useCallback } from 'react';

import { BlockProps } from '@/components/custom/BlockCanvas/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Json } from '@/types/base/database.types';

export const QuoteBlock: React.FC<BlockProps> = ({
    block,
    onUpdate,
    _isSelected,
    onSelect,
    onDelete,
    dragActivators,
}) => {
    const content = block.content as { quote?: { text: string; author?: string } };
    const [isEditMode, setIsEditMode] = useState(false);
    const [localText, setLocalText] = useState(content?.quote?.text || '');
    const [localAuthor, setLocalAuthor] = useState(content?.quote?.author || '');

    const handleSave = useCallback(() => {
        onUpdate({
            content: {
                quote: {
                    text: localText,
                    author: localAuthor || undefined,
                },
            } as Json,
            updated_at: new Date().toISOString(),
        });
        setIsEditMode(false);
    }, [localText, localAuthor, onUpdate]);

    const handleCancel = useCallback(() => {
        setLocalText(content?.quote?.text || '');
        setLocalAuthor(content?.quote?.author || '');
        setIsEditMode(false);
    }, [content]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            handleCancel();
        }
    }, [handleCancel]);

    return (
        <div
            className={cn(
                'group relative rounded-lg border border-transparent p-4',
                'hover:border-border/50 transition-all duration-200',
                _isSelected && 'border-primary/50 bg-primary/5',
            )}
            onClick={() => onSelect?.(block.id)}
        >
            {/* Drag Handle */}
            <div
                {...dragActivators}
                className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
            >
                <GripVertical className="h-4 w-4 text-muted-foreground" />
            </div>

            {/* Delete Button */}
            {onDelete && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6"
                    onClick={(e) => {
                        e.stopPropagation();
                        onDelete();
                    }}
                >
                    <Trash2 className="h-3 w-3" />
                </Button>
            )}

            {/* Content */}
            <div className="border-l-4 border-primary/30 pl-6 relative">
                <Quote className="absolute -left-2 top-0 h-4 w-4 text-primary/50 bg-background" />
                
                {isEditMode ? (
                    <div className="space-y-3">
                        <Textarea
                            value={localText}
                            onChange={(e) => setLocalText(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Enter quote text..."
                            className="text-lg italic resize-none min-h-[100px]"
                            autoFocus
                        />
                        <Input
                            value={localAuthor}
                            onChange={(e) => setLocalAuthor(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Author (optional)"
                            className="text-sm"
                        />
                        <div className="flex gap-2">
                            <Button size="sm" onClick={handleSave}>
                                Save
                            </Button>
                            <Button size="sm" variant="outline" onClick={handleCancel}>
                                Cancel
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div
                        className="cursor-pointer hover:bg-muted/20 rounded p-2 -m-2 transition-colors"
                        onClick={() => setIsEditMode(true)}
                    >
                        <blockquote className={cn(
                            'text-lg italic leading-relaxed',
                            !localText && 'text-muted-foreground not-italic',
                        )}>
                            {localText || 'Click to add quote...'}
                        </blockquote>
                        {localAuthor && (
                            <cite className="block text-sm text-muted-foreground mt-2 not-italic">
                                — {localAuthor}
                            </cite>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
