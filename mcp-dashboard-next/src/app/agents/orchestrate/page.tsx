"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Label } from '../../../components/ui/label';
import { Badge } from '../../../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Switch } from '../../../components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import { Bot, Code, FileText, Play, Plus, Settings, Trash2, Upload } from 'lucide-react';

// Mock data for agent models
const agentModels = [
  { id: 'claude-3-opus', name: 'Claude 3 Opus', provider: 'Anthropic', capabilities: ['reasoning', 'coding', 'research'] },
  { id: 'claude-3-sonnet', name: 'Claude 3 Sonnet', provider: 'Anthropic', capabilities: ['reasoning', 'coding'] },
  { id: 'gpt-4o', name: 'GPT-4o', provider: 'OpenAI', capabilities: ['reasoning', 'coding', 'research'] },
  { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', provider: 'OpenAI', capabilities: ['reasoning', 'coding'] },
  { id: 'llama-3-70b', name: 'Llama 3 70B', provider: 'Meta', capabilities: ['reasoning', 'coding'] },
];

// Mock data for agent tools
const agentTools = [
  { id: 'web-search', name: 'Web Search', description: 'Search the web for information' },
  { id: 'code-interpreter', name: 'Code Interpreter', description: 'Execute code in a sandbox environment' },
  { id: 'file-system', name: 'File System', description: 'Read and write files' },
  { id: 'database', name: 'Database', description: 'Query and manipulate databases' },
  { id: 'api-calls', name: 'API Calls', description: 'Make HTTP requests to external APIs' },
];

interface AgentConfig {
  id: string;
  name: string;
  model: string;
  systemPrompt: string;
  tools: string[];
  memory: boolean;
  contextWindow: number;
}

export default function OrchestrateAgentsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('config');
  const [agents, setAgents] = useState<AgentConfig[]>([]);
  const [newAgent, setNewAgent] = useState<Partial<AgentConfig>>({
    name: '',
    model: '',
    systemPrompt: '',
    tools: [],
    memory: true,
    contextWindow: 100000,
  });
  const [isLaunching, setIsLaunching] = useState(false);

  // Handle new agent input changes
  const handleAgentInputChange = (name: string, value: any) => {
    setNewAgent(prev => ({ ...prev, [name]: value }));
  };

  // Add a new agent
  const addAgent = () => {
    if (newAgent.name && newAgent.model) {
      const agent: AgentConfig = {
        id: `agent-${Date.now()}`,
        name: newAgent.name || '',
        model: newAgent.model || '',
        systemPrompt: newAgent.systemPrompt || '',
        tools: newAgent.tools || [],
        memory: newAgent.memory !== undefined ? newAgent.memory : true,
        contextWindow: newAgent.contextWindow || 100000,
      };
      setAgents(prev => [...prev, agent]);
      setNewAgent({
        name: '',
        model: '',
        systemPrompt: '',
        tools: [],
        memory: true,
        contextWindow: 100000,
      });
    }
  };

  // Remove an agent
  const removeAgent = (id: string) => {
    setAgents(prev => prev.filter(agent => agent.id !== id));
  };

  // Handle tool selection
  const handleToolSelection = (toolId: string) => {
    setNewAgent(prev => {
      const tools = prev.tools || [];
      if (tools.includes(toolId)) {
        return { ...prev, tools: tools.filter(id => id !== toolId) };
      } else {
        return { ...prev, tools: [...tools, toolId] };
      }
    });
  };

  // Launch agents
  const launchAgents = () => {
    setIsLaunching(true);
    
    // Simulate API call delay
    setTimeout(() => {
      console.log('Launching agents:', agents);
      setIsLaunching(false);
      router.push('/agents');
    }, 2000);
  };

  // Get agent model name from ID
  const getAgentModelName = (modelId: string) => {
    const agentModel = agentModels.find(model => model.id === modelId);
    return agentModel ? agentModel.name : modelId;
  };

  // Get tool name from ID
  const getToolName = (toolId: string) => {
    const tool = agentTools.find(tool => tool.id === toolId);
    return tool ? tool.name : toolId;
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-[#7ebab5]">Orchestrate Agents</h1>
        <Button 
          variant="outline" 
          onClick={() => router.push('/agents')}
          className="border-[#7ebab5] text-[#7ebab5] hover:bg-[#7ebab5]/10"
        >
          Cancel
        </Button>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="config">Agent Configuration</TabsTrigger>
          <TabsTrigger value="instructions">Instructions</TabsTrigger>
          <TabsTrigger value="launch">Launch</TabsTrigger>
        </TabsList>
        
        <TabsContent value="config" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Configure Agents</CardTitle>
              <CardDescription>
                Define the agents you want to orchestrate.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <h3 className="text-lg font-medium flex items-center">
                  <Bot className="mr-2 h-5 w-5" />
                  Agents ({agents.length})
                </h3>
                
                {agents.length > 0 ? (
                  <div className="space-y-2">
                    {agents.map((agent) => (
                      <div 
                        key={agent.id} 
                        className="flex items-center justify-between p-3 rounded-md bg-[#1f2022]/50 border border-[#7ebab5]/20"
                      >
                        <div className="flex items-center space-x-3">
                          <Bot className="h-5 w-5 text-[#7ebab5]" />
                          <div>
                            <div className="font-medium">{agent.name}</div>
                            <div className="text-sm text-[#f6f5f5]/70">{getAgentModelName(agent.model)}</div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline" className="bg-[#7ebab5]/10 text-[#7ebab5] border-[#7ebab5]/30">
                            {agent.tools.length} tools
                          </Badge>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => removeAgent(agent.id)}
                            className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-500/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center p-6 border border-dashed border-[#7ebab5]/30 rounded-md">
                    <Bot className="mx-auto h-10 w-10 text-[#7ebab5]/50 mb-2" />
                    <p className="text-[#f6f5f5]/70">No agents added yet.</p>
                    <p className="text-sm text-[#f6f5f5]/50 mt-1">
                      Add agents using the form below.
                    </p>
                  </div>
                )}
                
                <Card className="border-[#7ebab5]/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg">Add Agent</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="agent-name">Agent Name</Label>
                        <Input
                          id="agent-name"
                          placeholder="Enter agent name"
                          value={newAgent.name}
                          onChange={(e) => handleAgentInputChange('name', e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="agent-model">Agent Model</Label>
                        <Select
                          value={newAgent.model}
                          onValueChange={(value) => handleAgentInputChange('model', value)}
                        >
                          <SelectTrigger id="agent-model">
                            <SelectValue placeholder="Select model" />
                          </SelectTrigger>
                          <SelectContent>
                            {agentModels.map((model) => (
                              <SelectItem key={model.id} value={model.id}>
                                {model.name} ({model.provider})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="system-prompt">System Prompt</Label>
                      <Textarea
                        id="system-prompt"
                        placeholder="Enter system prompt for the agent"
                        value={newAgent.systemPrompt}
                        onChange={(e) => handleAgentInputChange('systemPrompt', e.target.value)}
                        rows={4}
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Tools</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {agentTools.map((tool) => (
                          <div 
                            key={tool.id} 
                            className={`flex items-center p-2 rounded-md border cursor-pointer transition-colors ${
                              (newAgent.tools || []).includes(tool.id) 
                                ? 'bg-[#7ebab5]/10 border-[#7ebab5]/30' 
                                : 'bg-[#1f2022]/50 border-[#f6f5f5]/10 hover:border-[#7ebab5]/20'
                            }`}
                            onClick={() => handleToolSelection(tool.id)}
                          >
                            <div className="flex-1">
                              <div className="font-medium text-sm">{tool.name}</div>
                              <div className="text-xs text-[#f6f5f5]/70">{tool.description}</div>
                            </div>
                            <div className="ml-2">
                              <Switch 
                                checked={(newAgent.tools || []).includes(tool.id)}
                                onCheckedChange={() => handleToolSelection(tool.id)}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="memory">Long-term Memory</Label>
                          <Switch
                            id="memory"
                            checked={newAgent.memory}
                            onCheckedChange={(checked) => handleAgentInputChange('memory', checked)}
                          />
                        </div>
                        <p className="text-xs text-[#f6f5f5]/50">
                          Enable agent to remember past interactions
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="context-window">Context Window</Label>
                        <Select
                          value={newAgent.contextWindow?.toString()}
                          onValueChange={(value) => handleAgentInputChange('contextWindow', parseInt(value))}
                        >
                          <SelectTrigger id="context-window">
                            <SelectValue placeholder="Select size" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="8000">8K tokens</SelectItem>
                            <SelectItem value="16000">16K tokens</SelectItem>
                            <SelectItem value="32000">32K tokens</SelectItem>
                            <SelectItem value="100000">100K tokens</SelectItem>
                            <SelectItem value="200000">200K tokens</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    
                    <Button 
                      type="button" 
                      onClick={addAgent}
                      disabled={!newAgent.name || !newAgent.model}
                      className="w-full bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
                    >
                      <Plus className="mr-2 h-4 w-4" /> Add Agent
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button 
                type="button" 
                onClick={() => setActiveTab('instructions')}
                disabled={agents.length === 0}
                className="bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
              >
                Next: Instructions
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        
        <TabsContent value="instructions" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Agent Instructions</CardTitle>
              <CardDescription>
                Provide instructions for your agents.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="instructions">Main Instructions</Label>
                  <Textarea
                    id="instructions"
                    placeholder="Enter detailed instructions for your agents..."
                    rows={8}
                    className="font-mono"
                  />
                  <p className="text-xs text-[#f6f5f5]/50">
                    These instructions will be provided to all agents as their initial task.
                  </p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Button variant="outline" className="w-full border-[#7ebab5]/30 text-[#7ebab5]">
                      <Upload className="mr-2 h-4 w-4" /> Upload Instructions File
                    </Button>
                  </div>
                  <div>
                    <Button variant="outline" className="w-full border-[#7ebab5]/30 text-[#7ebab5]">
                      <Code className="mr-2 h-4 w-4" /> Load Code Repository
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label>Additional Context</Label>
                  <div className="border border-dashed border-[#7ebab5]/30 rounded-md p-4 text-center">
                    <FileText className="mx-auto h-8 w-8 text-[#7ebab5]/50 mb-2" />
                    <p className="text-[#f6f5f5]/70">Drag and drop files here</p>
                    <p className="text-xs text-[#f6f5f5]/50 mt-1">
                      Or click to browse (PDF, TXT, MD, CSV, JSON)
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setActiveTab('config')}
                className="border-[#7ebab5] text-[#7ebab5] hover:bg-[#7ebab5]/10"
              >
                Back to Configuration
              </Button>
              <Button 
                type="button" 
                onClick={() => setActiveTab('launch')}
                className="bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
              >
                Next: Launch
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        
        <TabsContent value="launch" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Launch Agents</CardTitle>
              <CardDescription>
                Review and launch your agent orchestration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Summary</h3>
                
                <div className="rounded-md border border-[#7ebab5]/20 overflow-hidden">
                  <div className="bg-[#1f2022] p-3 border-b border-[#7ebab5]/20">
                    <h4 className="font-medium text-[#7ebab5]">Agents ({agents.length})</h4>
                  </div>
                  <div className="p-3 space-y-2">
                    {agents.map((agent) => (
                      <div key={agent.id} className="flex items-center justify-between">
                        <div className="flex items-center">
                          <Bot className="h-4 w-4 mr-2 text-[#7ebab5]" />
                          <span>{agent.name}</span>
                        </div>
                        <Badge variant="outline" className="bg-[#1f2022]/50">
                          {getAgentModelName(agent.model)}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="rounded-md border border-[#7ebab5]/20 overflow-hidden">
                  <div className="bg-[#1f2022] p-3 border-b border-[#7ebab5]/20">
                    <h4 className="font-medium text-[#7ebab5]">Tools</h4>
                  </div>
                  <div className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {Array.from(new Set(agents.flatMap(agent => agent.tools))).map((toolId) => (
                        <Badge key={toolId} variant="secondary">
                          {getToolName(toolId)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
                
                <div className="rounded-md border border-[#7ebab5]/20 overflow-hidden">
                  <div className="bg-[#1f2022] p-3 border-b border-[#7ebab5]/20">
                    <h4 className="font-medium text-[#7ebab5]">Advanced Settings</h4>
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Settings className="h-4 w-4 mr-2 text-[#7ebab5]" />
                        <span>Execution Mode</span>
                      </div>
                      <Select defaultValue="parallel">
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="parallel">Parallel</SelectItem>
                          <SelectItem value="sequential">Sequential</SelectItem>
                          <SelectItem value="hybrid">Hybrid</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Settings className="h-4 w-4 mr-2 text-[#7ebab5]" />
                        <span>Communication Mode</span>
                      </div>
                      <Select defaultValue="full">
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="full">Full Access</SelectItem>
                          <SelectItem value="limited">Limited</SelectItem>
                          <SelectItem value="none">None</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Settings className="h-4 w-4 mr-2 text-[#7ebab5]" />
                        <span>Monitoring Level</span>
                      </div>
                      <Select defaultValue="detailed">
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="detailed">Detailed</SelectItem>
                          <SelectItem value="standard">Standard</SelectItem>
                          <SelectItem value="minimal">Minimal</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setActiveTab('instructions')}
                className="border-[#7ebab5] text-[#7ebab5] hover:bg-[#7ebab5]/10"
              >
                Back to Instructions
              </Button>
              <Button 
                type="button" 
                onClick={launchAgents}
                disabled={isLaunching || agents.length === 0}
                className="bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
              >
                <Play className="mr-2 h-4 w-4" /> {isLaunching ? 'Launching...' : 'Launch Agents'}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
