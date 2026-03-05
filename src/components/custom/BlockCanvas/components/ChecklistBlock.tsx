'use client';

import { CheckSquare, GripVertical, Plus, Trash2, X } from 'lucide-react';
import React, { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';

import { BlockProps } from '@/components/custom/BlockCanvas/types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Json } from '@/types/base/database.types';

interface ChecklistItem {
    id: string;
    text: string;
    checked: boolean;
}

export const ChecklistBlock: React.FC<BlockProps> = ({
    block,
    onUpdate,
    _isSelected,
    onSelect,
    onDelete,
    dragActivators,
}) => {
    const content = block.content as { checklist?: { items: ChecklistItem[] } };
    const [items, setItems] = useState<ChecklistItem[]>(content?.checklist?.items || []);
    const [isEditMode, setIsEditMode] = useState(false);

    const handleSave = useCallback(() => {
        onUpdate({
            content: {
                checklist: {
                    items: items.filter(item => item.text.trim() !== ''),
                },
            } as Json,
            updated_at: new Date().toISOString(),
        });
        setIsEditMode(false);
    }, [items, onUpdate]);

    const handleCancel = useCallback(() => {
        setItems(content?.checklist?.items || []);
        setIsEditMode(false);
    }, [content]);

    const addItem = useCallback(() => {
        const newItem: ChecklistItem = {
            id: uuidv4(),
            text: '',
            checked: false,
        };
        setItems(prev => [...prev, newItem]);
    }, []);

    const updateItem = useCallback((id: string, updates: Partial<ChecklistItem>) => {
        setItems(prev => prev.map(item => 
            item.id === id ? { ...item, ...updates } : item
        ));
    }, []);

    const removeItem = useCallback((id: string) => {
        setItems(prev => prev.filter(item => item.id !== id));
    }, []);

    const toggleItem = useCallback((id: string) => {
        const newItems = items.map(item => 
            item.id === id ? { ...item, checked: !item.checked } : item
        );
        setItems(newItems);
        
        // Auto-save when toggling items
        onUpdate({
            content: {
                checklist: {
                    items: newItems,
                },
            } as Json,
            updated_at: new Date().toISOString(),
        });
    }, [items, onUpdate]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent, itemId: string) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addItem();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            handleCancel();
        }
    }, [addItem, handleCancel]);

    const completedCount = items.filter(item => item.checked).length;
    const totalCount = items.length;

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

            {/* Header */}
            <div className="flex items-center gap-2 mb-3">
                <CheckSquare className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Checklist</span>
                {totalCount > 0 && (
                    <span className="text-xs text-muted-foreground">
                        {completedCount}/{totalCount} completed
                    </span>
                )}
            </div>

            {/* Content */}
            {isEditMode ? (
                <div className="space-y-2">
                    {items.map((item, index) => (
                        <div key={item.id} className="flex items-center gap-2">
                            <Checkbox
                                checked={item.checked}
                                onCheckedChange={() => updateItem(item.id, { checked: !item.checked })}
                            />
                            <Input
                                value={item.text}
                                onChange={(e) => updateItem(item.id, { text: e.target.value })}
                                onKeyDown={(e) => handleKeyDown(e, item.id)}
                                placeholder="Enter item text..."
                                className="flex-1"
                                autoFocus={index === items.length - 1}
                            />
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => removeItem(item.id)}
                            >
                                <X className="h-3 w-3" />
                            </Button>
                        </div>
                    ))}
                    
                    <div className="flex gap-2 mt-3">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={addItem}
                            className="flex items-center gap-1"
                        >
                            <Plus className="h-3 w-3" />
                            Add Item
                        </Button>
                    </div>

                    <div className="flex gap-2 mt-4">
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
                    {items.length === 0 ? (
                        <p className="text-muted-foreground italic">Click to add checklist items...</p>
                    ) : (
                        <div className="space-y-2">
                            {items.map((item) => (
                                <div key={item.id} className="flex items-center gap-2">
                                    <Checkbox
                                        checked={item.checked}
                                        onCheckedChange={() => toggleItem(item.id)}
                                        onClick={(e) => e.stopPropagation()}
                                    />
                                    <span className={cn(
                                        'flex-1',
                                        item.checked && 'line-through text-muted-foreground'
                                    )}>
                                        {item.text}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
