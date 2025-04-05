"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"; // Use path alias
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"; // Use path alias
// import { Slider } from "@/components/ui/slider"; // Comment out missing component import
import { Input } from "@/components/ui/input"; // Use path alias
import { Button } from "@/components/ui/button"; // Use path alias
import { Loader2, Calculator, Info } from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/utils";

// Define types for our models and projections
interface ModelInfo {
  id: string;
  name: string;
  inputPrice: number;
  outputPrice: number;
  cacheWritesPrice?: number;
  cacheReadsPrice?: number;
  contextWindow: number;
  maxTokens: number;
  supportsPromptCache: boolean;
}

interface CostProjection {
  projectedCost: number;
  breakdown?: {
    inputCost: number;
    outputCost: number;
    cacheWritesCost: number;
    cacheReadsCost: number;
  };
}

interface CostProjectorProps {
  initialModelId?: string;
}

const CostProjector: React.FC<CostProjectorProps> = ({ initialModelId }) => {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>(initialModelId || "");
  const [selectedModel, setSelectedModel] = useState<ModelInfo | null>(null);
  
  const [estimatedTokensIn, setEstimatedTokensIn] = useState<number>(1000);
  const [estimatedTokensOut, setEstimatedTokensOut] = useState<number>(500);
  const [estimatedCacheWrites, setEstimatedCacheWrites] = useState<number>(0);
  const [estimatedCacheReads, setEstimatedCacheReads] = useState<number>(0);
  
  const [projection, setProjection] = useState<CostProjection | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingModels, setIsLoadingModels] = useState<boolean>(true);
  
  // Fetch available models
  useEffect(() => {
    const fetchModels = async () => {
      setIsLoadingModels(true);
      
      try {
        // In a real implementation, you would fetch this from an API
        // For now, we'll use mock data
        const mockModels: ModelInfo[] = [
          {
            id: "claude-3-5-sonnet-20241022",
            name: "Claude 3.5 Sonnet",
            inputPrice: 3.0,
            outputPrice: 15.0,
            cacheWritesPrice: 3.75,
            cacheReadsPrice: 0.3,
            contextWindow: 200000,
            maxTokens: 8192,
            supportsPromptCache: true,
          },
          {
            id: "claude-3-opus-20240229",
            name: "Claude 3 Opus",
            inputPrice: 15.0,
            outputPrice: 75.0,
            cacheWritesPrice: 18.75,
            cacheReadsPrice: 1.5,
            contextWindow: 200000,
            maxTokens: 4096,
            supportsPromptCache: true,
          },
          {
            id: "claude-3-haiku-20240307",
            name: "Claude 3 Haiku",
            inputPrice: 0.25,
            outputPrice: 1.25,
            cacheWritesPrice: 0.3,
            cacheReadsPrice: 0.03,
            contextWindow: 200000,
            maxTokens: 4096,
            supportsPromptCache: true,
          },
          {
            id: "gpt-4o",
            name: "GPT-4o",
            inputPrice: 5.0,
            outputPrice: 15.0,
            contextWindow: 128000,
            maxTokens: 4096,
            supportsPromptCache: false,
          },
          {
            id: "gpt-3.5-turbo",
            name: "GPT-3.5 Turbo",
            inputPrice: 0.5,
            outputPrice: 1.5,
            contextWindow: 16000,
            maxTokens: 4096,
            supportsPromptCache: false,
          },
          {
            id: "gemini-1.5-pro",
            name: "Gemini 1.5 Pro",
            inputPrice: 3.5,
            outputPrice: 10.0,
            contextWindow: 1000000,
            maxTokens: 8192,
            supportsPromptCache: false,
          },
        ];
        
        setModels(mockModels);
        
        // Set initial selected model if provided
        if (initialModelId) {
          const model = mockModels.find(m => m.id === initialModelId) || null;
          setSelectedModel(model);
        }
      } catch (error) {
        console.error("Error fetching models:", error);
      } finally {
        setIsLoadingModels(false);
      }
    };
    
    fetchModels();
  }, [initialModelId]);
  
  // Update selected model when selectedModelId changes
  useEffect(() => {
    const model = models.find(m => m.id === selectedModelId) || null;
    setSelectedModel(model);
    
    // Reset cache values if model doesn't support prompt cache
    if (model && !model.supportsPromptCache) {
      setEstimatedCacheWrites(0);
      setEstimatedCacheReads(0);
    }
  }, [selectedModelId, models]);
  
  // Calculate projection locally
  const calculateProjection = () => {
    if (!selectedModel) return null;
    
    const inputCost = ((selectedModel.inputPrice || 0) / 1_000_000) * estimatedTokensIn;
    const outputCost = ((selectedModel.outputPrice || 0) / 1_000_000) * estimatedTokensOut;
    const cacheWritesCost = ((selectedModel.cacheWritesPrice || 0) / 1_000_000) * estimatedCacheWrites;
    const cacheReadsCost = ((selectedModel.cacheReadsPrice || 0) / 1_000_000) * estimatedCacheReads;
    
    const projectedCost = inputCost + outputCost + cacheWritesCost + cacheReadsCost;
    
    return {
      projectedCost,
      breakdown: {
        inputCost,
        outputCost,
        cacheWritesCost,
        cacheReadsCost,
      },
    };
  };
  
  // Fetch projection from API
  const fetchProjection = async () => {
    if (!selectedModelId) return;
    
    setIsLoading(true);
    
    try {
      // Build query params
      const params = new URLSearchParams({
        modelId: selectedModelId,
        estimatedTokensIn: estimatedTokensIn.toString(),
        estimatedTokensOut: estimatedTokensOut.toString(),
      });
      
      if (selectedModel?.supportsPromptCache) {
        params.append("estimatedCacheWrites", estimatedCacheWrites.toString());
        params.append("estimatedCacheReads", estimatedCacheReads.toString());
      }
      
      const response = await fetch(`/api/metrics/cost-projection?${params.toString()}`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch cost projection");
      }
      
      const data = await response.json();
      setProjection(data);
    } catch (error) {
      console.error("Error fetching projection:", error);
      
      // Fallback to local calculation
      const localProjection = calculateProjection();
      setProjection(localProjection);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProjection();
  };
  
  // Loading state for models
  if (isLoadingModels) {
    return (
      <Card className="bg-[#2d3748] border-[#7ebab5]/20">
        <CardHeader>
          <CardTitle className="text-[#7ebab5]">Cost Projector</CardTitle>
          <CardDescription className="text-[#f6f5f5]/70">
            Loading models...
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-[#7ebab5]" />
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="bg-[#2d3748] border-[#7ebab5]/20">
      <CardHeader>
        <CardTitle className="text-[#7ebab5] flex items-center">
          <Calculator className="mr-2 h-5 w-5" />
          Cost Projector
        </CardTitle>
        <CardDescription className="text-[#f6f5f5]/70">
          Estimate API costs for your tasks
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#f6f5f5] mb-1">
                Model
              </label>
              <Select value={selectedModelId} onValueChange={setSelectedModelId}>
                <SelectTrigger className="w-full bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]">
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent className="bg-[#2d3748] border-[#7ebab5]/20 text-[#f6f5f5]">
                  {models.map((model) => (
                    <SelectItem key={model.id} value={model.id}>
                      {model.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              {selectedModel && (
                <div className="mt-2 text-xs text-[#f6f5f5]/70 space-y-1">
                  <div>Input: ${selectedModel.inputPrice.toFixed(2)} per million tokens</div>
                  <div>Output: ${selectedModel.outputPrice.toFixed(2)} per million tokens</div>
                  {selectedModel.supportsPromptCache && (
                    <>
                      <div>Cache Writes: ${selectedModel.cacheWritesPrice?.toFixed(2)} per million tokens</div>
                      <div>Cache Reads: ${selectedModel.cacheReadsPrice?.toFixed(2)} per million tokens</div>
                    </>
                  )}
                </div>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-[#f6f5f5] mb-1">
                Input Tokens: {formatNumber(estimatedTokensIn)}
              </label>
              {/* Comment out Slider usage */}
              {/* <Slider
                value={[estimatedTokensIn]}
                min={0}
                max={100000}
                step={100}
                onValueChange={(value: number[]) => setEstimatedTokensIn(value[0])} // Add type
                className="my-2"
              /> */}
              <Input
                type="number"
                value={estimatedTokensIn}
                onChange={(e) => setEstimatedTokensIn(parseInt(e.target.value) || 0)}
                className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-[#f6f5f5] mb-1">
                Output Tokens: {formatNumber(estimatedTokensOut)}
              </label>
              {/* Comment out Slider usage */}
              {/* <Slider
                value={[estimatedTokensOut]}
                min={0}
                max={50000}
                step={100}
                onValueChange={(value: number[]) => setEstimatedTokensOut(value[0])} // Add type
                className="my-2"
              /> */}
              <Input
                type="number"
                value={estimatedTokensOut}
                onChange={(e) => setEstimatedTokensOut(parseInt(e.target.value) || 0)}
                className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
              />
            </div>
            
            {selectedModel?.supportsPromptCache && (
              <>
                <div>
                  <label className="block text-sm font-medium text-[#f6f5f5] mb-1">
                    Cache Writes: {formatNumber(estimatedCacheWrites)}
                  </label>
                  {/* Comment out Slider usage */}
                  {/* <Slider
                    value={[estimatedCacheWrites]}
                    min={0}
                    max={50000}
                    step={100}
                    onValueChange={(value: number[]) => setEstimatedCacheWrites(value[0])} // Add type
                    className="my-2"
                  /> */}
                  <Input
                    type="number"
                    value={estimatedCacheWrites}
                    onChange={(e) => setEstimatedCacheWrites(parseInt(e.target.value) || 0)}
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-[#f6f5f5] mb-1">
                    Cache Reads: {formatNumber(estimatedCacheReads)}
                  </label>
                  {/* Comment out Slider usage */}
                  {/* <Slider
                    value={[estimatedCacheReads]}
                    min={0}
                    max={50000}
                    step={100}
                    onValueChange={(value: number[]) => setEstimatedCacheReads(value[0])} // Add type
                    className="my-2"
                  /> */}
                  <Input
                    type="number"
                    value={estimatedCacheReads}
                    onChange={(e) => setEstimatedCacheReads(parseInt(e.target.value) || 0)}
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
              </>
            )}
          </div>
          
          <Button
            type="submit"
            className="w-full bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]"
            disabled={isLoading || !selectedModelId}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Calculating...
              </>
            ) : (
              "Calculate Projected Cost"
            )}
          </Button>
        </form>
        
        {projection && (
          <div className="mt-6 p-4 bg-[#1f2022] rounded-lg border border-[#7ebab5]/20">
            <h3 className="text-lg font-medium text-[#7ebab5] mb-2">Projected Cost</h3>
            <div className="text-3xl font-bold text-[#7ebab5] mb-4">
              {formatCurrency(projection.projectedCost)}
            </div>
            
            {projection.breakdown && (
              <div className="space-y-2 text-sm text-[#f6f5f5]/70">
                <div className="flex justify-between">
                  <span>Input Cost:</span>
                  <span>{formatCurrency(projection.breakdown.inputCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Output Cost:</span>
                  <span>{formatCurrency(projection.breakdown.outputCost)}</span>
                </div>
                {selectedModel?.supportsPromptCache && (
                  <>
                    <div className="flex justify-between">
                      <span>Cache Writes Cost:</span>
                      <span>{formatCurrency(projection.breakdown.cacheWritesCost)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Cache Reads Cost:</span>
                      <span>{formatCurrency(projection.breakdown.cacheReadsCost)}</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="border-t border-[#7ebab5]/10 pt-4">
        <div className="flex items-start text-xs text-[#f6f5f5]/70">
          <Info className="h-4 w-4 mr-2 mt-0.5 text-[#7ebab5]" />
          <p>
            This tool provides estimates based on token counts and current pricing. 
            Actual costs may vary based on specific API usage patterns and any 
            pricing changes from providers.
          </p>
        </div>
      </CardFooter>
    </Card>
  );
};

export default CostProjector;
