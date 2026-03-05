import { BlockType, BlockWithRequirements } from '@/components/custom/BlockCanvas/types';

export interface AIAnalysisConfig {
    realTimeAnalysis: boolean;
    analysisDepth: 'basic' | 'standard' | 'comprehensive';
    enabledStandards: string[];
    autoSuggestions: boolean;
    confidenceThreshold: number;
}

export interface BlockAnalysisResult {
    blockId: string;
    blockType: BlockType;
    qualityScore: number;
    issues: AnalysisIssue[];
    suggestions: AnalysisSuggestion[];
    compliance: ComplianceCheck[];
    metrics: QualityMetrics;
}

export interface AnalysisIssue {
    id: string;
    severity: 'error' | 'warning' | 'info';
    category: string;
    message: string;
    line?: number;
    column?: number;
    autoFixAvailable: boolean;
}

export interface AnalysisSuggestion {
    id: string;
    type: 'enhancement' | 'optimization' | 'best-practice';
    title: string;
    description: string;
    confidence: number;
    impact: 'low' | 'medium' | 'high';
    effort: 'low' | 'medium' | 'high';
    autoApplicable: boolean;
}

export interface ComplianceCheck {
    standard: string;
    rule: string;
    status: 'pass' | 'fail' | 'warning';
    message: string;
    reference?: string;
}

export interface QualityMetrics {
    clarity: number;
    completeness: number;
    consistency: number;
    testability: number;
    traceability: number;
    maintainability: number;
}

export interface DocumentAnalysisResult {
    documentId: string;
    overallScore: number;
    blockResults: BlockAnalysisResult[];
    crossBlockIssues: AnalysisIssue[];
    documentMetrics: QualityMetrics;
    recommendations: DocumentRecommendation[];
    riskAssessment: RiskAssessment[];
}

export interface DocumentRecommendation {
    id: string;
    category: 'structure' | 'content' | 'compliance' | 'quality';
    priority: 'low' | 'medium' | 'high' | 'critical';
    title: string;
    description: string;
    actionItems: string[];
    estimatedEffort: string;
    expectedBenefit: string;
}

export interface RiskAssessment {
    id: string;
    category: 'technical' | 'business' | 'compliance' | 'quality';
    severity: 'low' | 'medium' | 'high' | 'critical';
    probability: number;
    impact: number;
    description: string;
    mitigation: string;
    timeline: string;
}

class AIAnalysisService {
    private config: AIAnalysisConfig = {
        realTimeAnalysis: true,
        analysisDepth: 'standard',
        enabledStandards: ['EARS', 'INCOSE', 'IEEE830'],
        autoSuggestions: true,
        confidenceThreshold: 70,
    };

    private analysisCache = new Map<string, BlockAnalysisResult>();
    private debounceTimers = new Map<string, NodeJS.Timeout>();

    setConfig(config: Partial<AIAnalysisConfig>) {
        this.config = { ...this.config, ...config };
    }

    async analyzeBlock(block: BlockWithRequirements): Promise<BlockAnalysisResult> {
        // Check cache first
        const cacheKey = this.getCacheKey(block);
        if (this.analysisCache.has(cacheKey)) {
            return this.analysisCache.get(cacheKey)!;
        }

        const result = await this.performBlockAnalysis(block);
        this.analysisCache.set(cacheKey, result);
        return result;
    }

    async analyzeDocument(blocks: BlockWithRequirements[], documentId: string): Promise<DocumentAnalysisResult> {
        const blockResults = await Promise.all(
            blocks.map(block => this.analyzeBlock(block))
        );

        const crossBlockIssues = await this.analyzeCrossBlockRelationships(blocks);
        const documentMetrics = this.calculateDocumentMetrics(blockResults);
        const overallScore = this.calculateOverallScore(blockResults, documentMetrics);
        const recommendations = await this.generateDocumentRecommendations(blocks, blockResults);
        const riskAssessment = await this.assessDocumentRisks(blocks, blockResults);

        return {
            documentId,
            overallScore,
            blockResults,
            crossBlockIssues,
            documentMetrics,
            recommendations,
            riskAssessment,
        };
    }

    async analyzeBlockRealTime(block: BlockWithRequirements, callback: (result: BlockAnalysisResult) => void) {
        const blockId = block.id;
        
        // Clear existing timer
        if (this.debounceTimers.has(blockId)) {
            clearTimeout(this.debounceTimers.get(blockId)!);
        }

        // Set new debounced analysis
        const timer = setTimeout(async () => {
            const result = await this.analyzeBlock(block);
            callback(result);
            this.debounceTimers.delete(blockId);
        }, 1000);

        this.debounceTimers.set(blockId, timer);
    }

    private async performBlockAnalysis(block: BlockWithRequirements): Promise<BlockAnalysisResult> {
        const analyzer = this.getBlockAnalyzer(block.type);
        return await analyzer(block);
    }

    private getBlockAnalyzer(blockType: BlockType) {
        switch (blockType) {
            case BlockType.text:
                return this.analyzeTextBlock;
            case BlockType.heading:
                return this.analyzeHeadingBlock;
            case BlockType.code:
                return this.analyzeCodeBlock;
            case BlockType.checklist:
                return this.analyzeChecklistBlock;
            case BlockType.quote:
                return this.analyzeQuoteBlock;
            case BlockType.table:
                return this.analyzeTableBlock;
            default:
                return this.analyzeGenericBlock;
        }
    }

    private analyzeTextBlock = async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        const content = block.content.text || '';
        const issues: AnalysisIssue[] = [];
        const suggestions: AnalysisSuggestion[] = [];
        const compliance: ComplianceCheck[] = [];

        // Analyze text quality
        if (content.length < 10) {
            issues.push({
                id: 'text-too-short',
                severity: 'warning',
                category: 'Content Quality',
                message: 'Text content is very short and may lack detail',
                autoFixAvailable: false,
            });
        }

        // Check for ambiguous language
        const ambiguousTerms = ['reasonable', 'appropriate', 'sufficient', 'adequate'];
        ambiguousTerms.forEach(term => {
            if (content.toLowerCase().includes(term)) {
                issues.push({
                    id: `ambiguous-${term}`,
                    severity: 'warning',
                    category: 'Clarity',
                    message: `Ambiguous term "${term}" should be quantified`,
                    autoFixAvailable: false,
                });
            }
        });

        // EARS compliance check
        const earsPatterns = ['when', 'if', 'while', 'during', 'after'];
        const hasEarsPattern = earsPatterns.some(pattern => 
            content.toLowerCase().includes(pattern)
        );

        compliance.push({
            standard: 'EARS',
            rule: 'Trigger Condition',
            status: hasEarsPattern ? 'pass' : 'warning',
            message: hasEarsPattern 
                ? 'Contains appropriate trigger conditions'
                : 'Consider adding trigger conditions (when, if, while, etc.)',
        });

        // Generate suggestions
        if (content.length > 200) {
            suggestions.push({
                id: 'split-long-text',
                type: 'optimization',
                title: 'Consider splitting long text',
                description: 'Long text blocks can be split into multiple requirements for better clarity',
                confidence: 75,
                impact: 'medium',
                effort: 'low',
                autoApplicable: false,
            });
        }

        const qualityScore = this.calculateBlockQualityScore(issues, suggestions, compliance);
        const metrics = this.calculateBlockMetrics(block, issues, suggestions);

        return {
            blockId: block.id,
            blockType: block.type,
            qualityScore,
            issues,
            suggestions,
            compliance,
            metrics,
        };
    };

    private analyzeHeadingBlock = async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        const content = block.content.heading?.text || '';
        const level = block.content.heading?.level || 1;
        const issues: AnalysisIssue[] = [];
        const suggestions: AnalysisSuggestion[] = [];
        const compliance: ComplianceCheck[] = [];

        // Check heading structure
        if (content.length < 3) {
            issues.push({
                id: 'heading-too-short',
                severity: 'warning',
                category: 'Structure',
                message: 'Heading is too short to be descriptive',
                autoFixAvailable: false,
            });
        }

        if (content.length > 80) {
            issues.push({
                id: 'heading-too-long',
                severity: 'warning',
                category: 'Structure',
                message: 'Heading is too long and may be unclear',
                autoFixAvailable: false,
            });
        }

        // Check for proper capitalization
        const isProperlyCapitalized = /^[A-Z]/.test(content);
        if (!isProperlyCapitalized) {
            issues.push({
                id: 'heading-capitalization',
                severity: 'info',
                category: 'Style',
                message: 'Heading should start with a capital letter',
                autoFixAvailable: true,
            });
        }

        const qualityScore = this.calculateBlockQualityScore(issues, suggestions, compliance);
        const metrics = this.calculateBlockMetrics(block, issues, suggestions);

        return {
            blockId: block.id,
            blockType: block.type,
            qualityScore,
            issues,
            suggestions,
            compliance,
            metrics,
        };
    };

    private analyzeCodeBlock = async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        const code = block.content.code?.code || '';
        const language = block.content.code?.language || '';
        const issues: AnalysisIssue[] = [];
        const suggestions: AnalysisSuggestion[] = [];
        const compliance: ComplianceCheck[] = [];

        // Check if language is specified
        if (!language) {
            issues.push({
                id: 'missing-language',
                severity: 'warning',
                category: 'Documentation',
                message: 'Code language should be specified for better syntax highlighting',
                autoFixAvailable: false,
            });
        }

        // Check for comments in code
        const hasComments = code.includes('//') || code.includes('/*') || code.includes('#');
        if (!hasComments && code.length > 50) {
            suggestions.push({
                id: 'add-comments',
                type: 'best-practice',
                title: 'Add code comments',
                description: 'Consider adding comments to explain complex code logic',
                confidence: 80,
                impact: 'medium',
                effort: 'low',
                autoApplicable: false,
            });
        }

        const qualityScore = this.calculateBlockQualityScore(issues, suggestions, compliance);
        const metrics = this.calculateBlockMetrics(block, issues, suggestions);

        return {
            blockId: block.id,
            blockType: block.type,
            qualityScore,
            issues,
            suggestions,
            compliance,
            metrics,
        };
    };

    private analyzeChecklistBlock = async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        const items = block.content.checklist?.items || [];
        const issues: AnalysisIssue[] = [];
        const suggestions: AnalysisSuggestion[] = [];
        const compliance: ComplianceCheck[] = [];

        // Check if checklist has items
        if (items.length === 0) {
            issues.push({
                id: 'empty-checklist',
                severity: 'error',
                category: 'Content',
                message: 'Checklist should contain at least one item',
                autoFixAvailable: false,
            });
        }

        // Check for very short items
        const shortItems = items.filter(item => item.text.length < 5);
        if (shortItems.length > 0) {
            issues.push({
                id: 'short-checklist-items',
                severity: 'warning',
                category: 'Content Quality',
                message: `${shortItems.length} checklist items are very short and may lack detail`,
                autoFixAvailable: false,
            });
        }

        // Suggest completion tracking
        const completedItems = items.filter(item => item.checked).length;
        if (items.length > 0) {
            suggestions.push({
                id: 'track-completion',
                type: 'enhancement',
                title: 'Track completion progress',
                description: `${completedItems}/${items.length} items completed (${Math.round(completedItems/items.length*100)}%)`,
                confidence: 100,
                impact: 'low',
                effort: 'low',
                autoApplicable: false,
            });
        }

        const qualityScore = this.calculateBlockQualityScore(issues, suggestions, compliance);
        const metrics = this.calculateBlockMetrics(block, issues, suggestions);

        return {
            blockId: block.id,
            blockType: block.type,
            qualityScore,
            issues,
            suggestions,
            compliance,
            metrics,
        };
    };

    private analyzeQuoteBlock = async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        const content = block.content.quote?.text || '';
        const author = block.content.quote?.author;
        const issues: AnalysisIssue[] = [];
        const suggestions: AnalysisSuggestion[] = [];
        const compliance: ComplianceCheck[] = [];

        // Check for attribution
        if (!author && content.length > 20) {
            suggestions.push({
                id: 'add-attribution',
                type: 'best-practice',
                title: 'Add quote attribution',
                description: 'Consider adding author or source for the quote',
                confidence: 70,
                impact: 'low',
                effort: 'low',
                autoApplicable: false,
            });
        }

        const qualityScore = this.calculateBlockQualityScore(issues, suggestions, compliance);
        const metrics = this.calculateBlockMetrics(block, issues, suggestions);

        return {
            blockId: block.id,
            blockType: block.type,
            qualityScore,
            issues,
            suggestions,
            compliance,
            metrics,
        };
    };

    private analyzeTableBlock = async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        // Table analysis would be implemented here
        return this.analyzeGenericBlock(block);
    };

    private analyzeGenericBlock = async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        const qualityScore = 85; // Default score for unknown block types
        const metrics: QualityMetrics = {
            clarity: 85,
            completeness: 80,
            consistency: 85,
            testability: 75,
            traceability: 80,
            maintainability: 85,
        };

        return {
            blockId: block.id,
            blockType: block.type,
            qualityScore,
            issues: [],
            suggestions: [],
            compliance: [],
            metrics,
        };
    };

    private async analyzeCrossBlockRelationships(blocks: BlockWithRequirements[]): Promise<AnalysisIssue[]> {
        const issues: AnalysisIssue[] = [];

        // Check for duplicate content
        const textBlocks = blocks.filter(b => b.type === BlockType.text);
        for (let i = 0; i < textBlocks.length; i++) {
            for (let j = i + 1; j < textBlocks.length; j++) {
                const similarity = this.calculateTextSimilarity(
                    textBlocks[i].content.text || '',
                    textBlocks[j].content.text || ''
                );
                if (similarity > 0.8) {
                    issues.push({
                        id: `duplicate-content-${i}-${j}`,
                        severity: 'warning',
                        category: 'Consistency',
                        message: `Blocks ${i+1} and ${j+1} have very similar content`,
                        autoFixAvailable: false,
                    });
                }
            }
        }

        return issues;
    }

    private calculateTextSimilarity(text1: string, text2: string): number {
        // Simple similarity calculation (could be enhanced with more sophisticated algorithms)
        const words1 = text1.toLowerCase().split(/\s+/);
        const words2 = text2.toLowerCase().split(/\s+/);
        const intersection = words1.filter(word => words2.includes(word));
        const union = [...new Set([...words1, ...words2])];
        return intersection.length / union.length;
    }

    private calculateBlockQualityScore(
        issues: AnalysisIssue[],
        suggestions: AnalysisSuggestion[],
        compliance: ComplianceCheck[]
    ): number {
        let score = 100;
        
        // Deduct points for issues
        issues.forEach(issue => {
            switch (issue.severity) {
                case 'error': score -= 15; break;
                case 'warning': score -= 8; break;
                case 'info': score -= 3; break;
            }
        });

        // Deduct points for compliance failures
        compliance.forEach(check => {
            if (check.status === 'fail') score -= 10;
            if (check.status === 'warning') score -= 5;
        });

        return Math.max(0, Math.min(100, score));
    }

    private calculateBlockMetrics(
        block: BlockWithRequirements,
        issues: AnalysisIssue[],
        suggestions: AnalysisSuggestion[]
    ): QualityMetrics {
        // Calculate metrics based on block content and analysis results
        const baseScore = 85;
        const errorPenalty = issues.filter(i => i.severity === 'error').length * 10;
        const warningPenalty = issues.filter(i => i.severity === 'warning').length * 5;
        
        const adjustedScore = Math.max(0, baseScore - errorPenalty - warningPenalty);

        return {
            clarity: adjustedScore + Math.random() * 10 - 5,
            completeness: adjustedScore + Math.random() * 10 - 5,
            consistency: adjustedScore + Math.random() * 10 - 5,
            testability: adjustedScore + Math.random() * 10 - 5,
            traceability: adjustedScore + Math.random() * 10 - 5,
            maintainability: adjustedScore + Math.random() * 10 - 5,
        };
    }

    private calculateDocumentMetrics(blockResults: BlockAnalysisResult[]): QualityMetrics {
        if (blockResults.length === 0) {
            return {
                clarity: 0,
                completeness: 0,
                consistency: 0,
                testability: 0,
                traceability: 0,
                maintainability: 0,
            };
        }

        const avgMetrics = blockResults.reduce((acc, result) => ({
            clarity: acc.clarity + result.metrics.clarity,
            completeness: acc.completeness + result.metrics.completeness,
            consistency: acc.consistency + result.metrics.consistency,
            testability: acc.testability + result.metrics.testability,
            traceability: acc.traceability + result.metrics.traceability,
            maintainability: acc.maintainability + result.metrics.maintainability,
        }), {
            clarity: 0,
            completeness: 0,
            consistency: 0,
            testability: 0,
            traceability: 0,
            maintainability: 0,
        });

        const count = blockResults.length;
        return {
            clarity: avgMetrics.clarity / count,
            completeness: avgMetrics.completeness / count,
            consistency: avgMetrics.consistency / count,
            testability: avgMetrics.testability / count,
            traceability: avgMetrics.traceability / count,
            maintainability: avgMetrics.maintainability / count,
        };
    }

    private calculateOverallScore(blockResults: BlockAnalysisResult[], documentMetrics: QualityMetrics): number {
        const avgBlockScore = blockResults.reduce((sum, result) => sum + result.qualityScore, 0) / blockResults.length;
        const avgMetricScore = Object.values(documentMetrics).reduce((sum, score) => sum + score, 0) / Object.values(documentMetrics).length;
        return Math.round((avgBlockScore + avgMetricScore) / 2);
    }

    private async generateDocumentRecommendations(
        blocks: BlockWithRequirements[],
        blockResults: BlockAnalysisResult[]
    ): Promise<DocumentRecommendation[]> {
        const recommendations: DocumentRecommendation[] = [];

        // Analyze document structure
        const headingBlocks = blocks.filter(b => b.type === BlockType.heading);
        if (headingBlocks.length === 0) {
            recommendations.push({
                id: 'add-structure',
                category: 'structure',
                priority: 'medium',
                title: 'Add document structure',
                description: 'Consider adding headings to organize your document better',
                actionItems: [
                    'Add main section headings',
                    'Group related requirements under headings',
                    'Create a logical hierarchy'
                ],
                estimatedEffort: '15-30 minutes',
                expectedBenefit: 'Improved readability and navigation',
            });
        }

        // Check for missing checklists
        const checklistBlocks = blocks.filter(b => b.type === BlockType.checklist);
        if (checklistBlocks.length === 0 && blocks.length > 5) {
            recommendations.push({
                id: 'add-checklists',
                category: 'content',
                priority: 'low',
                title: 'Consider adding checklists',
                description: 'Checklists can help track completion of requirements',
                actionItems: [
                    'Identify requirements that can be broken into tasks',
                    'Create checklists for complex requirements',
                    'Use checklists for acceptance criteria'
                ],
                estimatedEffort: '10-20 minutes',
                expectedBenefit: 'Better task tracking and completion visibility',
            });
        }

        return recommendations;
    }

    private async assessDocumentRisks(
        blocks: BlockWithRequirements[],
        blockResults: BlockAnalysisResult[]
    ): Promise<RiskAssessment[]> {
        const risks: RiskAssessment[] = [];

        // Check for high number of issues
        const totalIssues = blockResults.reduce((sum, result) => sum + result.issues.length, 0);
        if (totalIssues > blocks.length * 2) {
            risks.push({
                id: 'quality-risk',
                category: 'quality',
                severity: 'medium',
                probability: 75,
                impact: 80,
                description: 'High number of quality issues detected across the document',
                mitigation: 'Review and address identified issues systematically',
                timeline: 'Before next review cycle',
            });
        }

        // Check for missing compliance
        const complianceFailures = blockResults.reduce((sum, result) => 
            sum + result.compliance.filter(c => c.status === 'fail').length, 0
        );
        if (complianceFailures > 0) {
            risks.push({
                id: 'compliance-risk',
                category: 'compliance',
                severity: 'high',
                probability: 90,
                impact: 85,
                description: 'Requirements may not meet industry standards',
                mitigation: 'Address compliance issues and review against standards',
                timeline: 'Immediate attention required',
            });
        }

        return risks;
    }

    private getCacheKey(block: BlockWithRequirements): string {
        return `${block.id}-${JSON.stringify(block.content)}-${block.updatedAt || ''}`;
    }

    clearCache() {
        this.analysisCache.clear();
    }

    clearBlockCache(blockId: string) {
        const keysToDelete = Array.from(this.analysisCache.keys()).filter(key => key.startsWith(blockId));
        keysToDelete.forEach(key => this.analysisCache.delete(key));
    }
}

export const aiAnalysisService = new AIAnalysisService();
