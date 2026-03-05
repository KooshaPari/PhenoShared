'use client';

import { CheckCircle, Lightbulb, Sparkles, TrendingUp, Wand2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { BlockWithRequirements } from '@/components/custom/BlockCanvas/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface AISuggestion {
    id: string;
    type: 'content' | 'structure' | 'quality' | 'compliance' | 'optimization';
    priority: 'low' | 'medium' | 'high' | 'critical';
    title: string;
    description: string;
    reasoning: string;
    confidence: number;
    impact: {
        quality: number;
        efficiency: number;
        compliance: number;
    };
    actions: SuggestionAction[];
    blockId?: string;
    estimatedTime: string;
    category: string;
}

interface SuggestionAction {
    id: string;
    label: string;
    type: 'auto' | 'manual' | 'guided';
    description: string;
    autoApplicable: boolean;
}

interface AISuggestionEngineProps {
    blocks: BlockWithRequirements[];
    documentId: string;
    onApplySuggestion?: (suggestion: AISuggestion, action: SuggestionAction) => void;
    onDismissSuggestion?: (suggestionId: string) => void;
    realTimeMode?: boolean;
    maxSuggestions?: number;
}

// Mock AI suggestions data
const MOCK_SUGGESTIONS: AISuggestion[] = [
    {
        id: 'sug-1',
        type: 'content',
        priority: 'high',
        title: 'Add acceptance criteria',
        description: 'This requirement would benefit from specific acceptance criteria to improve testability',
        reasoning: 'Requirements without clear acceptance criteria are 60% more likely to cause implementation issues',
        confidence: 92,
        impact: {
            quality: 85,
            efficiency: 70,
            compliance: 60,
        },
        actions: [
            {
                id: 'action-1',
                label: 'Generate acceptance criteria',
                type: 'auto',
                description: 'AI will generate suggested acceptance criteria based on the requirement',
                autoApplicable: true,
            },
            {
                id: 'action-2',
                label: 'Add manual criteria',
                type: 'guided',
                description: 'Guided wizard to help you create acceptance criteria',
                autoApplicable: false,
            },
        ],
        blockId: 'block-1',
        estimatedTime: '5 minutes',
        category: 'Quality Improvement',
    },
    {
        id: 'sug-2',
        type: 'structure',
        priority: 'medium',
        title: 'Reorganize document structure',
        description: 'Consider grouping related requirements under section headings',
        reasoning: 'Well-structured documents improve comprehension by 45% and reduce review time',
        confidence: 78,
        impact: {
            quality: 70,
            efficiency: 80,
            compliance: 50,
        },
        actions: [
            {
                id: 'action-3',
                label: 'Auto-organize sections',
                type: 'auto',
                description: 'AI will suggest optimal section organization',
                autoApplicable: true,
            },
            {
                id: 'action-4',
                label: 'Manual reorganization',
                type: 'manual',
                description: 'Manually reorganize sections with AI guidance',
                autoApplicable: false,
            },
        ],
        estimatedTime: '15 minutes',
        category: 'Document Structure',
    },
    {
        id: 'sug-3',
        type: 'compliance',
        priority: 'critical',
        title: 'EARS compliance improvement',
        description: 'Several requirements lack proper trigger conditions required by EARS standard',
        reasoning: 'EARS-compliant requirements reduce ambiguity by 70% and improve implementation accuracy',
        confidence: 95,
        impact: {
            quality: 90,
            efficiency: 60,
            compliance: 95,
        },
        actions: [
            {
                id: 'action-5',
                label: 'Auto-fix EARS format',
                type: 'auto',
                description: 'Automatically reformat requirements to EARS standard',
                autoApplicable: true,
            },
            {
                id: 'action-6',
                label: 'Review EARS suggestions',
                type: 'guided',
                description: 'Review and approve AI-generated EARS improvements',
                autoApplicable: false,
            },
        ],
        estimatedTime: '10 minutes',
        category: 'Standards Compliance',
    },
    {
        id: 'sug-4',
        type: 'optimization',
        priority: 'low',
        title: 'Consolidate duplicate content',
        description: 'Found potential duplicate or overlapping requirements that could be merged',
        reasoning: 'Removing redundancy improves document clarity and reduces maintenance overhead',
        confidence: 72,
        impact: {
            quality: 60,
            efficiency: 75,
            compliance: 40,
        },
        actions: [
            {
                id: 'action-7',
                label: 'Show duplicates',
                type: 'manual',
                description: 'Highlight potential duplicate content for review',
                autoApplicable: false,
            },
            {
                id: 'action-8',
                label: 'Merge suggestions',
                type: 'guided',
                description: 'Guided process to merge similar requirements',
                autoApplicable: false,
            },
        ],
        estimatedTime: '20 minutes',
        category: 'Content Optimization',
    },
    {
        id: 'sug-5',
        type: 'quality',
        priority: 'medium',
        title: 'Improve requirement clarity',
        description: 'Some requirements contain ambiguous language that should be clarified',
        reasoning: 'Clear, unambiguous requirements reduce implementation errors by 55%',
        confidence: 88,
        impact: {
            quality: 85,
            efficiency: 65,
            compliance: 70,
        },
        actions: [
            {
                id: 'action-9',
                label: 'Suggest clarifications',
                type: 'auto',
                description: 'AI will suggest specific clarifications for ambiguous terms',
                autoApplicable: true,
            },
            {
                id: 'action-10',
                label: 'Manual review',
                type: 'manual',
                description: 'Manually review and clarify ambiguous language',
                autoApplicable: false,
            },
        ],
        estimatedTime: '12 minutes',
        category: 'Language Quality',
    },
];

export const AISuggestionEngine: React.FC<AISuggestionEngineProps> = ({
    blocks,
    documentId,
    onApplySuggestion,
    onDismissSuggestion,
    realTimeMode = true,
    maxSuggestions = 5,
}) => {
    const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(new Set());
    const [autoApplyEnabled, setAutoApplyEnabled] = useState(false);
    const [selectedPriorities, setSelectedPriorities] = useState<Set<string>>(
        new Set(['critical', 'high', 'medium'])
    );

    useEffect(() => {
        if (realTimeMode && blocks.length > 0) {
            generateSuggestions();
        }
    }, [blocks, realTimeMode]);

    const generateSuggestions = async () => {
        setIsGenerating(true);
        
        // Simulate AI processing
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Filter suggestions based on priorities and dismissed items
        const filteredSuggestions = MOCK_SUGGESTIONS
            .filter(s => selectedPriorities.has(s.priority))
            .filter(s => !dismissedSuggestions.has(s.id))
            .slice(0, maxSuggestions);
        
        setSuggestions(filteredSuggestions);
        setIsGenerating(false);
    };

    const handleApplySuggestion = (suggestion: AISuggestion, action: SuggestionAction) => {
        onApplySuggestion?.(suggestion, action);
        
        // Remove applied suggestion
        setSuggestions(prev => prev.filter(s => s.id !== suggestion.id));
    };

    const handleDismissSuggestion = (suggestionId: string) => {
        setDismissedSuggestions(prev => new Set([...prev, suggestionId]));
        setSuggestions(prev => prev.filter(s => s.id !== suggestionId));
        onDismissSuggestion?.(suggestionId);
    };

    const getPriorityColor = (priority: AISuggestion['priority']) => {
        switch (priority) {
            case 'critical': return 'text-red-600 bg-red-50 border-red-200';
            case 'high': return 'text-orange-600 bg-orange-50 border-orange-200';
            case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
            case 'low': return 'text-blue-600 bg-blue-50 border-blue-200';
        }
    };

    const getTypeIcon = (type: AISuggestion['type']) => {
        switch (type) {
            case 'content': return <Lightbulb className="h-4 w-4" />;
            case 'structure': return <TrendingUp className="h-4 w-4" />;
            case 'quality': return <CheckCircle className="h-4 w-4" />;
            case 'compliance': return <Sparkles className="h-4 w-4" />;
            case 'optimization': return <Wand2 className="h-4 w-4" />;
        }
    };

    const calculateOverallImpact = (impact: AISuggestion['impact']) => {
        return Math.round((impact.quality + impact.efficiency + impact.compliance) / 3);
    };

    return (
        <Card className="w-full">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        <CardTitle>AI Suggestions</CardTitle>
                        <Badge variant="outline" className="text-xs">
                            {suggestions.length} active
                        </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-2 text-sm">
                            <span>Auto-apply</span>
                            <Switch
                                checked={autoApplyEnabled}
                                onCheckedChange={setAutoApplyEnabled}
                                size="sm"
                            />
                        </div>
                        <Button
                            size="sm"
                            onClick={generateSuggestions}
                            disabled={isGenerating}
                            className="flex items-center gap-1"
                        >
                            {isGenerating ? (
                                <div className="animate-spin h-3 w-3 border-2 border-current border-t-transparent rounded-full" />
                            ) : (
                                <Sparkles className="h-3 w-3" />
                            )}
                            {isGenerating ? 'Analyzing...' : 'Refresh'}
                        </Button>
                    </div>
                </div>
                <CardDescription>
                    AI-powered suggestions to improve your requirements document
                </CardDescription>
            </CardHeader>

            <CardContent>
                {isGenerating ? (
                    <div className="flex items-center justify-center py-8">
                        <div className="text-center space-y-2">
                            <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto" />
                            <p className="text-sm text-muted-foreground">Analyzing document...</p>
                        </div>
                    </div>
                ) : suggestions.length === 0 ? (
                    <div className="text-center py-8">
                        <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">
                            No suggestions at this time. Your document looks great!
                        </p>
                    </div>
                ) : (
                    <ScrollArea className="h-[400px]">
                        <div className="space-y-4">
                            {suggestions.map((suggestion) => (
                                <Card key={suggestion.id} className="p-4 border-l-4 border-l-primary">
                                    <div className="space-y-3">
                                        {/* Header */}
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-2">
                                                {getTypeIcon(suggestion.type)}
                                                <div className="space-y-1">
                                                    <h4 className="font-medium text-sm">{suggestion.title}</h4>
                                                    <div className="flex items-center gap-2">
                                                        <Badge 
                                                            variant="outline" 
                                                            className={cn('text-xs', getPriorityColor(suggestion.priority))}
                                                        >
                                                            {suggestion.priority}
                                                        </Badge>
                                                        <Badge variant="secondary" className="text-xs">
                                                            {suggestion.category}
                                                        </Badge>
                                                        <span className="text-xs text-muted-foreground">
                                                            {suggestion.confidence}% confidence
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => handleDismissSuggestion(suggestion.id)}
                                                className="h-6 w-6 p-0"
                                            >
                                                <X className="h-3 w-3" />
                                            </Button>
                                        </div>

                                        {/* Description */}
                                        <p className="text-sm text-muted-foreground">
                                            {suggestion.description}
                                        </p>

                                        {/* Reasoning */}
                                        <div className="bg-muted/30 rounded p-2">
                                            <p className="text-xs text-muted-foreground">
                                                <strong>Why:</strong> {suggestion.reasoning}
                                            </p>
                                        </div>

                                        {/* Impact Metrics */}
                                        <div className="grid grid-cols-3 gap-3">
                                            <div className="text-center">
                                                <p className="text-xs font-medium">Quality</p>
                                                <Progress value={suggestion.impact.quality} className="h-1 mt-1" />
                                                <span className="text-xs text-muted-foreground">
                                                    {suggestion.impact.quality}%
                                                </span>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-xs font-medium">Efficiency</p>
                                                <Progress value={suggestion.impact.efficiency} className="h-1 mt-1" />
                                                <span className="text-xs text-muted-foreground">
                                                    {suggestion.impact.efficiency}%
                                                </span>
                                            </div>
                                            <div className="text-center">
                                                <p className="text-xs font-medium">Compliance</p>
                                                <Progress value={suggestion.impact.compliance} className="h-1 mt-1" />
                                                <span className="text-xs text-muted-foreground">
                                                    {suggestion.impact.compliance}%
                                                </span>
                                            </div>
                                        </div>

                                        <Separator />

                                        {/* Actions */}
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-medium">Available Actions:</p>
                                                <span className="text-xs text-muted-foreground">
                                                    Est. {suggestion.estimatedTime}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {suggestion.actions.map((action) => (
                                                    <Button
                                                        key={action.id}
                                                        size="sm"
                                                        variant={action.autoApplicable ? "default" : "outline"}
                                                        onClick={() => handleApplySuggestion(suggestion, action)}
                                                        className="text-xs"
                                                    >
                                                        {action.autoApplicable && <Wand2 className="h-3 w-3 mr-1" />}
                                                        {action.label}
                                                    </Button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    </ScrollArea>
                )}
            </CardContent>
        </Card>
    );
};
