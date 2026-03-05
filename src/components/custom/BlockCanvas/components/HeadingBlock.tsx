'use client';

import { GripVertical, Hash, Trash2 } from 'lucide-react';
import React, { useState, useCallback } from 'react';

import { BlockProps } from '@/components/custom/BlockCanvas/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Json } from '@/types/base/database.types';

export const HeadingBlock: React.FC<BlockProps> = ({
    block,
    onUpdate,
    _isSelected,
    onSelect,
    onDelete,
    dragActivators,
}) => {
    const content = block.content as { heading?: { level: number; text: string } };
    const [isEditMode, setIsEditMode] = useState(false);
    const [localText, setLocalText] = useState(content?.heading?.text || '');
    const [localLevel, setLocalLevel] = useState(content?.heading?.level || 1);

    const handleSave = useCallback(() => {
        onUpdate({
            content: {
                heading: {
                    level: localLevel as 1 | 2 | 3 | 4 | 5 | 6,
                    text: localText,
                },
            } as Json,
            updated_at: new Date().toISOString(),
        });
        setIsEditMode(false);
    }, [localText, localLevel, onUpdate]);

    const handleCancel = useCallback(() => {
        setLocalText(content?.heading?.text || '');
        setLocalLevel(content?.heading?.level || 1);
        setIsEditMode(false);
    }, [content]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSave();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            handleCancel();
        }
    }, [handleSave, handleCancel]);

    const HeadingComponent = `h${localLevel}` as keyof JSX.IntrinsicElements;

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
            <div className="flex items-center gap-2 mb-2">
                <Hash className="h-4 w-4 text-muted-foreground" />
                {isEditMode && (
                    <Select
                        value={localLevel.toString()}
                        onValueChange={(value) => setLocalLevel(parseInt(value))}
                    >
                        <SelectTrigger className="w-20 h-8">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="1">H1</SelectItem>
                            <SelectItem value="2">H2</SelectItem>
                            <SelectItem value="3">H3</SelectItem>
                            <SelectItem value="4">H4</SelectItem>
                            <SelectItem value="5">H5</SelectItem>
                            <SelectItem value="6">H6</SelectItem>
                        </SelectContent>
                    </Select>
                )}
            </div>

            {isEditMode ? (
                <div className="space-y-2">
                    <Input
                        value={localText}
                        onChange={(e) => setLocalText(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Enter heading text..."
                        className="text-lg font-semibold"
                        autoFocus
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
                <HeadingComponent
                    className={cn(
                        'cursor-pointer hover:bg-muted/50 rounded p-2 -m-2 transition-colors',
                        localLevel === 1 && 'text-3xl font-bold',
                        localLevel === 2 && 'text-2xl font-bold',
                        localLevel === 3 && 'text-xl font-semibold',
                        localLevel === 4 && 'text-lg font-semibold',
                        localLevel === 5 && 'text-base font-medium',
                        localLevel === 6 && 'text-sm font-medium',
                        !localText && 'text-muted-foreground italic',
                    )}
                    onClick={() => setIsEditMode(true)}
                >
                    {localText || 'Click to add heading...'}
                </HeadingComponent>
            )}
        </div>
    );
};
