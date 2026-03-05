'use client';

import {
    CheckSquare,
    Code,
    Hash,
    Image,
    Minus,
    Plus,
    Quote,
    Table,
    Type,
    FileText,
    ExternalLink
} from 'lucide-react';
import React, { useState } from 'react';

import { BlockType } from '@/components/custom/BlockCanvas/types';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { Json } from '@/types/base/database.types';

interface BlockPaletteProps {
    onAddBlock: (type: BlockType, content: Json) => void;
    canAddBlock: boolean;
}

interface BlockOption {
    type: BlockType;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    description: string;
    category: 'basic' | 'content' | 'media' | 'advanced';
    defaultContent: Json;
}

const BLOCK_OPTIONS: BlockOption[] = [
    // Basic blocks
    {
        type: BlockType.text,
        icon: Type,
        label: 'Text',
        description: 'Rich text with formatting',
        category: 'basic',
        defaultContent: { format: 'markdown', text: '' },
    },
    {
        type: BlockType.heading,
        icon: Hash,
        label: 'Heading',
        description: 'Section heading (H1-H6)',
        category: 'basic',
        defaultContent: { heading: { level: 1, text: '' } },
    },
    {
        type: BlockType.quote,
        icon: Quote,
        label: 'Quote',
        description: 'Highlighted quote or callout',
        category: 'basic',
        defaultContent: { quote: { text: '', author: '' } },
    },
    {
        type: BlockType.divider,
        icon: Minus,
        label: 'Divider',
        description: 'Visual separator line',
        category: 'basic',
        defaultContent: { divider: true },
    },

    // Content blocks
    {
        type: BlockType.checklist,
        icon: CheckSquare,
        label: 'Checklist',
        description: 'Interactive task list',
        category: 'content',
        defaultContent: { checklist: { items: [] } },
    },
    {
        type: BlockType.table,
        icon: Table,
        label: 'Table',
        description: 'Requirements table',
        category: 'content',
        defaultContent: { requirements: [] },
    },
    {
        type: BlockType.code,
        icon: Code,
        label: 'Code',
        description: 'Code snippet with syntax highlighting',
        category: 'content',
        defaultContent: { code: { language: 'javascript', code: '' } },
    },

    // Media blocks
    {
        type: BlockType.image,
        icon: Image,
        label: 'Image',
        description: 'Upload or embed images',
        category: 'media',
        defaultContent: { image: { url: '', alt: '', caption: '' } },
    },
    {
        type: BlockType.embed,
        icon: ExternalLink,
        label: 'Embed',
        description: 'Embed external content',
        category: 'media',
        defaultContent: { embed: { url: '', type: 'generic', title: '' } },
    },

    // Advanced blocks
    {
        type: BlockType.template,
        icon: FileText,
        label: 'Template',
        description: 'Reusable content template',
        category: 'advanced',
        defaultContent: { template: { templateId: '', variables: {} } },
    },
];

const CATEGORY_LABELS = {
    basic: 'Basic',
    content: 'Content',
    media: 'Media',
    advanced: 'Advanced',
};

export const EnhancedBlockPalette: React.FC<BlockPaletteProps> = ({
    onAddBlock,
    canAddBlock,
}) => {
    const [isOpen, setIsOpen] = useState(false);

    const handleAddBlock = (option: BlockOption) => {
        onAddBlock(option.type, option.defaultContent);
        setIsOpen(false);
    };

    const groupedOptions = BLOCK_OPTIONS.reduce((acc, option) => {
        if (!acc[option.category]) {
            acc[option.category] = [];
        }
        acc[option.category].push(option);
        return acc;
    }, {} as Record<string, BlockOption[]>);

    if (!canAddBlock) {
        return null;
    }

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2"
                >
                    <Plus className="h-4 w-4" />
                    Add Block
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="start">
                <div className="p-3">
                    <h3 className="font-medium text-sm mb-3">Add a block</h3>
                    
                    <div className="space-y-4">
                        {Object.entries(groupedOptions).map(([category, options]) => (
                            <div key={category}>
                                <h4 className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                                    {CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS]}
                                </h4>
                                <div className="grid grid-cols-2 gap-1">
                                    {options.map((option) => (
                                        <Button
                                            key={option.type}
                                            variant="ghost"
                                            className={cn(
                                                'h-auto p-3 flex flex-col items-start gap-1',
                                                'hover:bg-muted/50 transition-colors',
                                            )}
                                            onClick={() => handleAddBlock(option)}
                                        >
                                            <div className="flex items-center gap-2 w-full">
                                                <option.icon className="h-4 w-4 text-muted-foreground" />
                                                <span className="text-sm font-medium">
                                                    {option.label}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground text-left">
                                                {option.description}
                                            </p>
                                        </Button>
                                    ))}
                                </div>
                                {category !== 'advanced' && <Separator className="mt-3" />}
                            </div>
                        ))}
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
};
