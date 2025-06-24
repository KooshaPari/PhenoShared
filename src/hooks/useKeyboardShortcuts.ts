'use client';

import { useEffect, useCallback } from 'react';

interface KeyboardShortcut {
    key: string;
    ctrlKey?: boolean;
    altKey?: boolean;
    shiftKey?: boolean;
    metaKey?: boolean;
    action: () => void;
    description: string;
}

interface UseKeyboardShortcutsProps {
    shortcuts: KeyboardShortcut[];
    enabled?: boolean;
}

export function useKeyboardShortcuts({ shortcuts, enabled = true }: UseKeyboardShortcutsProps) {
    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        if (!enabled) return;

        // Don't trigger shortcuts when user is typing in input fields
        const target = event.target as HTMLElement;
        if (
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.contentEditable === 'true'
        ) {
            return;
        }

        const matchingShortcut = shortcuts.find(shortcut => {
            const keyMatches = shortcut.key.toLowerCase() === event.key.toLowerCase();
            const ctrlMatches = !!shortcut.ctrlKey === event.ctrlKey;
            const altMatches = !!shortcut.altKey === event.altKey;
            const shiftMatches = !!shortcut.shiftKey === event.shiftKey;
            const metaMatches = !!shortcut.metaKey === event.metaKey;

            return keyMatches && ctrlMatches && altMatches && shiftMatches && metaMatches;
        });

        if (matchingShortcut) {
            event.preventDefault();
            event.stopPropagation();
            matchingShortcut.action();
        }
    }, [shortcuts, enabled]);

    useEffect(() => {
        if (!enabled) return;

        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [handleKeyDown, enabled]);

    return {
        shortcuts: shortcuts.map(shortcut => ({
            ...shortcut,
            displayKey: formatShortcutDisplay(shortcut)
        }))
    };
}

function formatShortcutDisplay(shortcut: KeyboardShortcut): string {
    const parts: string[] = [];
    
    if (shortcut.ctrlKey) parts.push('Ctrl');
    if (shortcut.altKey) parts.push('Alt');
    if (shortcut.shiftKey) parts.push('Shift');
    if (shortcut.metaKey) parts.push('Cmd');
    
    parts.push(shortcut.key.toUpperCase());
    
    return parts.join('+');
}
