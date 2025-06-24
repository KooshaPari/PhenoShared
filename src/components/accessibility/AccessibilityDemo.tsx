'use client';

import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useClipboard } from '@/hooks/useClipboard';
import { useKeyboardShortcuts, createShortcut, SHORTCUT_CATEGORIES } from '@/hooks/useKeyboardShortcuts';
import { useKeyboardShortcutContext } from '@/components/accessibility/KeyboardShortcutProvider';
import { ShortcutTester } from '@/components/accessibility/ShortcutTester';

export function AccessibilityDemo() {
    const [selectedCell, setSelectedCell] = useState<{row: number, col: number} | null>(null);
    const [tableData, setTableData] = useState([
        ['Cell 1,1', 'Cell 1,2', 'Cell 1,3'],
        ['Cell 2,1', 'Cell 2,2', 'Cell 2,3'],
        ['Cell 3,1', 'Cell 3,2', 'Cell 3,3'],
    ]);
    const [status, setStatus] = useState('');
    const tableRef = useRef<HTMLDivElement>(null);
    const { showHelp } = useKeyboardShortcutContext();

    const { copyText, copyTableData, pasteFromClipboard } = useClipboard({
        onCopy: () => setStatus('Copied to clipboard!'),
        onPaste: () => setStatus('Pasted from clipboard!'),
        onError: (error) => setStatus(`Error: ${error.message}`),
    });

    // Handle copy
    const handleCopy = React.useCallback(async () => {
        if (selectedCell) {
            const cellValue = tableData[selectedCell.row][selectedCell.col];
            await copyText(cellValue);
        } else {
            await copyTableData(tableData, ['Column 1', 'Column 2', 'Column 3']);
        }
    }, [selectedCell, tableData, copyText, copyTableData]);

    // Handle paste
    const handlePaste = React.useCallback(async () => {
        if (!selectedCell) return;
        
        const data = await pasteFromClipboard();
        if (data?.text) {
            const newData = [...tableData];
            newData[selectedCell.row][selectedCell.col] = data.text;
            setTableData(newData);
        }
    }, [selectedCell, tableData, pasteFromClipboard]);

    // Handle delete
    const handleDelete = React.useCallback(() => {
        if (!selectedCell) return;
        
        const newData = [...tableData];
        newData[selectedCell.row][selectedCell.col] = '';
        setTableData(newData);
        setStatus('Cell content deleted');
    }, [selectedCell, tableData]);

    // Handle arrow key navigation
    const handleKeyDown = React.useCallback((e: React.KeyboardEvent) => {
        if (!selectedCell) return;

        let newRow = selectedCell.row;
        let newCol = selectedCell.col;

        switch (e.key) {
            case 'ArrowUp':
                e.preventDefault();
                newRow = Math.max(0, selectedCell.row - 1);
                break;
            case 'ArrowDown':
                e.preventDefault();
                newRow = Math.min(tableData.length - 1, selectedCell.row + 1);
                break;
            case 'ArrowLeft':
                e.preventDefault();
                newCol = Math.max(0, selectedCell.col - 1);
                break;
            case 'ArrowRight':
                e.preventDefault();
                newCol = Math.min(tableData[0].length - 1, selectedCell.col + 1);
                break;
            case 'Delete':
            case 'Backspace':
                e.preventDefault();
                handleDelete();
                return;
            default:
                return;
        }

        setSelectedCell({ row: newRow, col: newCol });
    }, [selectedCell, tableData, handleDelete]);

    // Handle keyboard shortcuts
    const handleShortcuts = React.useCallback((e: React.KeyboardEvent) => {
        const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
        const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

        if (cmdOrCtrl && e.key.toLowerCase() === 'c') {
            e.preventDefault();
            handleCopy();
        } else if (cmdOrCtrl && e.key.toLowerCase() === 'v') {
            e.preventDefault();
            handlePaste();
        }
    }, [handleCopy, handlePaste]);

    // Add keyboard event listener for debugging
    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            console.log('Key pressed:', {
                key: e.key,
                code: e.code,
                shiftKey: e.shiftKey,
                ctrlKey: e.ctrlKey,
                metaKey: e.metaKey,
                altKey: e.altKey
            });
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, []);

    return (
        <div className="p-6 space-y-6">
            <div>
                <h2 className="text-2xl font-bold mb-4">Accessibility Demo</h2>
                <p className="text-muted-foreground mb-4">
                    Test keyboard navigation, copy/paste, and accessibility features.
                </p>
            </div>

            {/* Shortcut Tester */}
            <ShortcutTester />

            {/* Status display */}
            {status && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                    <p className="text-blue-800">{status}</p>
                </div>
            )}

            {/* Instructions */}
            <div className="bg-gray-50 p-4 rounded-md">
                <h3 className="font-semibold mb-2">Instructions:</h3>
                <ul className="text-sm space-y-1">
                    <li>• Click on a cell to select it</li>
                    <li>• Use arrow keys to navigate between cells</li>
                    <li>• Press Cmd/Ctrl+C to copy selected cell or entire table</li>
                    <li>• Press Cmd/Ctrl+V to paste into selected cell</li>
                    <li>• Press Delete or Backspace to clear cell content</li>
                    <li>• Press Shift+? to see all keyboard shortcuts</li>
                </ul>
            </div>

            {/* Demo table */}
            <div 
                ref={tableRef}
                className="border rounded-md overflow-hidden"
                onKeyDown={handleKeyDown}
                onKeyUp={handleShortcuts}
                tabIndex={0}
                role="grid"
                aria-label="Demo table for accessibility testing"
            >
                <table className="w-full">
                    <thead>
                        <tr className="bg-gray-100">
                            <th className="p-2 border text-left">Column 1</th>
                            <th className="p-2 border text-left">Column 2</th>
                            <th className="p-2 border text-left">Column 3</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tableData.map((row, rowIndex) => (
                            <tr key={rowIndex}>
                                {row.map((cell, colIndex) => (
                                    <td
                                        key={colIndex}
                                        className={`p-2 border cursor-pointer ${
                                            selectedCell?.row === rowIndex && selectedCell?.col === colIndex
                                                ? 'bg-blue-100 ring-2 ring-blue-500'
                                                : 'hover:bg-gray-50'
                                        }`}
                                        onClick={() => setSelectedCell({ row: rowIndex, col: colIndex })}
                                        role="gridcell"
                                        tabIndex={selectedCell?.row === rowIndex && selectedCell?.col === colIndex ? 0 : -1}
                                        aria-selected={selectedCell?.row === rowIndex && selectedCell?.col === colIndex}
                                    >
                                        {cell || <span className="text-gray-400">Empty</span>}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2">
                <Button 
                    onClick={handleCopy}
                    disabled={!selectedCell}
                    shortcut="Cmd+C"
                >
                    Copy Cell
                </Button>
                <Button 
                    onClick={handlePaste}
                    disabled={!selectedCell}
                    shortcut="Cmd+V"
                >
                    Paste
                </Button>
                <Button 
                    onClick={handleDelete}
                    disabled={!selectedCell}
                    variant="destructive"
                    shortcut="Del"
                >
                    Delete
                </Button>
                <Button
                    onClick={() => setSelectedCell(null)}
                    variant="outline"
                >
                    Clear Selection
                </Button>
                <Button
                    onClick={showHelp}
                    variant="secondary"
                    shortcut="Shift+?"
                >
                    Show Help
                </Button>
            </div>

            {/* Test input */}
            <div className="space-y-2">
                <label htmlFor="test-input" className="block text-sm font-medium">
                    Test Input (try copy/paste here):
                </label>
                <Input 
                    id="test-input"
                    placeholder="Type here or paste content..."
                    className="max-w-md"
                />
            </div>
        </div>
    );
}
