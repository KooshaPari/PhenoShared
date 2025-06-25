import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);

// SOC2 Control Families
export enum ControlFamily {
    CC1 = 'CC1', // Control Environment
    CC2 = 'CC2', // Communication and Information
    CC3 = 'CC3', // Risk Assessment
    CC4 = 'CC4', // Monitoring Activities
    CC5 = 'CC5', // Control Activities
    CC6 = 'CC6', // Logical and Physical Access Controls
    CC7 = 'CC7', // System Operations
    CC8 = 'CC8', // Change Management
}

// Compliance Status
export enum ComplianceStatus {
    COMPLIANT = 'compliant',
    NON_COMPLIANT = 'non_compliant',
    IN_PROGRESS = 'in_progress',
    NOT_ASSESSED = 'not_assessed',
}

// Risk Level
export enum RiskLevel {
    LOW = 'low',
    MEDIUM = 'medium',
    HIGH = 'high',
    CRITICAL = 'critical',
}

// Control Interface
export interface Control {
    id: string;
    name: string;
    description: string;
    family: ControlFamily;
    status: ComplianceStatus;
    riskLevel: RiskLevel;
    lastAssessed: Date;
    nextAssessment: Date;
    evidence: string[];
    issues: Issue[];
}

// Issue Interface
export interface Issue {
    id: string;
    controlId: string;
    title: string;
    description: string;
    severity: RiskLevel;
    status: 'open' | 'in_progress' | 'resolved';
    createdAt: Date;
    resolvedAt?: Date;
    assignee?: string;
}

// Compliance Summary
export interface ComplianceSummary {
    totalControls: number;
    compliantControls: number;
    nonCompliantControls: number;
    inProgressControls: number;
    notAssessedControls: number;
    compliancePercentage: number;
    riskScore: number;
    lastUpdated: Date;
}

// Audit Event
export interface AuditEvent {
    id: string;
    timestamp: Date;
    eventType: string;
    userId?: string;
    resource: string;
    action: string;
    details: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
}

export class SOC2ComplianceService {
    private static instance: SOC2ComplianceService;
    private complyPath: string;

    private constructor() {
        this.complyPath = path.join(process.cwd(), 'comply-v1.6.0-linux-amd64');
    }

    public static getInstance(): SOC2ComplianceService {
        if (!SOC2ComplianceService.instance) {
            SOC2ComplianceService.instance = new SOC2ComplianceService();
        }
        return SOC2ComplianceService.instance;
    }

    /**
     * Get compliance summary
     */
    async getComplianceSummary(): Promise<ComplianceSummary> {
        try {
            const controls = await this.getAllControls();
            
            const totalControls = controls.length;
            const compliantControls = controls.filter(c => c.status === ComplianceStatus.COMPLIANT).length;
            const nonCompliantControls = controls.filter(c => c.status === ComplianceStatus.NON_COMPLIANT).length;
            const inProgressControls = controls.filter(c => c.status === ComplianceStatus.IN_PROGRESS).length;
            const notAssessedControls = controls.filter(c => c.status === ComplianceStatus.NOT_ASSESSED).length;
            
            const compliancePercentage = totalControls > 0 ? (compliantControls / totalControls) * 100 : 0;
            const riskScore = this.calculateRiskScore(controls);

            return {
                totalControls,
                compliantControls,
                nonCompliantControls,
                inProgressControls,
                notAssessedControls,
                compliancePercentage,
                riskScore,
                lastUpdated: new Date(),
            };
        } catch (error) {
            console.error('Error getting compliance summary:', error);
            throw error;
        }
    }

    /**
     * Get all controls
     */
    async getAllControls(): Promise<Control[]> {
        // Mock data for now - in production this would integrate with actual compliance data
        return [
            {
                id: 'CC1.1',
                name: 'Control Environment - Integrity and Ethical Values',
                description: 'The entity demonstrates a commitment to integrity and ethical values.',
                family: ControlFamily.CC1,
                status: ComplianceStatus.COMPLIANT,
                riskLevel: RiskLevel.LOW,
                lastAssessed: new Date('2024-01-15'),
                nextAssessment: new Date('2024-04-15'),
                evidence: ['Code of Conduct', 'Ethics Training Records'],
                issues: [],
            },
            {
                id: 'CC6.1',
                name: 'Logical and Physical Access Controls - Logical Access',
                description: 'The entity implements logical access security software, infrastructure, and architectures.',
                family: ControlFamily.CC6,
                status: ComplianceStatus.IN_PROGRESS,
                riskLevel: RiskLevel.MEDIUM,
                lastAssessed: new Date('2024-01-10'),
                nextAssessment: new Date('2024-02-10'),
                evidence: ['Access Control Policies', 'User Access Reviews'],
                issues: [
                    {
                        id: 'ISS-001',
                        controlId: 'CC6.1',
                        title: 'Privileged Access Review Overdue',
                        description: 'Quarterly privileged access review is 5 days overdue',
                        severity: RiskLevel.MEDIUM,
                        status: 'open',
                        createdAt: new Date('2024-01-20'),
                        assignee: 'security-team',
                    },
                ],
            },
            {
                id: 'CC7.2',
                name: 'System Operations - System Monitoring',
                description: 'The entity monitors system components and the operation of controls.',
                family: ControlFamily.CC7,
                status: ComplianceStatus.NON_COMPLIANT,
                riskLevel: RiskLevel.HIGH,
                lastAssessed: new Date('2024-01-05'),
                nextAssessment: new Date('2024-02-05'),
                evidence: ['Monitoring Procedures', 'Alert Configurations'],
                issues: [
                    {
                        id: 'ISS-002',
                        controlId: 'CC7.2',
                        title: 'Critical System Alerts Not Configured',
                        description: 'Several critical system components lack proper alerting',
                        severity: RiskLevel.HIGH,
                        status: 'in_progress',
                        createdAt: new Date('2024-01-08'),
                        assignee: 'devops-team',
                    },
                ],
            },
        ];
    }

    /**
     * Get controls by family
     */
    async getControlsByFamily(family: ControlFamily): Promise<Control[]> {
        const allControls = await this.getAllControls();
        return allControls.filter(control => control.family === family);
    }

    /**
     * Get recent audit events
     */
    async getRecentAuditEvents(limit: number = 50): Promise<AuditEvent[]> {
        // Mock data - in production this would query actual audit logs
        return [
            {
                id: 'evt-001',
                timestamp: new Date(),
                eventType: 'user_login',
                userId: 'user-123',
                resource: 'dashboard',
                action: 'login',
                details: { success: true },
                ipAddress: '192.168.1.100',
                userAgent: 'Mozilla/5.0...',
            },
            {
                id: 'evt-002',
                timestamp: new Date(Date.now() - 300000), // 5 minutes ago
                eventType: 'data_access',
                userId: 'user-456',
                resource: 'requirements',
                action: 'view',
                details: { documentId: 'req-789' },
                ipAddress: '192.168.1.101',
                userAgent: 'Mozilla/5.0...',
            },
        ];
    }

    /**
     * Calculate risk score based on controls
     */
    private calculateRiskScore(controls: Control[]): number {
        if (controls.length === 0) return 0;

        const riskWeights = {
            [RiskLevel.LOW]: 1,
            [RiskLevel.MEDIUM]: 3,
            [RiskLevel.HIGH]: 7,
            [RiskLevel.CRITICAL]: 10,
        };

        const statusWeights = {
            [ComplianceStatus.COMPLIANT]: 0,
            [ComplianceStatus.IN_PROGRESS]: 0.5,
            [ComplianceStatus.NON_COMPLIANT]: 1,
            [ComplianceStatus.NOT_ASSESSED]: 0.8,
        };

        let totalRisk = 0;
        let maxPossibleRisk = 0;

        controls.forEach(control => {
            const riskWeight = riskWeights[control.riskLevel];
            const statusWeight = statusWeights[control.status];
            
            totalRisk += riskWeight * statusWeight;
            maxPossibleRisk += riskWeight;
        });

        return maxPossibleRisk > 0 ? Math.round((totalRisk / maxPossibleRisk) * 100) : 0;
    }

    /**
     * Run comply todo command to get compliance status
     */
    async runComplyTodo(): Promise<string> {
        try {
            const { stdout } = await execAsync(`cd compliance && ../${path.basename(this.complyPath)} todo`);
            return stdout;
        } catch (error) {
            console.error('Error running comply todo:', error);
            return 'Error running compliance check';
        }
    }

    /**
     * Generate compliance report
     */
    async generateComplianceReport(): Promise<{
        summary: ComplianceSummary;
        controlsByFamily: Record<ControlFamily, Control[]>;
        recentIssues: Issue[];
        auditEvents: AuditEvent[];
    }> {
        const summary = await this.getComplianceSummary();
        const allControls = await this.getAllControls();
        const auditEvents = await this.getRecentAuditEvents();

        const controlsByFamily = {} as Record<ControlFamily, Control[]>;
        Object.values(ControlFamily).forEach(family => {
            controlsByFamily[family] = allControls.filter(c => c.family === family);
        });

        const recentIssues = allControls
            .flatMap(control => control.issues)
            .filter(issue => issue.status !== 'resolved')
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(0, 10);

        return {
            summary,
            controlsByFamily,
            recentIssues,
            auditEvents,
        };
    }
}

// Export singleton instance
export const soc2ComplianceService = SOC2ComplianceService.getInstance();
