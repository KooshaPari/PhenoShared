// Mock data for development when API is not available

// Mock agents
const agents = [
  {
    id: "claude_agent1",
    name: "Claude Assistant",
    type: "claude",
    status: "online",
    current_task: "Analyzing requirements",
    last_heartbeat: new Date().toISOString(),
  },
  {
    id: "gpt_agent1",
    name: "GPT Assistant",
    type: "gpt",
    status: "online",
    current_task: "Writing code",
    last_heartbeat: new Date().toISOString(),
  },
  {
    id: "gemini_agent1",
    name: "Gemini Assistant",
    type: "gemini",
    status: "online",
    current_task: "Reviewing PR",
    last_heartbeat: new Date().toISOString(),
  },
  {
    id: "claude_agent2",
    name: "Claude Researcher",
    type: "claude",
    status: "offline",
    last_heartbeat: new Date(Date.now() - 3600000).toISOString(),
  },
];

// Mock threads
const threads = [
  {
    id: "thread1",
    title: "Project Planning",
    status: "active",
    participants: ["claude_agent1", "gpt_agent1"],
    created_at: new Date(Date.now() - 86400000).toISOString(),
    updated_at: new Date().toISOString(),
    message_count: 24,
  },
  {
    id: "thread2",
    title: "Code Review",
    status: "active",
    participants: ["gpt_agent1", "gemini_agent1"],
    created_at: new Date(Date.now() - 43200000).toISOString(),
    updated_at: new Date().toISOString(),
    message_count: 18,
  },
  {
    id: "thread3",
    title: "Research Discussion",
    status: "inactive",
    participants: ["claude_agent1", "claude_agent2"],
    created_at: new Date(Date.now() - 172800000).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
    message_count: 32,
  },
];

// Mock projects
const projects = [
  {
    id: "project1",
    name: "MCP Dashboard",
    description: "Building a 3D visualization dashboard",
    status: "active",
    created_at: new Date(Date.now() - 604800000).toISOString(),
    updated_at: new Date().toISOString(),
    team_members: ["claude_agent1", "gpt_agent1", "gemini_agent1"],
  },
  {
    id: "project2",
    name: "Agent Communication Protocol",
    description: "Designing a new communication protocol",
    status: "planning",
    created_at: new Date(Date.now() - 259200000).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
    team_members: ["claude_agent1", "claude_agent2"],
  },
];

// Mock workflows
const workflows = [
  {
    id: "workflow1",
    name: "Dashboard Development",
    status: "in_progress",
    steps: [
      {
        id: "step1",
        name: "Requirements Analysis",
        status: "completed",
        agent_id: "claude_agent1",
      },
      {
        id: "step2",
        name: "UI Design",
        status: "completed",
        agent_id: "gemini_agent1",
      },
      {
        id: "step3",
        name: "Frontend Implementation",
        status: "in_progress",
        agent_id: "gpt_agent1",
      },
      { id: "step4", name: "Backend Integration", status: "pending" },
      { id: "step5", name: "Testing", status: "pending" },
    ],
  },
  {
    id: "workflow2",
    name: "Protocol Design",
    status: "planning",
    steps: [
      {
        id: "step1",
        name: "Research",
        status: "in_progress",
        agent_id: "claude_agent2",
      },
      { id: "step2", name: "Specification", status: "pending" },
      { id: "step3", name: "Implementation", status: "pending" },
      { id: "step4", name: "Documentation", status: "pending" },
    ],
  },
];

// Mock connections
const connections = [
  {
    source: "claude_agent1",
    target: "gpt_agent1",
    strength: 0.8,
    lastActive: Date.now() - 300000,
  },
  {
    source: "gpt_agent1",
    target: "gemini_agent1",
    strength: 0.6,
    lastActive: Date.now() - 600000,
  },
  {
    source: "claude_agent1",
    target: "gemini_agent1",
    strength: 0.4,
    lastActive: Date.now() - 1800000,
  },
  {
    source: "claude_agent1",
    target: "claude_agent2",
    strength: 0.2,
    lastActive: Date.now() - 86400000,
  },
];

// Mock analytics data
const performance = {
  cpu: [
    { timestamp: new Date(Date.now() - 3600000).toISOString(), value: 45 },
    { timestamp: new Date(Date.now() - 3000000).toISOString(), value: 62 },
    { timestamp: new Date(Date.now() - 2400000).toISOString(), value: 58 },
    { timestamp: new Date(Date.now() - 1800000).toISOString(), value: 70 },
    { timestamp: new Date(Date.now() - 1200000).toISOString(), value: 65 },
    { timestamp: new Date(Date.now() - 600000).toISOString(), value: 60 },
    { timestamp: new Date().toISOString(), value: 55 },
  ],
  memory: [
    { timestamp: new Date(Date.now() - 3600000).toISOString(), value: 30 },
    { timestamp: new Date(Date.now() - 3000000).toISOString(), value: 35 },
    { timestamp: new Date(Date.now() - 2400000).toISOString(), value: 40 },
    { timestamp: new Date(Date.now() - 1800000).toISOString(), value: 45 },
    { timestamp: new Date(Date.now() - 1200000).toISOString(), value: 50 },
    { timestamp: new Date(Date.now() - 600000).toISOString(), value: 48 },
    { timestamp: new Date().toISOString(), value: 52 },
  ],
  network: [
    { timestamp: new Date(Date.now() - 3600000).toISOString(), value: 20 },
    { timestamp: new Date(Date.now() - 3000000).toISOString(), value: 25 },
    { timestamp: new Date(Date.now() - 2400000).toISOString(), value: 30 },
    { timestamp: new Date(Date.now() - 1800000).toISOString(), value: 40 },
    { timestamp: new Date(Date.now() - 1200000).toISOString(), value: 35 },
    { timestamp: new Date(Date.now() - 600000).toISOString(), value: 30 },
    { timestamp: new Date().toISOString(), value: 28 },
  ],
};

const agentPerformance = [
  {
    agent_id: "claude_agent1",
    tasks_completed: 24,
    avg_response_time: 1.2,
    success_rate: 0.95,
  },
  {
    agent_id: "gpt_agent1",
    tasks_completed: 18,
    avg_response_time: 0.8,
    success_rate: 0.92,
  },
  {
    agent_id: "gemini_agent1",
    tasks_completed: 15,
    avg_response_time: 1.5,
    success_rate: 0.88,
  },
  {
    agent_id: "claude_agent2",
    tasks_completed: 10,
    avg_response_time: 2.1,
    success_rate: 0.90,
  },
];

const resourceUsage = {
  cpu: 55,
  memory: 52,
  disk: 35,
  network: 28,
};

// Mock settings
const settings = {
  general: {
    theme: "dark",
    language: "en",
    notifications: true,
  },
  connections: {
    redis: {
      host: "localhost",
      port: 6379,
      enabled: true,
    },
    mongodb: {
      uri: "mongodb://localhost:27017/mcp_dashboard",
      enabled: true,
    },
    nats: {
      url: "nats://localhost:4222",
      enabled: true,
    },
  },
  websocket: {
    port: 8080,
    heartbeat_interval: 30000,
  },
};

// Mock user
const currentUser = {
  id: "user1",
  username: "admin",
  email: "admin@example.com",
  role: "admin",
  createdAt: new Date(Date.now() - 2592000000).toISOString(),
};

// Mock activity events
const activity = [
  {
    id: "activity1",
    timestamp: new Date(Date.now() - 300000).toISOString(),
    type: "message",
    source: "claude_agent1",
    target: "gpt_agent1",
    content: "I've completed the requirements analysis.",
  },
  {
    id: "activity2",
    timestamp: new Date(Date.now() - 600000).toISOString(),
    type: "status",
    source: "gpt_agent1",
    content: "Status changed to busy",
  },
  {
    id: "activity3",
    timestamp: new Date(Date.now() - 1200000).toISOString(),
    type: "task",
    source: "gemini_agent1",
    content: "Started working on UI design",
  },
  {
    id: "activity4",
    timestamp: new Date(Date.now() - 1800000).toISOString(),
    type: "system",
    source: "System",
    content: "New workflow created: Dashboard Development",
  },
];

// Export all mock data
export const mockData = {
  agents,
  threads,
  projects,
  workflows,
  connections,
  performance,
  agentPerformance,
  resourceUsage,
  settings,
  currentUser,
  activity,
};
