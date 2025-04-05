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
import { Plus, Trash2, Users, Bot, Briefcase, Calendar, ArrowRight } from 'lucide-react';

// Mock data for agent types
const agentTypes = [
  { id: 'researcher', name: 'Researcher', description: 'Specializes in gathering and analyzing information' },
  { id: 'developer', name: 'Developer', description: 'Focuses on writing and reviewing code' },
  { id: 'designer', name: 'Designer', description: 'Creates visual designs and user experiences' },
  { id: 'writer', name: 'Writer', description: 'Produces written content and documentation' },
  { id: 'qa', name: 'QA Engineer', description: 'Tests and ensures quality of deliverables' },
  { id: 'pm', name: 'Project Manager', description: 'Coordinates tasks and manages project timeline' },
];

// Mock data for agent models
const agentModels = [
  { id: 'claude-3-opus', name: 'Claude 3 Opus', provider: 'Anthropic', capabilities: ['reasoning', 'coding', 'research'] },
  { id: 'claude-3-sonnet', name: 'Claude 3 Sonnet', provider: 'Anthropic', capabilities: ['reasoning', 'coding'] },
  { id: 'gpt-4o', name: 'GPT-4o', provider: 'OpenAI', capabilities: ['reasoning', 'coding', 'research'] },
  { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', provider: 'OpenAI', capabilities: ['reasoning', 'coding'] },
  { id: 'llama-3-70b', name: 'Llama 3 70B', provider: 'Meta', capabilities: ['reasoning', 'coding'] },
];

interface TeamMember {
  id: string;
  name: string;
  role: string;
  type: string;
  model: string;
}

interface ProjectFormData {
  name: string;
  description: string;
  goal: string;
  deadline: string;
  teamMembers: TeamMember[];
  autoGenerateTeam: boolean;
  teamSize: number;
}

export default function CreateProjectPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('details');
  const [formData, setFormData] = useState<ProjectFormData>({
    name: '',
    description: '',
    goal: '',
    deadline: '',
    teamMembers: [],
    autoGenerateTeam: true,
    teamSize: 3,
  });
  const [newMember, setNewMember] = useState<Partial<TeamMember>>({
    name: '',
    role: '',
    type: '',
    model: '',
  });
  const [isGeneratingTeam, setIsGeneratingTeam] = useState(false);

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Handle new team member input changes
  const handleMemberInputChange = (name: string, value: string) => {
    setNewMember(prev => ({ ...prev, [name]: value }));
  };

  // Add a new team member
  const addTeamMember = () => {
    if (newMember.name && newMember.role && newMember.type && newMember.model) {
      const member = {
        id: `member-${Date.now()}`,
        name: newMember.name,
        role: newMember.role,
        type: newMember.type,
        model: newMember.model,
      };
      setFormData(prev => ({
        ...prev,
        teamMembers: [...prev.teamMembers, member],
      }));
      setNewMember({
        name: '',
        role: '',
        type: '',
        model: '',
      });
    }
  };

  // Remove a team member
  const removeTeamMember = (id: string) => {
    setFormData(prev => ({
      ...prev,
      teamMembers: prev.teamMembers.filter(member => member.id !== id),
    }));
  };

  // Auto-generate team based on project details
  const generateTeam = () => {
    setIsGeneratingTeam(true);
    
    // Simulate API call delay
    setTimeout(() => {
      // Generate team based on project details
      const generatedTeam: TeamMember[] = [
        {
          id: `member-${Date.now()}-1`,
          name: 'Research Agent',
          role: 'Lead Researcher',
          type: 'researcher',
          model: 'claude-3-opus',
        },
        {
          id: `member-${Date.now()}-2`,
          name: 'Dev Agent',
          role: 'Senior Developer',
          type: 'developer',
          model: 'gpt-4o',
        },
        {
          id: `member-${Date.now()}-3`,
          name: 'QA Agent',
          role: 'Quality Assurance',
          type: 'qa',
          model: 'claude-3-sonnet',
        },
      ];
      
      setFormData(prev => ({
        ...prev,
        teamMembers: generatedTeam,
      }));
      
      setIsGeneratingTeam(false);
    }, 1500);
  };

  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // In a real app, we would send the data to the API
    console.log('Creating project:', formData);
    
    // Redirect to the projects page
    router.push('/projects');
  };

  // Get agent type name from ID
  const getAgentTypeName = (typeId: string) => {
    const agentType = agentTypes.find(type => type.id === typeId);
    return agentType ? agentType.name : typeId;
  };

  // Get agent model name from ID
  const getAgentModelName = (modelId: string) => {
    const agentModel = agentModels.find(model => model.id === modelId);
    return agentModel ? agentModel.name : modelId;
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-[#7ebab5]">Create New Project</h1>
        <Button 
          variant="outline" 
          onClick={() => router.push('/projects')}
          className="border-[#7ebab5] text-[#7ebab5] hover:bg-[#7ebab5]/10"
        >
          Cancel
        </Button>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="details">Project Details</TabsTrigger>
          <TabsTrigger value="team">Team Configuration</TabsTrigger>
        </TabsList>
        
        <form onSubmit={handleSubmit}>
          <TabsContent value="details" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Project Information</CardTitle>
                <CardDescription>
                  Enter the basic details about your project.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Project Name</Label>
                  <Input
                    id="name"
                    name="name"
                    placeholder="Enter project name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    name="description"
                    placeholder="Describe the project"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={4}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="goal">Project Goal</Label>
                  <Textarea
                    id="goal"
                    name="goal"
                    placeholder="What is the main goal of this project?"
                    value={formData.goal}
                    onChange={handleInputChange}
                    rows={2}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="deadline">Deadline</Label>
                  <Input
                    id="deadline"
                    name="deadline"
                    type="date"
                    value={formData.deadline}
                    onChange={handleInputChange}
                  />
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button 
                  type="button" 
                  variant="outline"
                  className="border-[#7ebab5] text-[#7ebab5] hover:bg-[#7ebab5]/10"
                >
                  Save as Draft
                </Button>
                <Button 
                  type="button" 
                  onClick={() => setActiveTab('team')}
                  className="bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
                >
                  Next: Team Configuration <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
          
          <TabsContent value="team" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Team Configuration</CardTitle>
                <CardDescription>
                  Configure the team of agents that will work on this project.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="auto-generate"
                    checked={formData.autoGenerateTeam}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, autoGenerateTeam: checked }))}
                  />
                  <Label htmlFor="auto-generate">Auto-generate team based on project details</Label>
                </div>
                
                {formData.autoGenerateTeam && (
                  <div className="space-y-4">
                    <div className="flex items-center space-x-4">
                      <Label htmlFor="team-size">Team Size:</Label>
                      <Select
                        value={formData.teamSize.toString()}
                        onValueChange={(value) => setFormData(prev => ({ ...prev, teamSize: parseInt(value) }))}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder="Select size" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 Agent</SelectItem>
                          <SelectItem value="2">2 Agents</SelectItem>
                          <SelectItem value="3">3 Agents</SelectItem>
                          <SelectItem value="5">5 Agents</SelectItem>
                          <SelectItem value="8">8 Agents</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      <Button 
                        type="button" 
                        onClick={generateTeam}
                        disabled={isGeneratingTeam}
                        className="bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
                      >
                        {isGeneratingTeam ? 'Generating...' : 'Generate Team'}
                      </Button>
                    </div>
                  </div>
                )}
                
                <div className="space-y-4">
                  <h3 className="text-lg font-medium flex items-center">
                    <Users className="mr-2 h-5 w-5" />
                    Team Members ({formData.teamMembers.length})
                  </h3>
                  
                  {formData.teamMembers.length > 0 ? (
                    <div className="space-y-2">
                      {formData.teamMembers.map((member) => (
                        <div 
                          key={member.id} 
                          className="flex items-center justify-between p-3 rounded-md bg-[#1f2022]/50 border border-[#7ebab5]/20"
                        >
                          <div className="flex items-center space-x-3">
                            <Bot className="h-5 w-5 text-[#7ebab5]" />
                            <div>
                              <div className="font-medium">{member.name}</div>
                              <div className="text-sm text-[#f6f5f5]/70">{member.role}</div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge variant="outline" className="bg-[#7ebab5]/10 text-[#7ebab5] border-[#7ebab5]/30">
                              {getAgentTypeName(member.type)}
                            </Badge>
                            <Badge variant="outline" className="bg-[#1f2022]/50 text-[#f6f5f5]/70 border-[#f6f5f5]/20">
                              {getAgentModelName(member.model)}
                            </Badge>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={() => removeTeamMember(member.id)}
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
                      <Users className="mx-auto h-10 w-10 text-[#7ebab5]/50 mb-2" />
                      <p className="text-[#f6f5f5]/70">No team members added yet.</p>
                      <p className="text-sm text-[#f6f5f5]/50 mt-1">
                        {formData.autoGenerateTeam 
                          ? "Click 'Generate Team' to automatically create a team based on your project details." 
                          : "Add team members manually using the form below."}
                      </p>
                    </div>
                  )}
                  
                  {!formData.autoGenerateTeam && (
                    <Card className="border-[#7ebab5]/20">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-lg">Add Team Member</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="member-name">Agent Name</Label>
                            <Input
                              id="member-name"
                              placeholder="Enter agent name"
                              value={newMember.name}
                              onChange={(e) => handleMemberInputChange('name', e.target.value)}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="member-role">Role</Label>
                            <Input
                              id="member-role"
                              placeholder="Enter agent role"
                              value={newMember.role}
                              onChange={(e) => handleMemberInputChange('role', e.target.value)}
                            />
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="member-type">Agent Type</Label>
                            <Select
                              value={newMember.type}
                              onValueChange={(value) => handleMemberInputChange('type', value)}
                            >
                              <SelectTrigger id="member-type">
                                <SelectValue placeholder="Select type" />
                              </SelectTrigger>
                              <SelectContent>
                                {agentTypes.map((type) => (
                                  <SelectItem key={type.id} value={type.id}>
                                    {type.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="member-model">Agent Model</Label>
                            <Select
                              value={newMember.model}
                              onValueChange={(value) => handleMemberInputChange('model', value)}
                            >
                              <SelectTrigger id="member-model">
                                <SelectValue placeholder="Select model" />
                              </SelectTrigger>
                              <SelectContent>
                                {agentModels.map((model) => (
                                  <SelectItem key={model.id} value={model.id}>
                                    {model.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        
                        <Button 
                          type="button" 
                          onClick={addTeamMember}
                          disabled={!newMember.name || !newMember.role || !newMember.type || !newMember.model}
                          className="w-full bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
                        >
                          <Plus className="mr-2 h-4 w-4" /> Add Team Member
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setActiveTab('details')}
                  className="border-[#7ebab5] text-[#7ebab5] hover:bg-[#7ebab5]/10"
                >
                  Back to Details
                </Button>
                <Button 
                  type="submit"
                  disabled={!formData.name || !formData.description || formData.teamMembers.length === 0}
                  className="bg-[#7ebab5] text-[#1f2022] hover:bg-[#7ebab5]/90"
                >
                  <Briefcase className="mr-2 h-4 w-4" /> Create Project
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
        </form>
      </Tabs>
    </div>
  );
}
