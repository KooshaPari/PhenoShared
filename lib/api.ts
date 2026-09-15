/**
 * Unified API client that combines functionality from both codebases
 */
import { toast } from "@/components/ui/use-toast"

// Define types for API responses
export interface Agent {
  id: string
  name: string
  description: string
  status: "active" | "inactive" | "training" | "error"
  type: string
  model: string
  createdAt: string
  updatedAt: string
  capabilities: string[]
  configuration: Record<string, any>
  metrics?: AgentMetrics
}

export interface AgentMetrics {
  responseTime: number
  successRate: number
  usageCount: number
  errorRate: number
  costPerUse: number
}

export interface TrainingConfig {
  epochs: number
  learningRate: number
  batchSize: number
  validationSplit: number
  datasetId: string
  modelId: string
  optimizerConfig?: Record<string, any>
}

export interface TrainingJob {
  id: string
  agentId: string
  status: "queued" | "running" | "completed" | "failed"
  progress: number
  startedAt: string
  completedAt?: string
  metrics?: Record<string, any>
  logs?: string[]
  error?: string
}

export interface Workflow {
  id: string
  name: string
  description: string
  status: "active" | "inactive" | "draft"
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  createdAt: string
  updatedAt: string
  lastExecutedAt?: string
  executionCount: number
  averageExecutionTime?: number
}

export interface WorkflowNode {
  id: string
  type: "agent" | "service" | "decision" | "human" | "input" | "output"
  position: { x: number; y: number }
  data: Record<string, any>
}

export interface WorkflowEdge {
  id: string
  source: string
  target: string
  label?: string
  type?: string
  animated?: boolean
  data?: Record<string, any>
}

export interface WorkflowExecution {
  id: string
  workflowId: string
  status: "running" | "completed" | "failed" | "cancelled"
  startedAt: string
  completedAt?: string
  duration?: number
  input: Record<string, any>
  output?: Record<string, any>
  nodeExecutions: NodeExecution[]
  error?: string
}

export interface NodeExecution {
  nodeId: string
  status: "pending" | "running" | "completed" | "failed" | "skipped"
  startedAt?: string
  completedAt?: string
  input?: Record<string, any>
  output?: Record<string, any>
  error?: string
}

export interface KnowledgeSource {
  id: string
  name: string
  type: "document" | "database" | "api" | "website" | "custom"
  status: "active" | "processing" | "error" | "inactive"
  documentCount?: number
  lastSyncedAt?: string
  configuration: Record<string, any>
  createdAt: string
  updatedAt: string
}

export interface KnowledgeDocument {
  id: string
  sourceId: string
  title: string
  content: string
  metadata: Record<string, any>
  embedding?: number[]
  createdAt: string
  updatedAt: string
}

export interface KnowledgeQueryResult {
  query: string
  results: KnowledgeDocument[]
  metadata: {
    totalResults: number
    processingTime: number
  }
}

export interface Model {
  id: string
  name: string
  provider: string
  type: "text" | "image" | "audio" | "video" | "multimodal"
  capabilities: string[]
  parameters: number
  contextLength: number
  status: "available" | "unavailable" | "deprecated"
  pricing: {
    inputPerToken: number
    outputPerToken: number
  }
  createdAt: string
  updatedAt: string
}

export interface ModelVersion {
  id: string
  modelId: string
  version: string
  releaseNotes?: string
  status: "stable" | "beta" | "deprecated"
  createdAt: string
  updatedAt: string
}

export interface TimeRange {
  start: string
  end: string
}

export interface MetricsParams extends TimeRange {
  interval?: "hour" | "day" | "week" | "month"
  agentIds?: string[]
  workflowIds?: string[]
}

export interface Metrics {
  timestamps: string[]
  series: {
    name: string
    data: number[]
  }[]
}

export interface PerformanceData {
  cpu: {
    timestamps: string[]
    usage: number[]
  }
  memory: {
    timestamps: string[]
    usage: number[]
  }
  latency: {
    timestamps: string[]
    values: number[]
  }
  throughput: {
    timestamps: string[]
    values: number[]
  }
}

export interface AgentUsageData {
  agents: {
    id: string
    name: string
    usage: number
    cost: number
  }[]
  total: {
    usage: number
    cost: number
  }
}

export interface TaskCompletionData {
  completed: number
  failed: number
  inProgress: number
  pending: number
  total: number
  successRate: number
  averageCompletionTime: number
}

export interface TopAgentsData {
  byUsage: Agent[]
  bySuccessRate: Agent[]
  byResponseTime: Agent[]
}

export interface SystemHealth {
  status: "healthy" | "degraded" | "unhealthy"
  components: {
    name: string
    status: "healthy" | "degraded" | "unhealthy"
    message?: string
  }[]
  lastCheckedAt: string
}

export interface SystemAlert {
  id: string
  level: "info" | "warning" | "error" | "critical"
  message: string
  component?: string
  createdAt: string
  acknowledgedAt?: string
  resolvedAt?: string
}

export interface SystemService {
  id: string
  name: string
  status: "running" | "stopped" | "restarting" | "degraded"
  uptime: number
  lastRestart?: string
  metrics?: {
    cpu: number
    memory: number
    requests: number
  }
}

export interface User {
  id: string
  name: string
  email: string
  role: "admin" | "user" | "viewer"
  status: "active" | "inactive" | "pending"
  avatar?: string
  createdAt: string
  updatedAt: string
  lastLoginAt?: string
  settings?: UserSettings
}

export interface UserSettings {
  theme: "light" | "dark" | "system"
  notifications: {
    email: boolean
    push: boolean
    inApp: boolean
  }
  language: string
  timezone: string
  dashboardLayout?: Record<string, any>
}

export interface PasswordUpdateData {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export interface NotificationSettings {
  email: boolean
  push: boolean
  inApp: boolean
  digestFrequency: "never" | "daily" | "weekly"
  categories: {
    system: boolean
    agents: boolean
    workflows: boolean
    security: boolean
  }
}

export interface LoginCredentials {
  email: string
  password: string
  rememberMe?: boolean
}

export interface RegisterData {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export interface AuthResponse {
  user: User
  token: string
  refreshToken: string
  expiresAt: number
}

export interface ResetPasswordData {
  token: string
  password: string
  confirmPassword: string
}

export interface Deployment {
  id: string
  name: string
  environment: string
  status: "pending" | "deploying" | "deployed" | "failed" | "rolling-back"
  version: string
  createdAt: string
  deployedAt?: string
  resources: {
    agents: string[]
    workflows: string[]
    models: string[]
  }
  metrics?: {
    uptime: number
    successRate: number
    errorRate: number
  }
}

export interface Environment {
  id: string
  name: string
  type: "development" | "staging" | "production" | "custom"
  status: "active" | "inactive"
  deploymentCount: number
  createdAt: string
  updatedAt: string
  configuration: Record<string, any>
}

export interface DeploymentPipeline {
  id: string
  name: string
  stages: {
    name: string
    environment: string
    status: "pending" | "in-progress" | "completed" | "failed"
    deploymentId?: string
  }[]
  currentStage: number
  createdAt: string
  updatedAt: string
}

export interface Incident {
  id: string
  title: string
  description: string
  status: "open" | "investigating" | "mitigated" | "resolved"
  severity: "low" | "medium" | "high" | "critical"
  createdAt: string
  updatedAt: string
  resolvedAt?: string
  affectedComponents: string[]
  assignedTo?: string
  timeline: IncidentEvent[]
}

export interface IncidentEvent {
  id: string
  type: "created" | "updated" | "comment" | "status-change" | "resolved"
  content: string
  createdAt: string
  createdBy: string
}

export interface ResolutionData {
  resolution: string
  rootCause?: string
  preventionSteps?: string[]
}

export interface CompliancePolicy {
  id: string
  name: string
  description: string
  status: "active" | "inactive" | "draft"
  rules: ComplianceRule[]
  createdAt: string
  updatedAt: string
  lastEvaluatedAt?: string
  complianceScore?: number
}

export interface ComplianceRule {
  id: string
  name: string
  description: string
  severity: "low" | "medium" | "high" | "critical"
  category: string
  evaluationCriteria: string
  remediationSteps?: string
}

export interface AuditLogFilters extends TimeRange {
  userId?: string
  action?: string
  resource?: string
  status?: "success" | "failure"
}

export interface AuditLog {
  id: string
  timestamp: string
  userId: string
  userName: string
  action: string
  resource: string
  resourceId?: string
  status: "success" | "failure"
  details: Record<string, any>
  ipAddress?: string
  userAgent?: string
}

export interface Backup {
  id: string
  name: string
  status: "pending" | "in-progress" | "completed" | "failed"
  type: "full" | "incremental" | "differential"
  size?: number
  createdAt: string
  completedAt?: string
  expiresAt?: string
  metadata: Record<string, any>
}

export interface BackupConfig {
  name: string
  type: "full" | "incremental" | "differential"
  includeData: string[]
  excludeData?: string[]
  encryption?: boolean
  compressionLevel?: "none" | "low" | "medium" | "high"
}

export interface RestoreJob {
  id: string
  backupId: string
  status: "pending" | "in-progress" | "completed" | "failed"
  progress: number
  startedAt: string
  completedAt?: string
  error?: string
}

export interface BackupSettings {
  automaticBackups: boolean
  frequency: "daily" | "weekly" | "monthly" | "custom"
  retentionPeriod: number
  retentionCount: number
  schedule?: {
    dayOfWeek?: number
    dayOfMonth?: number
    hour: number
    minute: number
  }
  storageLocation: string
  encryption: boolean
}

export interface TeamMember {
  id: string
  userId: string
  name: string
  email: string
  role: "owner" | "admin" | "member" | "viewer"
  status: "active" | "pending" | "inactive"
  joinedAt?: string
  lastActiveAt?: string
}

export interface InviteData {
  email: string
  role: "admin" | "member" | "viewer"
  message?: string
}

export interface SharedResource {
  id: string
  resourceType: "agent" | "workflow" | "knowledge" | "model" | "dashboard"
  resourceId: string
  resourceName: string
  sharedBy: string
  sharedAt: string
  permissions: "view" | "edit" | "manage"
}

export interface ShareResourceData {
  resourceType: "agent" | "workflow" | "knowledge" | "model" | "dashboard"
  resourceId: string
  userId: string
  permissions: "view" | "edit" | "manage"
}

export interface CostOverview {
  totalCost: number
  previousPeriodCost: number
  changePercentage: number
  forecastedCost: number
  breakdown: {
    category: string
    cost: number
    percentage: number
  }[]
}

export interface CostBreakdown {
  byResource: {
    resourceType: string
    resourceId: string
    resourceName: string
    cost: number
    percentage: number
  }[]
  byCategory: {
    category: string
    cost: number
    percentage: number
  }[]
  byTime: {
    timestamp: string
    cost: number
  }[]
}

export interface CostForecast {
  forecastedCost: number
  forecastPeriod: string
  confidenceInterval: {
    lower: number
    upper: number
  }
  forecastByDay: {
    date: string
    cost: number
  }[]
}

export interface OptimizationSuggestion {
  id: string
  category: string
  title: string
  description: string
  potentialSavings: number
  implementationDifficulty: "easy" | "medium" | "hard"
  affectedResources: {
    resourceType: string
    resourceId: string
    resourceName: string
  }[]
  implementationSteps?: string[]
}

export interface CustomDashboard {
  id: string
  name: string
  description?: string
  layout: {
    widgets: DashboardWidget[]
    grid: {
      columns: number
      rows: number
    }
  }
  isDefault: boolean
  createdAt: string
  updatedAt: string
  createdBy: string
}

export interface DashboardWidget {
  id: string
  type: string
  title: string
  size: {
    width: number
    height: number
  }
  position: {
    x: number
    y: number
  }
  configuration: Record<string, any>
  data?: Record<string, any>
}

export interface DashboardTemplate {
  id: string
  name: string
  description: string
  category: string
  thumbnail?: string
  widgets: {
    type: string
    title: string
    configuration: Record<string, any>
  }[]
}

export interface MarketplaceAgent {
  id: string
  name: string
  description: string
  category: string
  tags: string[]
  author: {
    id: string
    name: string
    verified: boolean
  }
  version: string
  rating: number
  reviewCount: number
  downloads: number
  pricing: "free" | "paid" | "subscription"
  price?: number
  features: string[]
  requirements?: Record<string, any>
  createdAt: string
  updatedAt: string
}

export interface DeployConfig {
  name: string
  environment: string
  configuration?: Record<string, any>
  resources?: Record<string, any>
}

export interface DeploymentJob {
  id: string
  status: "pending" | "in-progress" | "completed" | "failed"
  progress: number
  logs: string[]
  startedAt: string
  completedAt?: string
  error?: string
}

export interface MarketplaceCategory {
  id: string
  name: string
  description: string
  agentCount: number
  featured: boolean
}

export interface ConversationFilters extends TimeRange {
  agentIds?: string[]
  status?: "active" | "completed" | "failed"
  search?: string
}

export interface Conversation {
  id: string
  title: string
  agentId: string
  agentName: string
  status: "active" | "completed" | "failed"
  messageCount: number
  createdAt: string
  updatedAt: string
  lastMessageAt: string
  metadata?: Record<string, any>
}

export interface Message {
  id: string
  conversationId: string
  role: "user" | "agent" | "system"
  content: string
  createdAt: string
  metadata?: Record<string, any>
}

export interface ConversationAnalysis {
  sentiment: "positive" | "neutral" | "negative"
  topics: string[]
  keyPhrases: string[]
  entities: {
    text: string
    type: string
    confidence: number
  }[]
  summary: string
  metrics: {
    userMessageCount: number
    agentMessageCount: number
    averageUserMessageLength: number
    averageAgentMessageLength: number
    averageResponseTime: number
  }
}

export interface Notification {
  id: string
  type: string
  title: string
  message: string
  severity: "info" | "warning" | "error" | "success"
  isRead: boolean
  createdAt: string
  data?: Record<string, any>
  link?: string
}

export interface Report {
  id: string
  name: string
  description?: string
  type: string
  format: "pdf" | "csv" | "json" | "html"
  schedule?: {
    frequency: "once" | "daily" | "weekly" | "monthly"
    nextRun?: string
  }
  lastGenerated?: string
  createdAt: string
  updatedAt: string
  configuration: Record<string, any>
}

export interface ReportGeneration {
  id: string
  reportId: string
  status: "pending" | "generating" | "completed" | "failed"
  progress: number
  startedAt: string
  completedAt?: string
  fileUrl?: string
  error?: string
}

export interface ReportTemplate {
  id: string
  name: string
  description: string
  type: string
  format: "pdf" | "csv" | "json" | "html"
  thumbnail?: string
  configuration: Record<string, any>
}

export interface McpOverview {
  status: "online" | "degraded" | "offline"
  version: string
  uptime: number
  agentCount: number
  activeAgents: number
  workflowCount: number
  activeWorkflows: number
  lastUpdated: string
  resources: {
    cpu: number
    memory: number
    storage: number
  }
}

export interface McpServer {
  id: string
  name: string
  type: string
  status: "online" | "offline" | "maintenance"
  ip: string
  location?: string
  resources: {
    cpu: {
      total: number
      used: number
    }
    memory: {
      total: number
      used: number
    }
    storage: {
      total: number
      used: number
    }
  }
  uptime: number
  lastRestart?: string
}

export interface McpIntegration {
  id: string
  name: string
  type: string
  status: "connected" | "disconnected" | "error"
  lastSyncedAt?: string
  configuration: Record<string, any>
  metrics?: Record<string, any>
}

export interface HierarchyData {
  nodes: {
    id: string
    name: string
    type: string
    level: number
    parentId?: string
    status: string
    metadata?: Record<string, any>
  }[]
  relationships: {
    source: string
    target: string
    type: string
  }[]
}

export interface AutonomySettings {
  enabled: boolean
  level: "low" | "medium" | "high" | "custom"
  thresholds: {
    confidence: number
    risk: number
    cost: number
  }
  allowedActions: string[]
  restrictedActions: string[]
  approvalRequired: string[]
  notificationSettings: {
    onDecision: boolean
    onAction: boolean
    onEscalation: boolean
  }
}

export interface EscalationPolicy {
  id: string
  name: string
  description?: string
  triggers: {
    type: string
    condition: string
    threshold?: number
  }[]
  actions: {
    type: string
    target: string
    data?: Record<string, any>
  }[]
  priority: "low" | "medium" | "high" | "critical"
  enabled: boolean
}

export interface ApiKeyCreateData {
  name: string
  expiresIn?: number
  permissions?: string[]
}

export interface ApiKeyResponse {
  id: string
  key: string
  name: string
  createdAt: string
  expiresAt?: string
}

export interface ApiKey {
  id: string
  name: string
  prefix: string
  createdAt: string
  expiresAt?: string
  lastUsedAt?: string
  permissions: string[]
}

export interface ApiUsageData {
  total: number
  success: number
  failed: number
  byEndpoint: {
    endpoint: string
    count: number
    successRate: number
  }[]
  byTime: {
    timestamp: string
    count: number
  }[]
}

export interface ApiEndpoint {
  path: string
  method: string
  description: string
  parameters?: Record<string, any>
  responses?: Record<string, any>
  authentication: boolean
  rateLimit?: number
}

export interface MarketplaceFilters {
  category?: string
  pricing?: "free" | "paid" | "subscription" | "all"
  sortBy?: "popular" | "newest" | "rating" | "price"
  search?: string
}

// API endpoints
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.mcp-platform.com"
const API_VERSION = "v1"

// API request types
export type ApiRequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH"
  headers?: Record<string, string>
  body?: any
  cache?: RequestCache
  credentials?: RequestCredentials
  next?: any
}

// Error handling
export class ApiError extends Error {
  status: number
  data: any

  constructor(status: number, message: string, data?: any) {
    super(message)
    this.status = status
    this.data = data
    this.name = "ApiError"
  }
}

/**
 * Core API request function
 * @param endpoint - The API endpoint to call
 * @param options - The request options
 * @returns A promise that resolves with the API response data
 * @throws ApiError if the API request fails
 */
export async function apiRequest<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  const url = `${API_BASE_URL}/${API_VERSION}/${endpoint}`

  const defaultHeaders = {
    "Content-Type": "application/json",
  }

  const authToken = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null

  if (authToken) {
    defaultHeaders["Authorization"] = `Bearer ${authToken}`
  }

  const fetchOptions: RequestInit = {
    method: options.method || "GET",
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
    cache: options.cache || "default",
    credentials: options.credentials || "include",
  }

  if (options.body && fetchOptions.method !== "GET") {
    fetchOptions.body = JSON.stringify(options.body)
  }

  try {
    const response = await fetch(url, fetchOptions)

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      const errorMessage = errorData.message || `API request failed with status ${response.status}`
      throw new ApiError(response.status, errorMessage, errorData)
    }

    // Handle empty responses
    if (response.status === 204) {
      return {} as T
    }

    return (await response.json()) as T
  } catch (error) {
    if (error instanceof ApiError) {
      // Show toast notification for API errors
      toast({
        title: "API Error",
        description: error.message,
        variant: "destructive",
      })
      throw error
    }

    // Handle network errors
    const networkError = new ApiError(0, "Network error. Please check your connection.")
    toast({
      title: "Connection Error",
      description: "Unable to connect to the server. Please check your internet connection.",
      variant: "destructive",
    })
    throw networkError
  }
}

/**
 * Agent API functions
 */
export const agentApi = {
  getAgents: () => apiRequest<Agent[]>("agents"),
  getAgent: (id: string) => apiRequest<Agent>(`agents/${id}`),
  createAgent: (data: Partial<Agent>) => apiRequest<Agent>("agents", { method: "POST", body: data }),
  updateAgent: (id: string, data: Partial<Agent>) => apiRequest<Agent>(`agents/${id}`, { method: "PUT", body: data }),
  deleteAgent: (id: string) => apiRequest<void>(`agents/${id}`, { method: "DELETE" }),
  trainAgent: (id: string, data: TrainingConfig) =>
    apiRequest<TrainingJob>(`agents/${id}/train`, { method: "POST", body: data }),
  getTrainingJobs: (agentId: string) => apiRequest<TrainingJob[]>(`agents/${agentId}/training-jobs`),
  getTrainingJob: (agentId: string, jobId: string) =>
    apiRequest<TrainingJob>(`agents/${agentId}/training-jobs/${jobId}`),
  cancelTrainingJob: (agentId: string, jobId: string) =>
    apiRequest<void>(`agents/${agentId}/training-jobs/${jobId}/cancel`, { method: "POST" }),
}

/**
 * Workflow API functions
 */
export const workflowApi = {
  getWorkflows: () => apiRequest<Workflow[]>("workflows"),
  getWorkflow: (id: string) => apiRequest<Workflow>(`workflows/${id}`),
  createWorkflow: (data: Partial<Workflow>) => apiRequest<Workflow>("workflows", { method: "POST", body: data }),
  updateWorkflow: (id: string, data: Partial<Workflow>) =>
    apiRequest<Workflow>(`workflows/${id}`, { method: "PUT", body: data }),
  deleteWorkflow: (id: string) => apiRequest<void>(`workflows/${id}`, { method: "DELETE" }),
  executeWorkflow: (id: string, input?: any) =>
    apiRequest<WorkflowExecution>(`workflows/${id}/execute`, { method: "POST", body: { input } }),
  getExecutions: (workflowId: string) => apiRequest<WorkflowExecution[]>(`workflows/${workflowId}/executions`),
  getExecution: (workflowId: string, executionId: string) =>
    apiRequest<WorkflowExecution>(`workflows/${workflowId}/executions/${executionId}`),
  cancelExecution: (workflowId: string, executionId: string) =>
    apiRequest<void>(`workflows/${workflowId}/executions/${executionId}/cancel`, { method: "POST" }),
}

/**
 * Knowledge API functions
 */
export const knowledgeApi = {
  getSources: () => apiRequest<KnowledgeSource[]>("knowledge/sources"),
  getSource: (id: string) => apiRequest<KnowledgeSource>(`knowledge/sources/${id}`),
  createSource: (data: Partial<KnowledgeSource>) =>
    apiRequest<KnowledgeSource>("knowledge/sources", { method: "POST", body: data }),
  updateSource: (id: string, data: Partial<KnowledgeSource>) =>
    apiRequest<KnowledgeSource>(`knowledge/sources/${id}`, { method: "PUT", body: data }),
  deleteSource: (id: string) => apiRequest<void>(`knowledge/sources/${id}`, { method: "DELETE" }),
  syncSource: (id: string) => apiRequest<void>(`knowledge/sources/${id}/sync`, { method: "POST" }),
  getDocuments: (sourceId: string) => apiRequest<KnowledgeDocument[]>(`knowledge/sources/${sourceId}/documents`),
  getDocument: (sourceId: string, documentId: string) =>
    apiRequest<KnowledgeDocument>(`knowledge/sources/${sourceId}/documents/${documentId}`),
  deleteDocument: (sourceId: string, documentId: string) =>
    apiRequest<void>(`knowledge/sources/${sourceId}/documents/${documentId}`, { method: "DELETE" }),
  queryKnowledge: (query: string, filters?: Record<string, any>) =>
    apiRequest<KnowledgeQueryResult>("knowledge/query", { method: "POST", body: { query, filters } }),
}

/**
 * Model API functions
 */
export const modelApi = {
  getModels: () => apiRequest<Model[]>("models"),
  getModel: (id: string) => apiRequest<Model>(`models/${id}`),
  createModel: (data: Partial<Model>) => apiRequest<Model>("models", { method: "POST", body: data }),
  updateModel: (id: string, data: Partial<Model>) => apiRequest<Model>(`models/${id}`, { method: "PUT", body: data }),
  deleteModel: (id: string) => apiRequest<void>(`models/${id}`, { method: "DELETE" }),
  getVersions: (modelId: string) => apiRequest<ModelVersion[]>(`models/${modelId}/versions`),
  getVersion: (modelId: string, versionId: string) =>
    apiRequest<ModelVersion>(`models/${modelId}/versions/${versionId}`),
  createVersion: (modelId: string, data: Partial<ModelVersion>) =>
    apiRequest<ModelVersion>(`models/${modelId}/versions`, { method: "POST", body: data }),
  updateVersion: (modelId: string, versionId: string, data: Partial<ModelVersion>) =>
    apiRequest<ModelVersion>(`models/${modelId}/versions/${versionId}`, { method: "PUT", body: data }),
  deleteVersion: (modelId: string, versionId: string) =>
    apiRequest<void>(`models/${modelId}/versions/${versionId}`, { method: "DELETE" }),
}

/**
 * Analytics API functions
 */
export const analyticsApi = {
  getMetrics: (params: MetricsParams) => apiRequest<Metrics>("analytics/metrics", { method: "GET", body: params }),
  getPerformance: (timeRange: TimeRange) =>
    apiRequest<PerformanceData>("analytics/performance", { method: "GET", body: { timeRange } }),
  getAgentUsage: (timeRange: TimeRange) =>
    apiRequest<AgentUsageData>("analytics/agent-usage", { method: "GET", body: { timeRange } }),
  getTaskCompletion: (timeRange: TimeRange) =>
    apiRequest<TaskCompletionData>("analytics/task-completion", { method: "GET", body: { timeRange } }),
  getTopAgents: () => apiRequest<TopAgentsData>("analytics/top-agents"),
  getCustomMetrics: (metric: string, params: MetricsParams) =>
    apiRequest<Metrics>(`analytics/custom/${metric}`, { method: "GET", body: params }),
  exportAnalytics: (params: MetricsParams, format: "csv" | "json" | "pdf") =>
    apiRequest<{ url: string }>("analytics/export", { method: "POST", body: { ...params, format } }),
}

/**
 * System API functions
 */
export const systemApi = {
  getSystemHealth: () => apiRequest<SystemHealth>("system/health"),
  getSystemAlerts: () => apiRequest<SystemAlert[]>("system/alerts"),
  getSystemServices: () => apiRequest<SystemService[]>("system/services"),
  acknowledgeAlert: (id: string) => apiRequest<void>(`system/alerts/${id}/acknowledge`, { method: "POST" }),
  restartService: (id: string) => apiRequest<void>(`system/services/${id}/restart`, { method: "POST" }),
  getLogs: (service?: string, level?: string, limit?: number) =>
    apiRequest<string[]>("system/logs", { method: "GET", body: { service, level, limit } }),
}

/**
 * User API functions
 */
export const userApi = {
  getCurrentUser: () => apiRequest<User>("users/me"),
  updateProfile: (data: Partial<User>) => apiRequest<User>("users/me", { method: "PUT", body: data }),
  updatePassword: (data: PasswordUpdateData) => apiRequest<void>("users/me/password", { method: "PUT", body: data }),
  getNotificationSettings: () => apiRequest<NotificationSettings>("users/me/notifications"),
  updateNotificationSettings: (data: Partial<NotificationSettings>) =>
    apiRequest<NotificationSettings>("users/me/notifications", { method: "PUT", body: data }),
  getUsers: () => apiRequest<User[]>("users"),
  getUser: (id: string) => apiRequest<User>(`users/${id}`),
  createUser: (data: Partial<User>) => apiRequest<User>("users", { method: "POST", body: data }),
  updateUser: (id: string, data: Partial<User>) => apiRequest<User>(`users/${id}`, { method: "PUT", body: data }),
  deleteUser: (id: string) => apiRequest<void>(`users/${id}`, { method: "DELETE" }),
  getUserActivity: (id: string) => apiRequest<AuditLog[]>(`users/${id}/activity`),
}

/**
 * Authentication API functions
 */
export const authApi = {
  login: (credentials: LoginCredentials) =>
    apiRequest<AuthResponse>("auth/login", { method: "POST", body: credentials }),
  register: (userData: RegisterData) => apiRequest<AuthResponse>("auth/register", { method: "POST", body: userData }),
  logout: () => apiRequest<void>("auth/logout", { method: "POST" }),
  refreshToken: () => apiRequest<AuthResponse>("auth/refresh", { method: "POST" }),
  forgotPassword: (email: string) => apiRequest<void>("auth/forgot-password", { method: "POST", body: { email } }),
  resetPassword: (data: ResetPasswordData) => apiRequest<void>("auth/reset-password", { method: "POST", body: data }),
  verifyEmail: (token: string) => apiRequest<void>(`auth/verify-email/${token}`, { method: "GET" }),
  resendVerificationEmail: (email: string) =>
    apiRequest<void>("auth/resend-verification", { method: "POST", body: { email } }),
}

/**
 * Deployment API functions
 */
export const deploymentApi = {
  getDeployments: () => apiRequest<Deployment[]>("deployments"),
  getDeployment: (id: string) => apiRequest<Deployment>(`deployments/${id}`),
  createDeployment: (data: Partial<Deployment>) =>
    apiRequest<Deployment>("deployments", { method: "POST", body: data }),
  updateDeployment: (id: string, data: Partial<Deployment>) =>
    apiRequest<Deployment>(`deployments/${id}`, { method: "PUT", body: data }),
  deleteDeployment: (id: string) => apiRequest<void>(`deployments/${id}`, { method: "DELETE" }),
  getEnvironments: () => apiRequest<Environment[]>("deployments/environments"),
  getEnvironment: (id: string) => apiRequest<Environment>(`deployments/environments/${id}`),
  createEnvironment: (data: Partial<Environment>) =>
    apiRequest<Environment>("deployments/environments", { method: "POST", body: data }),
  updateEnvironment: (id: string, data: Partial<Environment>) =>
    apiRequest<Environment>(`deployments/environments/${id}`, { method: "PUT", body: data }),
  deleteEnvironment: (id: string) => apiRequest<void>(`deployments/environments/${id}`, { method: "DELETE" }),
  getPipelines: () => apiRequest<DeploymentPipeline[]>("deployments/pipelines"),
  getPipeline: (id: string) => apiRequest<DeploymentPipeline>(`deployments/pipelines/${id}`),
  createPipeline: (data: Partial<DeploymentPipeline>) =>
    apiRequest<DeploymentPipeline>("deployments/pipelines", { method: "POST", body: data }),
  updatePipeline: (id: string, data: Partial<DeploymentPipeline>) =>
    apiRequest<DeploymentPipeline>(`deployments/pipelines/${id}`, { method: "PUT", body: data }),
  deletePipeline: (id: string) => apiRequest<void>(`deployments/pipelines/${id}`, { method: "DELETE" }),
}

/**
 * Incident API functions
 */
export const incidentApi = {
  getIncidents: () => apiRequest<Incident[]>("incidents"),
  getIncident: (id: string) => apiRequest<Incident>(`incidents/${id}`),
  createIncident: (data: Partial<Incident>) => apiRequest<Incident>("incidents", { method: "POST", body: data }),
  updateIncident: (id: string, data: Partial<Incident>) =>
    apiRequest<Incident>(`incidents/${id}`, { method: "PUT", body: data }),
  resolveIncident: (id: string, resolution: ResolutionData) =>
    apiRequest<Incident>(`incidents/${id}/resolve`, { method: "POST", body: resolution }),
  addComment: (id: string, comment: string) =>
    apiRequest<IncidentEvent>(`incidents/${id}/comments`, { method: "POST", body: { comment } }),
  getTimeline: (id: string) => apiRequest<IncidentEvent[]>(`incidents/${id}/timeline`),
}

/**
 * Compliance API functions
 */
export const complianceApi = {
  getPolicies: () => apiRequest<CompliancePolicy[]>("compliance/policies"),
  getPolicy: (id: string) => apiRequest<CompliancePolicy>(`compliance/policies/${id}`),
  createPolicy: (data: Partial<CompliancePolicy>) =>
    apiRequest<CompliancePolicy>("compliance/policies", { method: "POST", body: data }),
  updatePolicy: (id: string, data: Partial<CompliancePolicy>) =>
    apiRequest<CompliancePolicy>(`compliance/policies/${id}`, { method: "PUT", body: data }),
  deletePolicy: (id: string) => apiRequest<void>(`compliance/policies/${id}`, { method: "DELETE" }),
  evaluatePolicy: (id: string) =>
    apiRequest<CompliancePolicy>(`compliance/policies/${id}/evaluate`, { method: "POST" }),
  getAuditLogs: (filters: AuditLogFilters) =>
    apiRequest<AuditLog[]>("compliance/audit-logs", { method: "GET", body: filters }),
  exportAuditLogs: (filters: AuditLogFilters, format: "csv" | "json" | "pdf") =>
    apiRequest<{ url: string }>("compliance/audit-logs/export", { method: "POST", body: { ...filters, format } }),
}

/**
 * Backup API functions
 */
export const backupApi = {
  getBackups: () => apiRequest<Backup[]>("backups"),
  getBackup: (id: string) => apiRequest<Backup>(`backups/${id}`),
  createBackup: (data: BackupConfig) => apiRequest<Backup>("backups", { method: "POST", body: data }),
  restoreBackup: (id: string) => apiRequest<RestoreJob>(`backups/${id}/restore`, { method: "POST" }),
  deleteBackup: (id: string) => apiRequest<void>(`backups/${id}`, { method: "DELETE" }),
  getBackupSettings: () => apiRequest<BackupSettings>("backups/settings"),
  updateBackupSettings: (data: Partial<BackupSettings>) =>
    apiRequest<BackupSettings>("backups/settings", { method: "PUT", body: data }),
  getRestoreJobs: () => apiRequest<RestoreJob[]>("backups/restore-jobs"),
  getRestoreJob: (id: string) => apiRequest<RestoreJob>(`backups/restore-jobs/${id}`),
}

/**
 * Team Collaboration API functions
 */
export const teamApi = {
  getTeamMembers: () => apiRequest<TeamMember[]>("team/members"),
  getTeamMember: (id: string) => apiRequest<TeamMember>(`team/members/${id}`),
  inviteTeamMember: (data: InviteData) => apiRequest<void>("team/invite", { method: "POST", body: data }),
  removeTeamMember: (id: string) => apiRequest<void>(`team/members/${id}`, { method: "DELETE" }),
  updateTeamMemberRole: (id: string, role: string) =>
    apiRequest<TeamMember>(`team/members/${id}/role`, { method: "PUT", body: { role } }),
  getSharedResources: () => apiRequest<SharedResource[]>("team/shared"),
  getSharedResource: (id: string) => apiRequest<SharedResource>(`team/shared/${id}`),
  shareResource: (data: ShareResourceData) => apiRequest<SharedResource>("team/share", { method: "POST", body: data }),
  unshareResource: (id: string) => apiRequest<void>(`team/shared/${id}`, { method: "DELETE" }),
  updateResourcePermissions: (id: string, permissions: string) =>
    apiRequest<SharedResource>(`team/shared/${id}/permissions`, { method: "PUT", body: { permissions } }),
}

/**
 * Cost Management API functions
 */
export const costApi = {
  getCostOverview: (timeRange: TimeRange) =>
    apiRequest<CostOverview>("costs/overview", { method: "GET", body: { timeRange } }),
  getCostBreakdown: (timeRange: TimeRange) =>
    apiRequest<CostBreakdown>("costs/breakdown", { method: "GET", body: { timeRange } }),
  getCostForecast: () => apiRequest<CostForecast>("costs/forecast"),
  getOptimizationSuggestions: () => apiRequest<OptimizationSuggestion[]>("costs/optimization"),
  setBudget: (amount: number, period: string) =>
    apiRequest<void>("costs/budget", { method: "POST", body: { amount, period } }),
  getBudget: () => apiRequest<{ amount: number; period: string; used: number }>("costs/budget"),
  exportCostReport: (timeRange: TimeRange, format: "csv" | "json" | "pdf") =>
    apiRequest<{ url: string }>("costs/export", { method: "POST", body: { timeRange, format } }),
}

/**
 * Custom Dashboard API functions
 */
export const customDashboardApi = {
  getDashboards: () => apiRequest<CustomDashboard[]>("custom-dashboards"),
  getDashboard: (id: string) => apiRequest<CustomDashboard>(`custom-dashboards/${id}`),
  createDashboard: (data: Partial<CustomDashboard>) =>
    apiRequest<CustomDashboard>("custom-dashboards", { method: "POST", body: data }),
  updateDashboard: (id: string, data: Partial<CustomDashboard>) =>
    apiRequest<CustomDashboard>(`custom-dashboards/${id}`, { method: "PUT", body: data }),
  deleteDashboard: (id: string) => apiRequest<void>(`custom-dashboards/${id}`, { method: "DELETE" }),
  getDashboardTemplates: () => apiRequest<DashboardTemplate[]>("custom-dashboards/templates"),
  getDashboardTemplate: (id: string) => apiRequest<DashboardTemplate>(`custom-dashboards/templates/${id}`),
  createDashboardFromTemplate: (templateId: string, name: string) =>
    apiRequest<CustomDashboard>("custom-dashboards/from-template", { method: "POST", body: { templateId, name } }),
  setDefaultDashboard: (id: string) => apiRequest<void>(`custom-dashboards/${id}/default`, { method: "POST" }),
}

/**
 * Marketplace API functions
 */
export const marketplaceApi = {
  getAgents: (filters?: MarketplaceFilters) =>
    apiRequest<MarketplaceAgent[]>("marketplace/agents", { method: "GET", body: filters }),
  getAgent: (id: string) => apiRequest<MarketplaceAgent>(`marketplace/agents/${id}`),
  deployAgent: (id: string, config: DeployConfig) =>
    apiRequest<DeploymentJob>(`marketplace/agents/${id}/deploy`, { method: "POST", body: config }),
  getCategories: () => apiRequest<MarketplaceCategory[]>("marketplace/categories"),
  getCategory: (id: string) => apiRequest<MarketplaceCategory>(`marketplace/categories/${id}`),
  getFeaturedAgents: () => apiRequest<MarketplaceAgent[]>("marketplace/featured"),
  submitReview: (agentId: string, rating: number, comment?: string) =>
    apiRequest<void>(`marketplace/agents/${agentId}/reviews`, { method: "POST", body: { rating, comment } }),
  getReviews: (agentId: string) =>
    apiRequest<{ rating: number; comment?: string; user: string; date: string }[]>(
      `marketplace/agents/${agentId}/reviews`,
    ),
}

/**
 * Conversation API functions
 */
export const conversationApi = {
  getConversations: (filters?: ConversationFilters) =>
    apiRequest<Conversation[]>("conversations", { method: "GET", body: filters }),
  getConversation: (id: string) => apiRequest<Conversation>(`conversations/${id}`),
  createConversation: (agentId: string, title?: string) =>
    apiRequest<Conversation>("conversations", { method: "POST", body: { agentId, title } }),
  updateConversation: (id: string, data: Partial<Conversation>) =>
    apiRequest<Conversation>(`conversations/${id}`, { method: "PUT", body: data }),
  deleteConversation: (id: string) => apiRequest<void>(`conversations/${id}`, { method: "DELETE" }),
  getMessages: (conversationId: string) => apiRequest<Message[]>(`conversations/${conversationId}/messages`),
  sendMessage: (conversationId: string, content: string) =>
    apiRequest<Message>(`conversations/${conversationId}/messages`, { method: "POST", body: { content } }),
  analyzeConversation: (id: string) =>
    apiRequest<ConversationAnalysis>(`conversations/${id}/analyze`, { method: "POST" }),
  exportConversation: (id: string, format: "txt" | "json" | "pdf") =>
    apiRequest<{ url: string }>(`conversations/${id}/export`, { method: "POST", body: { format } }),
}

/**
 * Notification API functions
 */
export const notificationApi = {
  getNotifications: () => apiRequest<Notification[]>("notifications"),
  getNotification: (id: string) => apiRequest<Notification>(`notifications/${id}`),
  markAsRead: (id: string) => apiRequest<void>(`notifications/${id}/read`, { method: "POST" }),
  markAllAsRead: () => apiRequest<void>("notifications/read-all", { method: "POST" }),
  deleteNotification: (id: string) => apiRequest<void>(`notifications/${id}`, { method: "DELETE" }),
  getUnreadCount: () => apiRequest<{ count: number }>("notifications/unread-count"),
  subscribeToNotifications: (channels: string[]) =>
    apiRequest<void>("notifications/subscribe", { method: "POST", body: { channels } }),
  unsubscribeFromNotifications: (channels: string[]) =>
    apiRequest<void>("notifications/unsubscribe", { method: "POST", body: { channels } }),
}

/**
 * Report API functions
 */
export const reportApi = {
  getReports: () => apiRequest<Report[]>("reports"),
  getReport: (id: string) => apiRequest<Report>(`reports/${id}`),
  createReport: (data: Partial<Report>) => apiRequest<Report>("reports", { method: "POST", body: data }),
  updateReport: (id: string, data: Partial<Report>) =>
    apiRequest<Report>(`reports/${id}`, { method: "PUT", body: data }),
  deleteReport: (id: string) => apiRequest<void>(`reports/${id}`, { method: "DELETE" }),
  generateReport: (id: string) => apiRequest<ReportGeneration>(`reports/${id}/generate`, { method: "POST" }),
  getReportGenerations: (reportId: string) => apiRequest<ReportGeneration[]>(`reports/${reportId}/generations`),
  getReportGeneration: (reportId: string, generationId: string) =>
    apiRequest<ReportGeneration>(`reports/${reportId}/generations/${generationId}`),
  getReportTemplates: () => apiRequest<ReportTemplate[]>("reports/templates"),
  getReportTemplate: (id: string) => apiRequest<ReportTemplate>(`reports/templates/${id}`),
  createReportFromTemplate: (templateId: string, name: string) =>
    apiRequest<Report>("reports/from-template", { method: "POST", body: { templateId, name } }),
}

/**
 * MCP API functions
 */
export const mcpApi = {
  getMcpOverview: () => apiRequest<McpOverview>("mcp/overview"),
  getMcpServers: () => apiRequest<McpServer[]>("mcp/servers"),
  getMcpServer: (id: string) => apiRequest<McpServer>(`mcp/servers/${id}`),
  restartMcpServer: (id: string) => apiRequest<void>(`mcp/servers/${id}/restart`, { method: "POST" }),
  getMcpIntegrations: () => apiRequest<McpIntegration[]>("mcp/integrations"),
  getMcpIntegration: (id: string) => apiRequest<McpIntegration>(`mcp/integrations/${id}`),
  updateMcpIntegration: (id: string, data: Partial<McpIntegration>) =>
    apiRequest<McpIntegration>(`mcp/integrations/${id}`, { method: "PUT", body: data }),
  syncMcpIntegration: (id: string) => apiRequest<void>(`mcp/integrations/${id}/sync`, { method: "POST" }),
  getHierarchy: () => apiRequest<HierarchyData>("mcp/hierarchy"),
  getAutonomySettings: () => apiRequest<AutonomySettings>("mcp/autonomy/settings"),
  updateAutonomySettings: (data: Partial<AutonomySettings>) =>
    apiRequest<AutonomySettings>("mcp/autonomy/settings", { method: "PUT", body: data }),
  getEscalationPolicies: () => apiRequest<EscalationPolicy[]>("mcp/autonomy/escalation-policies"),
  getEscalationPolicy: (id: string) => apiRequest<EscalationPolicy>(`mcp/autonomy/escalation-policies/${id}`),
  createEscalationPolicy: (data: Partial<EscalationPolicy>) =>
    apiRequest<EscalationPolicy>("mcp/autonomy/escalation-policies", { method: "POST", body: data }),
  updateEscalationPolicy: (id: string, data: Partial<EscalationPolicy>) =>
    apiRequest<EscalationPolicy>(`mcp/autonomy/escalation-policies/${id}`, { method: "PUT", body: data }),
  deleteEscalationPolicy: (id: string) =>
    apiRequest<void>(`mcp/autonomy/escalation-policies/${id}`, { method: "DELETE" }),
}

/**
 * API Key Management API functions
 */
export const apiKeyApi = {
  getApiKeys: () => apiRequest<ApiKey[]>("api-keys"),
  getApiKey: (id: string) => apiRequest<ApiKey>(`api-keys/${id}`),
  createApiKey: (data: ApiKeyCreateData) => apiRequest<ApiKeyResponse>("api-keys", { method: "POST", body: data }),
  revokeApiKey: (id: string) => apiRequest<void>(`api-keys/${id}`, { method: "DELETE" }),
  getApiUsage: (keyId: string, timeRange: TimeRange) =>
    apiRequest<ApiUsageData>(`api-keys/${keyId}/usage`, { method: "GET", body: { timeRange } }),
  getApiEndpoints: () => apiRequest<ApiEndpoint[]>("api-keys/endpoints"),
  getApiEndpoint: (path: string, method: string) =>
    apiRequest<ApiEndpoint>(`api-keys/endpoints/${method}/${encodeURIComponent(path)}`),
}

/**
 * Export all API functions
 */
export const api = {
  agent: agentApi,
  workflow: workflowApi,
  knowledge: knowledgeApi,
  model: modelApi,
  analytics: analyticsApi,
  system: systemApi,
  user: userApi,
  auth: authApi,
  deployment: deploymentApi,
  incident: incidentApi,
  compliance: complianceApi,
  backup: backupApi,
  team: teamApi,
  cost: costApi,
  customDashboard: customDashboardApi,
  marketplace: marketplaceApi,
  conversation: conversationApi,
  notification: notificationApi,
  report: reportApi,
  mcp: mcpApi,
  apiKey: apiKeyApi,
}

export default api
