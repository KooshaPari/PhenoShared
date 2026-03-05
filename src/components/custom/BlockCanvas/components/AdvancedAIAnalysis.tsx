'use client';

import { AlertTriangle, Brain, CheckCircle, Clock, Lightbulb, Target, TrendingUp, Zap } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { BlockWithRequirements } from '@/components/custom/BlockCanvas/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

interface AIAnalysisResult {
    overallScore: number;
    qualityMetrics: {
        clarity: number;
        completeness: number;
        consistency: number;
        testability: number;
        traceability: number;
    };
    suggestions: AISuggestion[];
    compliance: ComplianceResult[];
    risks: RiskAssessment[];
    improvements: ImprovementRecommendation[];
}

interface AISuggestion {
    id: string;
    type: 'enhancement' | 'warning' | 'error' | 'optimization';
    title: string;
    description: string;
    confidence: number;
    impact: 'low' | 'medium' | 'high';
    blockId?: string;
    autoFixAvailable?: boolean;
}

interface ComplianceResult {
    standard: string;
    score: number;
    status: 'compliant' | 'partial' | 'non-compliant';
    issues: string[];
    recommendations: string[];
}

interface RiskAssessment {
    id: string;
    category: 'technical' | 'business' | 'compliance' | 'quality';
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    likelihood: number;
    impact: number;
    mitigation: string;
}

interface ImprovementRecommendation {
    id: string;
    title: string;
    description: string;
    effort: 'low' | 'medium' | 'high';
    value: 'low' | 'medium' | 'high';
    category: string;
    steps: string[];
}

interface AdvancedAIAnalysisProps {
    blocks: BlockWithRequirements[];
    documentId: string;
    onApplySuggestion?: (suggestion: AISuggestion) => void;
    realTimeAnalysis?: boolean;
}

// Mock AI analysis data
const MOCK_ANALYSIS: AIAnalysisResult = {
    overallScore: 87,
    qualityMetrics: {
        clarity: 92,
        completeness: 85,
        consistency: 89,
        testability: 82,
        traceability: 88,
    },
    suggestions: [
        {
            id: 'sug-1',
            type: 'enhancement',
            title: 'Add acceptance criteria',
            description: 'Consider adding specific acceptance criteria to improve testability',
            confidence: 85,
            impact: 'medium',
            autoFixAvailable: true,
        },
        {
            id: 'sug-2',
            type: 'warning',
            title: 'Ambiguous language detected',
            description: 'The term "reasonable time" should be quantified with specific values',
            confidence: 92,
            impact: 'high',
            blockId: 'block-1',
        },
        {
            id: 'sug-3',
            type: 'optimization',
            title: 'Consolidate similar requirements',
            description: 'Requirements 2.1 and 2.3 have overlapping functionality',
            confidence: 78,
            impact: 'medium',
        },
    ],
    compliance: [
        {
            standard: 'EARS',
            score: 89,
            status: 'compliant',
            issues: [],
            recommendations: ['Consider using more specific trigger conditions'],
        },
        {
            standard: 'INCOSE',
            score: 82,
            status: 'partial',
            issues: ['Missing rationale for requirement 3.2'],
            recommendations: ['Add justification for performance thresholds'],
        },
        {
            standard: 'IEEE 830',
            score: 91,
            status: 'compliant',
            issues: [],
            recommendations: [],
        },
    ],
    risks: [
        {
            id: 'risk-1',
            category: 'technical',
            severity: 'medium',
            description: 'Performance requirements may conflict with security constraints',
            likelihood: 65,
            impact: 70,
            mitigation: 'Conduct performance-security trade-off analysis',
        },
        {
            id: 'risk-2',
            category: 'business',
            severity: 'low',
            description: 'Requirement scope may exceed initial budget estimates',
            likelihood: 40,
            impact: 60,
            mitigation: 'Review scope with stakeholders and prioritize features',
        },
    ],
    improvements: [
        {
            id: 'imp-1',
            title: 'Implement requirement traceability matrix',
            description: 'Create bidirectional traceability between requirements and test cases',
            effort: 'medium',
            value: 'high',
            category: 'Quality Assurance',
            steps: [
                'Identify all requirement dependencies',
                'Create traceability links',
                'Validate coverage completeness',
            ],
        },
        {
            id: 'imp-2',
            title: 'Add requirement prioritization',
            description: 'Implement MoSCoW or similar prioritization framework',
            effort: 'low',
            value: 'medium',
            category: 'Project Management',
            steps: [
                'Define prioritization criteria',
                'Categorize all requirements',
                'Review with stakeholders',
            ],
        },
    ],
};

export const AdvancedAIAnalysis: React.FC<AdvancedAIAnalysisProps> = ({
    blocks,
    documentId,
    onApplySuggestion,
    realTimeAnalysis = false,
}) => {
    const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [lastAnalyzed, setLastAnalyzed] = useState<Date | null>(null);

    const runAnalysis = async () => {
        setIsAnalyzing(true);
        
        // Simulate AI analysis delay
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        setAnalysis(MOCK_ANALYSIS);
        setLastAnalyzed(new Date());
        setIsAnalyzing(false);
    };

    useEffect(() => {
        if (realTimeAnalysis && blocks.length > 0) {
            const debounceTimer = setTimeout(() => {
                runAnalysis();
            }, 1000);

            return () => clearTimeout(debounceTimer);
        }
    }, [blocks, realTimeAnalysis]);

    const getScoreColor = (score: number) => {
        if (score >= 90) return 'text-green-600';
        if (score >= 70) return 'text-yellow-600';
        return 'text-red-600';
    };

    const getScoreBgColor = (score: number) => {
        if (score >= 90) return 'bg-green-100 dark:bg-green-900/20';
        if (score >= 70) return 'bg-yellow-100 dark:bg-yellow-900/20';
        return 'bg-red-100 dark:bg-red-900/20';
    };

    const getSuggestionIcon = (type: AISuggestion['type']) => {
        switch (type) {
            case 'enhancement': return <Lightbulb className="h-4 w-4 text-blue-500" />;
            case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
            case 'error': return <AlertTriangle className="h-4 w-4 text-red-500" />;
            case 'optimization': return <TrendingUp className="h-4 w-4 text-green-500" />;
        }
    };

    const getComplianceIcon = (status: ComplianceResult['status']) => {
        switch (status) {
            case 'compliant': return <CheckCircle className="h-4 w-4 text-green-500" />;
            case 'partial': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
            case 'non-compliant': return <AlertTriangle className="h-4 w-4 text-red-500" />;
        }
    };

    return (
        <Card className="w-full">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Brain className="h-5 w-5 text-primary" />
                        <CardTitle>Advanced AI Analysis</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                        {lastAnalyzed && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                {lastAnalyzed.toLocaleTimeString()}
                            </div>
                        )}
                        <Button
                            size="sm"
                            onClick={runAnalysis}
                            disabled={isAnalyzing}
                            className="flex items-center gap-1"
                        >
                            {isAnalyzing ? (
                                <div className="animate-spin h-3 w-3 border-2 border-current border-t-transparent rounded-full" />
                            ) : (
                                <Zap className="h-3 w-3" />
                            )}
                            {isAnalyzing ? 'Analyzing...' : 'Analyze'}
                        </Button>
                    </div>
                </div>
                <CardDescription>
                    Comprehensive AI-powered analysis of your requirements document
                </CardDescription>
            </CardHeader>

            {analysis && (
                <CardContent>
                    <Tabs defaultValue="overview" className="w-full">
                        <TabsList className="grid w-full grid-cols-5">
                            <TabsTrigger value="overview">Overview</TabsTrigger>
                            <TabsTrigger value="suggestions">Suggestions</TabsTrigger>
                            <TabsTrigger value="compliance">Compliance</TabsTrigger>
                            <TabsTrigger value="risks">Risks</TabsTrigger>
                            <TabsTrigger value="improvements">Improvements</TabsTrigger>
                        </TabsList>

                        <TabsContent value="overview" className="space-y-4">
                            {/* Overall Score */}
                            <div className={cn(
                                'p-4 rounded-lg border',
                                getScoreBgColor(analysis.overallScore)
                            )}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-semibold">Overall Quality Score</h3>
                                        <p className="text-sm text-muted-foreground">
                                            Based on {blocks.length} blocks analyzed
                                        </p>
                                    </div>
                                    <div className={cn(
                                        'text-3xl font-bold',
                                        getScoreColor(analysis.overallScore)
                                    )}>
                                        {analysis.overallScore}%
                                    </div>
                                </div>
                            </div>

                            {/* Quality Metrics */}
                            <div className="space-y-3">
                                <h3 className="font-semibold">Quality Metrics</h3>
                                {Object.entries(analysis.qualityMetrics).map(([metric, score]) => (
                                    <div key={metric} className="space-y-1">
                                        <div className="flex justify-between text-sm">
                                            <span className="capitalize">{metric}</span>
                                            <span className={getScoreColor(score)}>{score}%</span>
                                        </div>
                                        <Progress value={score} className="h-2" />
                                    </div>
                                ))}
                            </div>
                        </TabsContent>

                        <TabsContent value="suggestions" className="space-y-3">
                            {analysis.suggestions.map((suggestion) => (
                                <Card key={suggestion.id} className="p-4">
                                    <div className="flex items-start gap-3">
                                        {getSuggestionIcon(suggestion.type)}
                                        <div className="flex-1 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-medium">{suggestion.title}</h4>
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="text-xs">
                                                        {suggestion.confidence}% confidence
                                                    </Badge>
                                                    <Badge 
                                                        variant={suggestion.impact === 'high' ? 'destructive' : 
                                                               suggestion.impact === 'medium' ? 'default' : 'secondary'}
                                                        className="text-xs"
                                                    >
                                                        {suggestion.impact} impact
                                                    </Badge>
                                                </div>
                                            </div>
                                            <p className="text-sm text-muted-foreground">
                                                {suggestion.description}
                                            </p>
                                            {suggestion.autoFixAvailable && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => onApplySuggestion?.(suggestion)}
                                                    className="text-xs"
                                                >
                                                    Apply Auto-fix
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </TabsContent>

                        <TabsContent value="compliance" className="space-y-3">
                            {analysis.compliance.map((compliance) => (
                                <Card key={compliance.standard} className="p-4">
                                    <div className="flex items-start gap-3">
                                        {getComplianceIcon(compliance.status)}
                                        <div className="flex-1 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-medium">{compliance.standard}</h4>
                                                <div className="flex items-center gap-2">
                                                    <span className={cn(
                                                        'text-sm font-medium',
                                                        getScoreColor(compliance.score)
                                                    )}>
                                                        {compliance.score}%
                                                    </span>
                                                    <Badge 
                                                        variant={compliance.status === 'compliant' ? 'default' : 
                                                               compliance.status === 'partial' ? 'secondary' : 'destructive'}
                                                        className="text-xs"
                                                    >
                                                        {compliance.status}
                                                    </Badge>
                                                </div>
                                            </div>
                                            {compliance.issues.length > 0 && (
                                                <div>
                                                    <p className="text-sm font-medium text-red-600">Issues:</p>
                                                    <ul className="text-sm text-muted-foreground list-disc list-inside">
                                                        {compliance.issues.map((issue, index) => (
                                                            <li key={index}>{issue}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                            {compliance.recommendations.length > 0 && (
                                                <div>
                                                    <p className="text-sm font-medium">Recommendations:</p>
                                                    <ul className="text-sm text-muted-foreground list-disc list-inside">
                                                        {compliance.recommendations.map((rec, index) => (
                                                            <li key={index}>{rec}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </TabsContent>

                        <TabsContent value="risks" className="space-y-3">
                            {analysis.risks.map((risk) => (
                                <Card key={risk.id} className="p-4">
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <h4 className="font-medium">{risk.category} Risk</h4>
                                            <Badge 
                                                variant={risk.severity === 'critical' ? 'destructive' : 
                                                       risk.severity === 'high' ? 'destructive' :
                                                       risk.severity === 'medium' ? 'default' : 'secondary'}
                                                className="text-xs"
                                            >
                                                {risk.severity}
                                            </Badge>
                                        </div>
                                        <p className="text-sm text-muted-foreground">{risk.description}</p>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <p className="text-xs font-medium">Likelihood</p>
                                                <Progress value={risk.likelihood} className="h-2 mt-1" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-medium">Impact</p>
                                                <Progress value={risk.impact} className="h-2 mt-1" />
                                            </div>
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium">Mitigation:</p>
                                            <p className="text-sm text-muted-foreground">{risk.mitigation}</p>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </TabsContent>

                        <TabsContent value="improvements" className="space-y-3">
                            {analysis.improvements.map((improvement) => (
                                <Card key={improvement.id} className="p-4">
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <h4 className="font-medium">{improvement.title}</h4>
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline" className="text-xs">
                                                    {improvement.effort} effort
                                                </Badge>
                                                <Badge variant="default" className="text-xs">
                                                    {improvement.value} value
                                                </Badge>
                                            </div>
                                        </div>
                                        <p className="text-sm text-muted-foreground">{improvement.description}</p>
                                        <div>
                                            <p className="text-sm font-medium">Implementation Steps:</p>
                                            <ol className="text-sm text-muted-foreground list-decimal list-inside mt-1">
                                                {improvement.steps.map((step, index) => (
                                                    <li key={index}>{step}</li>
                                                ))}
                                            </ol>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </TabsContent>
                    </Tabs>
                </CardContent>
            )}
        </Card>
    );
};
