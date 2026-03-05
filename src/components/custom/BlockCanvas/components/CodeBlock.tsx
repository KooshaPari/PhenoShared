'use client';

import { Code, Copy, GripVertical, Trash2 } from 'lucide-react';
import React, { useState, useCallback } from 'react';

import { BlockProps } from '@/components/custom/BlockCanvas/types';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Json } from '@/types/base/database.types';

const PROGRAMMING_LANGUAGES = [
    { value: 'javascript', label: 'JavaScript' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'python', label: 'Python' },
    { value: 'java', label: 'Java' },
    { value: 'cpp', label: 'C++' },
    { value: 'csharp', label: 'C#' },
    { value: 'php', label: 'PHP' },
    { value: 'ruby', label: 'Ruby' },
    { value: 'go', label: 'Go' },
    { value: 'rust', label: 'Rust' },
    { value: 'sql', label: 'SQL' },
    { value: 'html', label: 'HTML' },
    { value: 'css', label: 'CSS' },
    { value: 'json', label: 'JSON' },
    { value: 'yaml', label: 'YAML' },
    { value: 'markdown', label: 'Markdown' },
    { value: 'bash', label: 'Bash' },
    { value: 'plaintext', label: 'Plain Text' },
];

export const CodeBlock: React.FC<BlockProps> = ({
    block,
    onUpdate,
    _isSelected,
    onSelect,
    onDelete,
    dragActivators,
}) => {
    const content = block.content as { code?: { language: string; code: string } };
    const [isEditMode, setIsEditMode] = useState(false);
    const [localCode, setLocalCode] = useState(content?.code?.code || '');
    const [localLanguage, setLocalLanguage] = useState(content?.code?.language || 'javascript');

    const handleSave = useCallback(() => {
        onUpdate({
            content: {
                code: {
                    language: localLanguage,
                    code: localCode,
                },
            } as Json,
            updated_at: new Date().toISOString(),
        });
        setIsEditMode(false);
    }, [localCode, localLanguage, onUpdate]);

    const handleCancel = useCallback(() => {
        setLocalCode(content?.code?.code || '');
        setLocalLanguage(content?.code?.language || 'javascript');
        setIsEditMode(false);
    }, [content]);

    const handleCopy = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(localCode);
            // You could add a toast notification here
        } catch (err) {
            console.error('Failed to copy code:', err);
        }
    }, [localCode]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            handleCancel();
        }
        // Allow Tab key in textarea
        if (e.key === 'Tab') {
            e.preventDefault();
            const textarea = e.target as HTMLTextAreaElement;
            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            const newValue = localCode.substring(0, start) + '  ' + localCode.substring(end);
            setLocalCode(newValue);
            // Set cursor position after the inserted spaces
            setTimeout(() => {
                textarea.selectionStart = textarea.selectionEnd = start + 2;
            }, 0);
        }
    }, [localCode, handleCancel]);

    return (
        <div
            className={cn(
                'group relative rounded-lg border border-transparent',
                'hover:border-border/50 transition-all duration-200',
                _isSelected && 'border-primary/50 bg-primary/5',
            )}
            onClick={() => onSelect?.(block.id)}
        >
            {/* Drag Handle */}
            <div
                {...dragActivators}
                className="absolute left-0 top-4 -translate-x-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing z-10"
            >
                <GripVertical className="h-4 w-4 text-muted-foreground" />
            </div>

            {/* Delete Button */}
            {onDelete && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 z-10"
                    onClick={(e) => {
                        e.stopPropagation();
                        onDelete();
                    }}
                >
                    <Trash2 className="h-3 w-3" />
                </Button>
            )}

            <div className="bg-muted/30 rounded-lg overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-2 bg-muted/50 border-b border-border/50">
                    <div className="flex items-center gap-2">
                        <Code className="h-4 w-4 text-muted-foreground" />
                        {isEditMode ? (
                            <Select
                                value={localLanguage}
                                onValueChange={setLocalLanguage}
                            >
                                <SelectTrigger className="w-32 h-7">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {PROGRAMMING_LANGUAGES.map((lang) => (
                                        <SelectItem key={lang.value} value={lang.value}>
                                            {lang.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        ) : (
                            <span className="text-sm text-muted-foreground">
                                {PROGRAMMING_LANGUAGES.find(l => l.value === localLanguage)?.label || localLanguage}
                            </span>
                        )}
                    </div>
                    {!isEditMode && localCode && (
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleCopy();
                            }}
                        >
                            <Copy className="h-3 w-3" />
                        </Button>
                    )}
                </div>

                {/* Content */}
                {isEditMode ? (
                    <div className="p-4 space-y-2">
                        <Textarea
                            value={localCode}
                            onChange={(e) => setLocalCode(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Enter your code here..."
                            className="min-h-[200px] font-mono text-sm resize-none"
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
                    <pre
                        className={cn(
                            'p-4 text-sm font-mono overflow-x-auto cursor-pointer hover:bg-muted/20 transition-colors',
                            !localCode && 'text-muted-foreground italic',
                        )}
                        onClick={() => setIsEditMode(true)}
                    >
                        <code>
                            {localCode || 'Click to add code...'}
                        </code>
                    </pre>
                )}
            </div>
        </div>
    );
};
