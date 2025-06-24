'use client';

import { useCallback, useState } from 'react';

export interface ClipboardData {
    text?: string;
    html?: string;
    json?: any;
    custom?: Record<string, any>;
}

export interface UseClipboardOptions {
    onCopy?: (data: ClipboardData) => void;
    onPaste?: (data: ClipboardData) => void;
    onError?: (error: Error) => void;
    timeout?: number; // Feedback timeout in ms
}

export function useClipboard(options: UseClipboardOptions = {}) {
    const [isCopied, setIsCopied] = useState(false);
    const [isPasted, setIsPasted] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const { onCopy, onPaste, onError, timeout = 2000 } = options;

    const copyToClipboard = useCallback(async (data: ClipboardData) => {
        try {
            setError(null);
            
            if (navigator.clipboard && window.isSecureContext) {
                // Modern clipboard API
                const clipboardItems: Record<string, Blob> = {};
                
                if (data.text) {
                    clipboardItems['text/plain'] = new Blob([data.text], { type: 'text/plain' });
                }
                
                if (data.html) {
                    clipboardItems['text/html'] = new Blob([data.html], { type: 'text/html' });
                }
                
                if (data.json) {
                    clipboardItems['application/json'] = new Blob(
                        [JSON.stringify(data.json)], 
                        { type: 'application/json' }
                    );
                }
                
                if (data.custom) {
                    Object.entries(data.custom).forEach(([mimeType, content]) => {
                        clipboardItems[mimeType] = new Blob(
                            [typeof content === 'string' ? content : JSON.stringify(content)],
                            { type: mimeType }
                        );
                    });
                }
                
                await navigator.clipboard.write([new ClipboardItem(clipboardItems)]);
            } else {
                // Fallback for older browsers
                if (data.text) {
                    const textArea = document.createElement('textarea');
                    textArea.value = data.text;
                    textArea.style.position = 'fixed';
                    textArea.style.left = '-999999px';
                    textArea.style.top = '-999999px';
                    document.body.appendChild(textArea);
                    textArea.focus();
                    textArea.select();
                    document.execCommand('copy');
                    document.body.removeChild(textArea);
                } else {
                    throw new Error('Text content required for fallback copy');
                }
            }
            
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), timeout);
            
            onCopy?.(data);
        } catch (err) {
            const error = err instanceof Error ? err : new Error('Copy failed');
            setError(error.message);
            onError?.(error);
        }
    }, [onCopy, onError, timeout]);

    const pasteFromClipboard = useCallback(async (): Promise<ClipboardData | null> => {
        try {
            setError(null);
            
            if (navigator.clipboard && window.isSecureContext) {
                const clipboardItems = await navigator.clipboard.read();
                const data: ClipboardData = {};
                
                for (const item of clipboardItems) {
                    for (const type of item.types) {
                        const blob = await item.getType(type);
                        const content = await blob.text();
                        
                        switch (type) {
                            case 'text/plain':
                                data.text = content;
                                break;
                            case 'text/html':
                                data.html = content;
                                break;
                            case 'application/json':
                                try {
                                    data.json = JSON.parse(content);
                                } catch {
                                    // Invalid JSON, treat as text
                                    data.text = content;
                                }
                                break;
                            default:
                                if (!data.custom) data.custom = {};
                                data.custom[type] = content;
                        }
                    }
                }
                
                setIsPasted(true);
                setTimeout(() => setIsPasted(false), timeout);
                
                onPaste?.(data);
                return data;
            } else {
                // Fallback - can only get text
                const text = await navigator.clipboard.readText();
                const data: ClipboardData = { text };
                
                setIsPasted(true);
                setTimeout(() => setIsPasted(false), timeout);
                
                onPaste?.(data);
                return data;
            }
        } catch (err) {
            const error = err instanceof Error ? err : new Error('Paste failed');
            setError(error.message);
            onError?.(error);
            return null;
        }
    }, [onPaste, onError, timeout]);

    const copyText = useCallback((text: string) => {
        return copyToClipboard({ text });
    }, [copyToClipboard]);

    const copyHTML = useCallback((html: string, fallbackText?: string) => {
        return copyToClipboard({ html, text: fallbackText || html });
    }, [copyToClipboard]);

    const copyJSON = useCallback((json: any, fallbackText?: string) => {
        return copyToClipboard({ 
            json, 
            text: fallbackText || JSON.stringify(json, null, 2) 
        });
    }, [copyToClipboard]);

    const copyTableData = useCallback((data: any[][], headers?: string[]) => {
        const text = [
            headers ? headers.join('\t') : '',
            ...data.map(row => row.join('\t'))
        ].filter(Boolean).join('\n');
        
        const html = `
            <table>
                ${headers ? `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>` : ''}
                <tbody>
                    ${data.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}
                </tbody>
            </table>
        `;
        
        return copyToClipboard({ text, html, json: { headers, data } });
    }, [copyToClipboard]);

    return {
        copyToClipboard,
        pasteFromClipboard,
        copyText,
        copyHTML,
        copyJSON,
        copyTableData,
        isCopied,
        isPasted,
        error,
        isSupported: !!(navigator.clipboard),
    };
}
