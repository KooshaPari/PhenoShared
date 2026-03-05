import { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities';

import { Block } from '@/types/base/documents.types';
import { Profile } from '@/types/base/profiles.types';
import { Requirement } from '@/types/base/requirements.types';

// Default property keys enum for use in block creation
export enum DefaultPropertyKeys {
    NAME = 'name',
    DESCRIPTION = 'description',
    STATUS = 'status',
    PRIORITY = 'priority',
    ID = 'id',
}

// Property type enum
export enum PropertyType {
    text = 'text',
    number = 'number',
    boolean = 'boolean',
    date = 'date',
    select = 'select',
    multi_select = 'multi_select',
    user = 'user',
    url = 'url',
    email = 'email',
    rich_text = 'rich_text',
}

export interface BlockContent {
    position?: number;
    text?: string;
    format?: string;
    image?: string;
    requirements?: Requirement[];
    // Enhanced content types
    heading?: {
        level: 1 | 2 | 3 | 4 | 5 | 6;
        text: string;
    };
    code?: {
        language: string;
        code: string;
    };
    quote?: {
        text: string;
        author?: string;
    };
    checklist?: {
        items: Array<{
            id: string;
            text: string;
            checked: boolean;
        }>;
    };
    embed?: {
        url: string;
        type: 'youtube' | 'figma' | 'miro' | 'generic';
        title?: string;
    };
    template?: {
        templateId: string;
        variables: Record<string, any>;
    };
}

export interface BlockCanvasProps {
    documentId: string;
    _useTanStackTables?: boolean;
}

export interface BlockWithRequirements extends Block {
    requirements: Requirement[];
    order: number;
    project_id?: string;
    height?: number;
    columns?: Column[];
    name: string;
}

export enum BlockType {
    text = 'text',
    table = 'table',
    heading = 'heading',
    image = 'image',
    code = 'code',
    quote = 'quote',
    divider = 'divider',
    checklist = 'checklist',
    embed = 'embed',
    template = 'template',
}

export interface BlockProps {
    block: BlockWithRequirements;
    _isSelected?: boolean;
    onSelect?: (blockId: string) => void;
    onUpdate: (updates: Partial<BlockWithRequirements>) => void;
    onDelete?: () => void;
    properties?: Property[];
    dragActivators?: SyntheticListenerMap;
}

export interface BlockActionsProps {
    onDelete: () => void;
    isEditMode: boolean;
}

export interface UseBlockActionsProps {
    documentId: string;
    userProfile: Profile | null;
    blocks: BlockWithRequirements[] | undefined;
    setLocalBlocks: (
        updater: React.SetStateAction<BlockWithRequirements[]>,
        trackingBlockId?: string
    ) => void;
    orgId: string;
    projectId: string;
}

// Property interface aligned with CollaborativeTable
export interface Property {
    id: string;
    name: string;
    property_type: PropertyType;
    org_id: string;
    project_id: string | null;
    document_id: string | null;
    is_base: boolean | null;
    options: PropertyOptions | null;
    scope: string;
    created_at: string | null;
    updated_at: string | null;
}

// Property options interface aligned with CollaborativeTable
export interface PropertyOptions {
    values?: string[];
    default?: string | number | boolean | null;
    format?: string;
    required?: boolean;
    min?: number;
    max?: number;
    pattern?: string;
}

// Column interface aligned with CollaborativeTable
export interface Column {
    id: string;
    block_id: string | null;
    property_id: string;
    position: number;
    width: number | null;
    is_hidden: boolean | null;
    is_pinned: boolean | null;
    created_at: string | null;
    updated_at: string | null;
    default_value: string | null;
    property?: Property;
}

// Column creation data interface
export interface ColumnCreateData {
    block_id: string;
    property_id: string;
    position: number;
    width?: number | null;
    is_hidden?: boolean | null;
    is_pinned?: boolean | null;
}

// Real-time collaboration interfaces
export interface UserPresence {
    userId: string;
    userName: string;
    userAvatar?: string;
    blockId?: string;
    cursorPosition?: number;
    lastSeen: Date;
    color: string;
}

export interface CollaborationState {
    activeUsers: UserPresence[];
    currentUser: UserPresence;
    isConnected: boolean;
}

// Version history interfaces
export interface BlockVersion {
    id: string;
    blockId: string;
    version: number;
    content: BlockContent;
    createdAt: Date;
    createdBy: string;
    createdByName: string;
    changeDescription?: string;
}

export interface VersionHistory {
    versions: BlockVersion[];
    currentVersion: number;
    canRevert: boolean;
}

// Template system interfaces
export interface BlockTemplate {
    id: string;
    name: string;
    description: string;
    category: string;
    blocks: Partial<BlockWithRequirements>[];
    variables: TemplateVariable[];
    preview?: string;
}

export interface TemplateVariable {
    key: string;
    label: string;
    type: 'text' | 'number' | 'date' | 'select';
    required: boolean;
    defaultValue?: any;
    options?: string[];
}
