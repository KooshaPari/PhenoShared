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
    Activity
} from 'lucide-react';

interface ComplianceSummary {
    totalControls: number;
    compliantControls: number;
    nonCompliantControls: number;
    inProgressControls: number;
    notAssessedControls: number;
    compliancePercentage: number;
    riskScore: number;
    lastUpdated: string;
}

interface Control {
    id: string;
    name: string;
    description: string;
    family: string;
    status: 'compliant' | 'non_compliant' | 'in_progress' | 'not_assessed';
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    lastAssessed: string;
    nextAssessment: string;
    evidence: string[];
    issues: Issue[];
}

interface Issue {
    id: string;
    controlId: string;
    title: string;
    description: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    status: 'open' | 'in_progress' | 'resolved';
    createdAt: string;
    resolvedAt?: string;
    assignee?: string;
}

interface AuditEvent {
    id: string;
    timestamp: string;
    eventType: string;
    userId?: string;
    resource: string;
    action: string;
    details: Record<string, any>;
    ipAddress?: string;
}

export default function SOC2Dashboard() {
    const [summary, setSummary] = useState<ComplianceSummary | null>(null);
    const [controls, setControls] = useState<Control[]>([]);
    const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            setLoading(true);
            
            // Fetch compliance summary
            const summaryResponse = await fetch('/api/soc2/summary');
            const summaryData = await summaryResponse.json();
            
            if (summaryData.success) {
                setSummary(summaryData.data);
            }

            // Fetch controls
            const controlsResponse = await fetch('/api/soc2/controls');
            const controlsData = await controlsResponse.json();
            
            if (controlsData.success) {
                setControls(controlsData.data);
            }

            // Fetch audit events
            const auditResponse = await fetch('/api/soc2/audit-events?limit=10');
            const auditData = await auditResponse.json();
            
            if (auditData.success) {
                setAuditEvents(auditData.data);
            }

        } catch (err) {
            setError('Failed to load dashboard data');
            console.error('Dashboard error:', err);
        } finally {
            setLoading(false);
        }
    };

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
                        <p className="mt-4 text-gray-600">Loading SOC2 Dashboard...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container mx-auto p-6">
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            </div>
        );
    }

    return (
        <div className="container mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">SOC2 Compliance Dashboard</h1>
                    <p className="text-gray-600">Monitor and manage SOC2 compliance across your organization</p>
                </div>
                <div className="flex items-center space-x-2">
                    <Shield className="h-8 w-8 text-blue-600" />
                    <span className="text-sm text-gray-500">
                        Last updated: {summary ? new Date(summary.lastUpdated).toLocaleString() : 'Never'}
                    </span>
                </div>
            </div>

            {/* Summary Cards */}
            {summary && (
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
            )}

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
                                <p className="text-gray-600">Report generation coming soon...</p>
                                <p className="text-sm text-gray-500 mt-2">
                                    This will integrate with the Comply framework to generate audit-ready reports
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
