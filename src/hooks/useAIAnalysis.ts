import { useCallback, useEffect, useState } from 'react';

import { BlockWithRequirements } from '@/components/custom/BlockCanvas/types';
import { 
    aiAnalysisService, 
    AIAnalysisConfig, 
    BlockAnalysisResult, 
    DocumentAnalysisResult 
} from '@/lib/services/aiAnalysisService';

interface UseAIAnalysisOptions {
    realTimeAnalysis?: boolean;
    analysisDepth?: 'basic' | 'standard' | 'comprehensive';
    enabledStandards?: string[];
    autoSuggestions?: boolean;
    confidenceThreshold?: number;
    debounceMs?: number;
}

interface UseAIAnalysisReturn {
    // Analysis Results
    documentAnalysis: DocumentAnalysisResult | null;
    blockAnalyses: Map<string, BlockAnalysisResult>;
    
    // Analysis State
    isAnalyzing: boolean;
    lastAnalyzed: Date | null;
    analysisProgress: number;
    
    // Analysis Actions
    analyzeDocument: () => Promise<void>;
    analyzeBlock: (block: BlockWithRequirements) => Promise<BlockAnalysisResult>;
    refreshAnalysis: () => Promise<void>;
    clearAnalysis: () => void;
    
    // Configuration
    updateConfig: (config: Partial<AIAnalysisConfig>) => void;
    getConfig: () => AIAnalysisConfig;
    
    // Real-time Analysis
    enableRealTimeAnalysis: (enabled: boolean) => void;
    isRealTimeEnabled: boolean;
    
    // Analysis Metrics
    overallScore: number;
    qualityTrends: QualityTrend[];
    analysisHistory: AnalysisHistoryEntry[];
}

interface QualityTrend {
    timestamp: Date;
    score: number;
    blockCount: number;
    issueCount: number;
}

interface AnalysisHistoryEntry {
    id: string;
    timestamp: Date;
    type: 'document' | 'block';
    targetId: string;
    score: number;
    issuesFound: number;
    suggestionsGenerated: number;
}

export function useAIAnalysis(
    blocks: BlockWithRequirements[],
    documentId: string,
    options: UseAIAnalysisOptions = {}
): UseAIAnalysisReturn {
    const {
        realTimeAnalysis = true,
        analysisDepth = 'standard',
        enabledStandards = ['EARS', 'INCOSE', 'IEEE830'],
        autoSuggestions = true,
        confidenceThreshold = 70,
        debounceMs = 1000,
    } = options;

    // State
    const [documentAnalysis, setDocumentAnalysis] = useState<DocumentAnalysisResult | null>(null);
    const [blockAnalyses, setBlockAnalyses] = useState<Map<string, BlockAnalysisResult>>(new Map());
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [lastAnalyzed, setLastAnalyzed] = useState<Date | null>(null);
    const [analysisProgress, setAnalysisProgress] = useState(0);
    const [isRealTimeEnabled, setIsRealTimeEnabled] = useState(realTimeAnalysis);
    const [qualityTrends, setQualityTrends] = useState<QualityTrend[]>([]);
    const [analysisHistory, setAnalysisHistory] = useState<AnalysisHistoryEntry[]>([]);
    const [overallScore, setOverallScore] = useState(0);

    // Initialize AI analysis service configuration
    useEffect(() => {
        aiAnalysisService.setConfig({
            realTimeAnalysis: isRealTimeEnabled,
            analysisDepth,
            enabledStandards,
            autoSuggestions,
            confidenceThreshold,
        });
    }, [isRealTimeEnabled, analysisDepth, enabledStandards, autoSuggestions, confidenceThreshold]);

    // Real-time analysis effect
    useEffect(() => {
        if (!isRealTimeEnabled || blocks.length === 0) return;

        const debounceTimer = setTimeout(() => {
            analyzeDocument();
        }, debounceMs);

        return () => clearTimeout(debounceTimer);
    }, [blocks, isRealTimeEnabled, debounceMs]);

    // Analyze entire document
    const analyzeDocument = useCallback(async () => {
        if (blocks.length === 0) return;

        setIsAnalyzing(true);
        setAnalysisProgress(0);

        try {
            // Simulate progress updates
            const progressInterval = setInterval(() => {
                setAnalysisProgress(prev => Math.min(prev + 10, 90));
            }, 200);

            const result = await aiAnalysisService.analyzeDocument(blocks, documentId);
            
            clearInterval(progressInterval);
            setAnalysisProgress(100);

            setDocumentAnalysis(result);
            setOverallScore(result.overallScore);

            // Update block analyses map
            const newBlockAnalyses = new Map<string, BlockAnalysisResult>();
            result.blockResults.forEach(blockResult => {
                newBlockAnalyses.set(blockResult.blockId, blockResult);
            });
            setBlockAnalyses(newBlockAnalyses);

            // Update quality trends
            const newTrend: QualityTrend = {
                timestamp: new Date(),
                score: result.overallScore,
                blockCount: blocks.length,
                issueCount: result.blockResults.reduce((sum, br) => sum + br.issues.length, 0),
            };
            setQualityTrends(prev => [...prev.slice(-9), newTrend]);

            // Add to analysis history
            const historyEntry: AnalysisHistoryEntry = {
                id: `analysis-${Date.now()}`,
                timestamp: new Date(),
                type: 'document',
                targetId: documentId,
                score: result.overallScore,
                issuesFound: result.blockResults.reduce((sum, br) => sum + br.issues.length, 0),
                suggestionsGenerated: result.blockResults.reduce((sum, br) => sum + br.suggestions.length, 0),
            };
            setAnalysisHistory(prev => [...prev.slice(-19), historyEntry]);

            setLastAnalyzed(new Date());
        } catch (error) {
            console.error('Document analysis failed:', error);
        } finally {
            setIsAnalyzing(false);
            setAnalysisProgress(0);
        }
    }, [blocks, documentId]);

    // Analyze single block
    const analyzeBlock = useCallback(async (block: BlockWithRequirements): Promise<BlockAnalysisResult> => {
        try {
            const result = await aiAnalysisService.analyzeBlock(block);
            
            // Update block analyses map
            setBlockAnalyses(prev => new Map(prev).set(block.id, result));

            // Add to analysis history
            const historyEntry: AnalysisHistoryEntry = {
                id: `block-analysis-${Date.now()}`,
                timestamp: new Date(),
                type: 'block',
                targetId: block.id,
                score: result.qualityScore,
                issuesFound: result.issues.length,
                suggestionsGenerated: result.suggestions.length,
            };
            setAnalysisHistory(prev => [...prev.slice(-19), historyEntry]);

            return result;
        } catch (error) {
            console.error('Block analysis failed:', error);
            throw error;
        }
    }, []);

    // Refresh analysis
    const refreshAnalysis = useCallback(async () => {
        aiAnalysisService.clearCache();
        await analyzeDocument();
    }, [analyzeDocument]);

    // Clear analysis
    const clearAnalysis = useCallback(() => {
        setDocumentAnalysis(null);
        setBlockAnalyses(new Map());
        setOverallScore(0);
        setLastAnalyzed(null);
        aiAnalysisService.clearCache();
    }, []);

    // Update configuration
    const updateConfig = useCallback((config: Partial<AIAnalysisConfig>) => {
        aiAnalysisService.setConfig(config);
    }, []);

    // Get current configuration
    const getConfig = useCallback((): AIAnalysisConfig => {
        return {
            realTimeAnalysis: isRealTimeEnabled,
            analysisDepth,
            enabledStandards,
            autoSuggestions,
            confidenceThreshold,
        };
    }, [isRealTimeEnabled, analysisDepth, enabledStandards, autoSuggestions, confidenceThreshold]);

    // Enable/disable real-time analysis
    const enableRealTimeAnalysis = useCallback((enabled: boolean) => {
        setIsRealTimeEnabled(enabled);
        if (enabled && blocks.length > 0) {
            analyzeDocument();
        }
    }, [blocks.length, analyzeDocument]);

    return {
        // Analysis Results
        documentAnalysis,
        blockAnalyses,
        
        // Analysis State
        isAnalyzing,
        lastAnalyzed,
        analysisProgress,
        
        // Analysis Actions
        analyzeDocument,
        analyzeBlock,
        refreshAnalysis,
        clearAnalysis,
        
        // Configuration
        updateConfig,
        getConfig,
        
        // Real-time Analysis
        enableRealTimeAnalysis,
        isRealTimeEnabled,
        
        // Analysis Metrics
        overallScore,
        qualityTrends,
        analysisHistory,
    };
}

// Hook for block-specific analysis
export function useBlockAnalysis(block: BlockWithRequirements) {
    const [analysis, setAnalysis] = useState<BlockAnalysisResult | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const analyzeBlock = useCallback(async () => {
        setIsAnalyzing(true);
        try {
            const result = await aiAnalysisService.analyzeBlock(block);
            setAnalysis(result);
        } catch (error) {
            console.error('Block analysis failed:', error);
        } finally {
            setIsAnalyzing(false);
        }
    }, [block]);

    // Real-time analysis with debouncing
    useEffect(() => {
        const timer = setTimeout(() => {
            analyzeBlock();
        }, 500);

        return () => clearTimeout(timer);
    }, [block.content, analyzeBlock]);

    return {
        analysis,
        isAnalyzing,
        analyzeBlock,
    };
}

// Hook for analysis statistics
export function useAnalysisStats(documentAnalysis: DocumentAnalysisResult | null) {
    const stats = {
        totalBlocks: documentAnalysis?.blockResults.length || 0,
        totalIssues: documentAnalysis?.blockResults.reduce((sum, br) => sum + br.issues.length, 0) || 0,
        totalSuggestions: documentAnalysis?.blockResults.reduce((sum, br) => sum + br.suggestions.length, 0) || 0,
        averageScore: documentAnalysis?.overallScore || 0,
        complianceRate: documentAnalysis ? 
            documentAnalysis.blockResults.reduce((sum, br) => 
                sum + br.compliance.filter(c => c.status === 'pass').length, 0
            ) / Math.max(1, documentAnalysis.blockResults.reduce((sum, br) => sum + br.compliance.length, 0)) * 100 : 0,
        criticalIssues: documentAnalysis?.blockResults.reduce((sum, br) => 
            sum + br.issues.filter(i => i.severity === 'error').length, 0) || 0,
        qualityDistribution: {
            excellent: documentAnalysis?.blockResults.filter(br => br.qualityScore >= 90).length || 0,
            good: documentAnalysis?.blockResults.filter(br => br.qualityScore >= 70 && br.qualityScore < 90).length || 0,
            fair: documentAnalysis?.blockResults.filter(br => br.qualityScore >= 50 && br.qualityScore < 70).length || 0,
            poor: documentAnalysis?.blockResults.filter(br => br.qualityScore < 50).length || 0,
        },
    };

    return stats;
}
