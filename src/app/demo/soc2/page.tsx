'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { 
    Shield, 
    AlertTriangle, 
    CheckCircle, 
    Clock, 
    TrendingUp,
    Users,
    Lock,
    Monitor,
    Settings,
    FileText,
    Activity,
    ExternalLink
} from 'lucide-react';

// Mock data for demo
const mockSummary = {
    totalControls: 24,
    compliantControls: 18,
    nonCompliantControls: 2,
    inProgressControls: 3,
    notAssessedControls: 1,
    compliancePercentage: 75.0,
    riskScore: 25,
    lastUpdated: new Date().toISOString(),
};

const mockControls = [
    {
        id: 'CC1.1',
        name: 'Control Environment - Integrity and Ethical Values',
        description: 'The entity demonstrates a commitment to integrity and ethical values.',
        family: 'CC1',
        status: 'compliant',
        riskLevel: 'low',
        lastAssessed: '2024-01-15',
        nextAssessment: '2024-04-15',
        evidence: ['Code of Conduct', 'Ethics Training Records'],
        issues: [],
    },
    {
        id: 'CC6.1',
        name: 'Logical and Physical Access Controls - Logical Access',
        description: 'The entity implements logical access security software, infrastructure, and architectures.',
        family: 'CC6',
        status: 'in_progress',
        riskLevel: 'medium',
        lastAssessed: '2024-01-10',
        nextAssessment: '2024-02-10',
        evidence: ['Access Control Policies', 'User Access Reviews'],
        issues: [
            {
                id: 'ISS-001',
                controlId: 'CC6.1',
                title: 'Privileged Access Review Overdue',
                description: 'Quarterly privileged access review is 5 days overdue',
                severity: 'medium',
                status: 'open',
                createdAt: '2024-01-20',
                assignee: 'security-team',
            },
        ],
    },
    {
        id: 'CC7.2',
        name: 'System Operations - System Monitoring',
        description: 'The entity monitors system components and the operation of controls.',
        family: 'CC7',
        status: 'non_compliant',
        riskLevel: 'high',
        lastAssessed: '2024-01-05',
        nextAssessment: '2024-02-05',
        evidence: ['Monitoring Procedures', 'Alert Configurations'],
        issues: [
            {
                id: 'ISS-002',
                controlId: 'CC7.2',
                title: 'Critical System Alerts Not Configured',
                description: 'Several critical system components lack proper alerting',
                severity: 'high',
                status: 'in_progress',
                createdAt: '2024-01-08',
                assignee: 'devops-team',
            },
        ],
    },
];

const mockAuditEvents = [
    {
        id: 'evt-001',
        timestamp: new Date().toISOString(),
        eventType: 'user_login',
        userId: 'user-123',
        resource: 'dashboard',
        action: 'login',
        details: { success: true },
        ipAddress: '192.168.1.100',
    },
    {
        id: 'evt-002',
        timestamp: new Date(Date.now() - 300000).toISOString(),
        eventType: 'data_access',
        userId: 'user-456',
        resource: 'requirements',
        action: 'view',
        details: { documentId: 'req-789' },
        ipAddress: '192.168.1.101',
    },
];

export default function SOC2DashboardDemo() {
    const [summary] = useState(mockSummary);
    const [controls] = useState(mockControls);
    const [auditEvents] = useState(mockAuditEvents);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Simulate loading
        const timer = setTimeout(() => setLoading(false), 1000);
        return () => clearTimeout(timer);
    }, []);

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'compliant': return 'bg-green-500';
            case 'non_compliant': return 'bg-red-500';
            case 'in_progress': return 'bg-yellow-500';
            case 'not_assessed': return 'bg-gray-500';
            default: return 'bg-gray-500';
        }
    };

    const getRiskColor = (risk: string) => {
        switch (risk) {
            case 'low': return 'text-green-600';
            case 'medium': return 'text-yellow-600';
            case 'high': return 'text-orange-600';
            case 'critical': return 'text-red-600';
            default: return 'text-gray-600';
        }
    };

    const getFamilyIcon = (family: string) => {
        switch (family) {
            case 'CC1': return <Users className="h-4 w-4" />;
            case 'CC2': return <FileText className="h-4 w-4" />;
            case 'CC3': return <AlertTriangle className="h-4 w-4" />;
            case 'CC4': return <Activity className="h-4 w-4" />;
            case 'CC5': return <Settings className="h-4 w-4" />;
            case 'CC6': return <Lock className="h-4 w-4" />;
            case 'CC7': return <Monitor className="h-4 w-4" />;
            case 'CC8': return <TrendingUp className="h-4 w-4" />;
            default: return <Shield className="h-4 w-4" />;
        }
    };

    if (loading) {
        return (
            <div className="container mx-auto p-6">
                <div className="flex items-center justify-center h-64">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                        <p className="mt-4 text-gray-600">Loading SOC2 Dashboard Demo...</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="container mx-auto p-6 space-y-6">
            {/* Demo Notice */}
            <Alert>
                <Shield className="h-4 w-4" />
                <AlertTitle>SOC2 Compliance Dashboard Demo</AlertTitle>
                <AlertDescription>
                    This is a demonstration of the SOC2 compliance monitoring dashboard. 
                    Data shown is mock data for illustration purposes.
                    <a href="/soc2" className="ml-2 inline-flex items-center text-blue-600 hover:text-blue-800">
                        View Live Dashboard <ExternalLink className="h-3 w-3 ml-1" />
                    </a>
                </AlertDescription>
            </Alert>

            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">SOC2 Compliance Dashboard</h1>
                    <p className="text-gray-600">Monitor and manage SOC2 compliance across your organization</p>
                </div>
                <div className="flex items-center space-x-2">
                    <Shield className="h-8 w-8 text-blue-600" />
                    <span className="text-sm text-gray-500">
                        Last updated: {new Date(summary.lastUpdated).toLocaleString()}
                    </span>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Compliance Score</CardTitle>
                        <CheckCircle className="h-4 w-4 text-green-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.compliancePercentage.toFixed(1)}%</div>
                        <Progress value={summary.compliancePercentage} className="mt-2" />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Risk Score</CardTitle>
                        <AlertTriangle className="h-4 w-4 text-orange-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.riskScore}/100</div>
                        <Progress value={summary.riskScore} className="mt-2" />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Controls</CardTitle>
                        <Shield className="h-4 w-4 text-blue-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.totalControls}</div>
                        <p className="text-xs text-gray-600 mt-1">
                            {summary.compliantControls} compliant, {summary.nonCompliantControls} non-compliant
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">In Progress</CardTitle>
                        <Clock className="h-4 w-4 text-yellow-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.inProgressControls}</div>
                        <p className="text-xs text-gray-600 mt-1">
                            {summary.notAssessedControls} not assessed
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Main Content */}
            <Tabs defaultValue="controls" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="controls">Controls</TabsTrigger>
                    <TabsTrigger value="audit">Audit Trail</TabsTrigger>
                    <TabsTrigger value="reports">Reports</TabsTrigger>
                </TabsList>

                <TabsContent value="controls" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>SOC2 Controls</CardTitle>
                            <CardDescription>
                                Monitor the status of all SOC2 Trust Service Criteria controls
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {controls.map((control) => (
                                    <div key={control.id} className="border rounded-lg p-4">
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start space-x-3">
                                                {getFamilyIcon(control.family)}
                                                <div className="flex-1">
                                                    <div className="flex items-center space-x-2">
                                                        <h3 className="font-semibold">{control.id}</h3>
                                                        <Badge 
                                                            variant="outline" 
                                                            className={`${getStatusColor(control.status)} text-white`}
                                                        >
                                                            {control.status.replace('_', ' ')}
                                                        </Badge>
                                                        <span className={`text-sm font-medium ${getRiskColor(control.riskLevel)}`}>
                                                            {control.riskLevel.toUpperCase()}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-600 mt-1">{control.name}</p>
                                                    <p className="text-xs text-gray-500 mt-1">{control.description}</p>
                                                    
                                                    {control.issues.length > 0 && (
                                                        <div className="mt-2">
                                                            <p className="text-xs font-medium text-red-600">
                                                                {control.issues.length} open issue(s)
                                                            </p>
                                                            {control.issues.map((issue) => (
                                                                <div key={issue.id} className="text-xs text-gray-600 mt-1">
                                                                    • {issue.title}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="text-right text-xs text-gray-500">
                                                <p>Last assessed: {new Date(control.lastAssessed).toLocaleDateString()}</p>
                                                <p>Next: {new Date(control.nextAssessment).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="audit" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Recent Audit Events</CardTitle>
                            <CardDescription>
                                Track system access and changes for compliance monitoring
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                {auditEvents.map((event) => (
                                    <div key={event.id} className="flex items-center justify-between p-3 border rounded">
                                        <div className="flex items-center space-x-3">
                                            <Activity className="h-4 w-4 text-blue-600" />
                                            <div>
                                                <p className="text-sm font-medium">
                                                    {event.eventType.replace('_', ' ')} - {event.resource}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    User: {event.userId || 'System'} | Action: {event.action}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right text-xs text-gray-500">
                                            <p>{new Date(event.timestamp).toLocaleString()}</p>
                                            {event.ipAddress && <p>IP: {event.ipAddress}</p>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="reports" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Compliance Reports</CardTitle>
                            <CardDescription>
                                Generate and download compliance reports for auditors
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="text-center py-8">
                                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                                <p className="text-gray-600">Report generation available in full version</p>
                                <p className="text-sm text-gray-500 mt-2">
                                    Integrates with strongdm/comply framework to generate audit-ready reports
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
