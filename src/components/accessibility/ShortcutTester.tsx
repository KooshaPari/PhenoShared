'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useKeyboardShortcutContext } from '@/components/accessibility/KeyboardShortcutProvider';

export function ShortcutTester() {
    const [lastKeyPressed, setLastKeyPressed] = useState<string>('');
    const [testText, setTestText] = useState('Test copy/paste here');
    const { showHelp } = useKeyboardShortcutContext();

    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const keyInfo = `${e.key} (${e.code}) - Shift:${e.shiftKey} Ctrl:${e.ctrlKey} Meta:${e.metaKey} Alt:${e.altKey}`;
            setLastKeyPressed(keyInfo);
            console.log('Key event:', keyInfo);
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, []);

    return (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 space-y-4">
            <h3 className="text-lg font-semibold text-blue-900">Keyboard Shortcut Tester</h3>
            
            <div className="space-y-2">
                <p className="text-sm text-blue-800">
                    <strong>Last key pressed:</strong> {lastKeyPressed || 'None'}
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <h4 className="font-medium mb-2">Test Shortcuts:</h4>
                        <ul className="text-sm space-y-1">
                            <li>• <kbd className="bg-white px-1 rounded">Shift + ?</kbd> - Show help dialog</li>
                            <li>• <kbd className="bg-white px-1 rounded">Cmd/Ctrl + C</kbd> - Copy selected text</li>
                            <li>• <kbd className="bg-white px-1 rounded">Cmd/Ctrl + V</kbd> - Paste text</li>
                            <li>• <kbd className="bg-white px-1 rounded">Escape</kbd> - Close dialogs</li>
                        </ul>
                    </div>
                    
                    <div>
                        <h4 className="font-medium mb-2">Manual Tests:</h4>
                        <div className="space-y-2">
                            <Button 
                                onClick={showHelp}
                                size="sm"
                                variant="outline"
                            >
                                Show Help (Manual)
                            </Button>
                            <Input 
                                value={testText}
                                onChange={(e) => setTestText(e.target.value)}
                                placeholder="Test copy/paste here"
                                className="text-sm"
                            />
                        </div>
                    </div>
                </div>
            </div>
            
            <div className="bg-white p-3 rounded border">
                <h4 className="font-medium mb-2">Instructions:</h4>
                <ol className="text-sm space-y-1 list-decimal list-inside">
                    <li>Try pressing <kbd className="bg-gray-100 px-1 rounded">Shift + ?</kbd> to open help dialog</li>
                    <li>Select some text and press <kbd className="bg-gray-100 px-1 rounded">Cmd/Ctrl + C</kbd> to copy</li>
                    <li>Click in the input field and press <kbd className="bg-gray-100 px-1 rounded">Cmd/Ctrl + V</kbd> to paste</li>
                    <li>Check the browser console for debug logs</li>
                </ol>
            </div>
        </div>
    );
}
