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
            case 'compliant': return 'bg-green-500/80';
            case 'non_compliant': return 'bg-red-500/80';
            case 'in_progress': return 'bg-yellow-500/80';
            case 'not_assessed': return 'bg-gray-500/80';
            default: return 'bg-gray-500/80';
        }
    };

    const getRiskColor = (risk: string) => {
        switch (risk) {
            case 'low': return 'text-green-400';
            case 'medium': return 'text-yellow-400';
            case 'high': return 'text-orange-400';
            case 'critical': return 'text-red-400';
            default: return 'text-gray-400';
        }
    };

    const getFamilyIcon = (family: string) => {
        switch (family) {
            case 'CC1': return <Users className="h-6 w-6 text-white" />;
            case 'CC2': return <FileText className="h-6 w-6 text-white" />;
            case 'CC3': return <AlertTriangle className="h-6 w-6 text-white" />;
            case 'CC4': return <Activity className="h-6 w-6 text-white" />;
            case 'CC5': return <Settings className="h-6 w-6 text-white" />;
            case 'CC6': return <Lock className="h-6 w-6 text-white" />;
            case 'CC7': return <Monitor className="h-6 w-6 text-white" />;
            case 'CC8': return <TrendingUp className="h-6 w-6 text-white" />;
            default: return <Shield className="h-6 w-6 text-white" />;
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
                <div className="text-center space-y-8">
                    <div className="animate-spin rounded-full h-16 w-16 border-4 border-white/20 border-t-white mx-auto"></div>
                    <div className="space-y-2">
                        <h2 className="text-2xl font-black text-white uppercase tracking-wider">
                            LOADING SOC2 DASHBOARD
                        </h2>
                        <p className="text-white/70 uppercase tracking-wide font-bold">
                            INITIALIZING COMPLIANCE MONITORING...
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0f0f0f] text-white">
            {/* Hero Section */}
            <div className="bg-[url('/../../../nodesbackground.jpg')] bg-cover bg-center relative">
                <div className="absolute inset-0 bg-black/80" />
                <div className="relative z-10 container mx-auto px-4 py-24">
                    <div className="text-center space-y-8">
                        <div className="flex items-center justify-center space-x-4 mb-8">
                            <Shield className="h-16 w-16 text-white" />
                            <h1 className="text-[48px] md:text-[64px] lg:text-[80px] font-black leading-none text-white uppercase">
                                SOC2 COMPLIANCE
                            </h1>
                        </div>
                        <p className="text-xl md:text-2xl font-bold text-white/90 uppercase tracking-wider">
                            ENTERPRISE-GRADE SECURITY MONITORING
                        </p>

                        {/* Demo Notice */}
                        <Alert className="max-w-2xl mx-auto bg-white/10 border-white/20 text-white">
                            <Shield className="h-4 w-4" />
                            <AlertTitle className="text-white">COMPLIANCE DASHBOARD DEMO</AlertTitle>
                            <AlertDescription className="text-white/80">
                                Real-time SOC2 compliance monitoring with automated risk assessment.
                                <a href="/soc2" className="ml-2 inline-flex items-center text-blue-400 hover:text-blue-300 font-semibold">
                                    VIEW LIVE DASHBOARD <ExternalLink className="h-3 w-3 ml-1" />
                                </a>
                            </AlertDescription>
                        </Alert>
                    </div>
                </div>
                <div className="absolute bottom-0 left-0 w-full h-1 bg-white" />
            </div>

            {/* Main Dashboard */}
            <div className="container mx-auto px-4 py-16 space-y-12">

                {/* Compliance Metrics */}
                <div className="space-y-8">
                    <div className="text-center">
                        <h2 className="text-[32px] md:text-[48px] font-black text-white uppercase tracking-wider mb-4">
                            COMPLIANCE STATUS
                        </h2>
                        <p className="text-white/70 text-lg uppercase tracking-wide">
                            REAL-TIME SECURITY MONITORING & RISK ASSESSMENT
                        </p>
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                        {/* Compliance Score */}
                        <Card className="bg-gradient-to-br from-green-900/20 to-green-800/20 border-green-500/30 backdrop-blur-sm">
                            <CardHeader className="pb-4">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-green-400 font-black uppercase tracking-wider text-sm">
                                        COMPLIANCE SCORE
                                    </CardTitle>
                                    <CheckCircle className="h-6 w-6 text-green-400" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="text-[48px] font-black text-white mb-4">
                                    {summary.compliancePercentage.toFixed(1)}%
                                </div>
                                <Progress
                                    value={summary.compliancePercentage}
                                    className="h-3 bg-green-900/30"
                                />
                                <p className="text-green-300 text-xs uppercase tracking-wide mt-2 font-bold">
                                    ENTERPRISE READY
                                </p>
                            </CardContent>
                        </Card>

                        {/* Risk Score */}
                        <Card className="bg-gradient-to-br from-orange-900/20 to-orange-800/20 border-orange-500/30 backdrop-blur-sm">
                            <CardHeader className="pb-4">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-orange-400 font-black uppercase tracking-wider text-sm">
                                        RISK SCORE
                                    </CardTitle>
                                    <AlertTriangle className="h-6 w-6 text-orange-400" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="text-[48px] font-black text-white mb-4">
                                    {summary.riskScore}<span className="text-2xl">/100</span>
                                </div>
                                <Progress
                                    value={summary.riskScore}
                                    className="h-3 bg-orange-900/30"
                                />
                                <p className="text-orange-300 text-xs uppercase tracking-wide mt-2 font-bold">
                                    LOW RISK
                                </p>
                            </CardContent>
                        </Card>

                        {/* Total Controls */}
                        <Card className="bg-gradient-to-br from-blue-900/20 to-blue-800/20 border-blue-500/30 backdrop-blur-sm">
                            <CardHeader className="pb-4">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-blue-400 font-black uppercase tracking-wider text-sm">
                                        TOTAL CONTROLS
                                    </CardTitle>
                                    <Shield className="h-6 w-6 text-blue-400" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="text-[48px] font-black text-white mb-4">
                                    {summary.totalControls}
                                </div>
                                <div className="space-y-1">
                                    <p className="text-blue-300 text-xs uppercase tracking-wide font-bold">
                                        {summary.compliantControls} COMPLIANT
                                    </p>
                                    <p className="text-red-300 text-xs uppercase tracking-wide font-bold">
                                        {summary.nonCompliantControls} NON-COMPLIANT
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* In Progress */}
                        <Card className="bg-gradient-to-br from-yellow-900/20 to-yellow-800/20 border-yellow-500/30 backdrop-blur-sm">
                            <CardHeader className="pb-4">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-yellow-400 font-black uppercase tracking-wider text-sm">
                                        IN PROGRESS
                                    </CardTitle>
                                    <Clock className="h-6 w-6 text-yellow-400" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="text-[48px] font-black text-white mb-4">
                                    {summary.inProgressControls}
                                </div>
                                <div className="space-y-1">
                                    <p className="text-yellow-300 text-xs uppercase tracking-wide font-bold">
                                        ACTIVE ASSESSMENTS
                                    </p>
                                    <p className="text-gray-400 text-xs uppercase tracking-wide font-bold">
                                        {summary.notAssessedControls} NOT ASSESSED
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Main Content */}
                <div className="space-y-8">
                    <div className="text-center">
                        <h2 className="text-[32px] md:text-[40px] font-black text-white uppercase tracking-wider mb-4">
                            SECURITY CONTROLS
                        </h2>
                        <p className="text-white/70 text-lg uppercase tracking-wide">
                            SOC2 TRUST SERVICE CRITERIA MONITORING
                        </p>
                    </div>

                    <Tabs defaultValue="controls" className="space-y-8">
                        <TabsList className="bg-black/50 border border-white/20 p-2">
                            <TabsTrigger
                                value="controls"
                                className="data-[state=active]:bg-white data-[state=active]:text-black font-black uppercase tracking-wider"
                            >
                                CONTROLS
                            </TabsTrigger>
                            <TabsTrigger
                                value="audit"
                                className="data-[state=active]:bg-white data-[state=active]:text-black font-black uppercase tracking-wider"
                            >
                                AUDIT TRAIL
                            </TabsTrigger>
                            <TabsTrigger
                                value="reports"
                                className="data-[state=active]:bg-white data-[state=active]:text-black font-black uppercase tracking-wider"
                            >
                                REPORTS
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="controls" className="space-y-6">
                            <div className="space-y-6">
                                {controls.map((control) => (
                                    <Card key={control.id} className="bg-black/30 border-white/20 backdrop-blur-sm">
                                        <CardContent className="p-6">
                                            <div className="flex items-start justify-between">
                                                <div className="flex items-start space-x-4">
                                                    <div className="p-3 rounded-lg bg-white/10">
                                                        {getFamilyIcon(control.family)}
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="flex items-center space-x-3 mb-3">
                                                            <h3 className="text-xl font-black text-white uppercase tracking-wider">
                                                                {control.id}
                                                            </h3>
                                                            <Badge
                                                                variant="outline"
                                                                className={`${getStatusColor(control.status)} text-white border-0 font-black uppercase tracking-wider`}
                                                            >
                                                                {control.status.replace('_', ' ')}
                                                            </Badge>
                                                            <span className={`text-sm font-black uppercase tracking-wider ${getRiskColor(control.riskLevel)}`}>
                                                                {control.riskLevel} RISK
                                                            </span>
                                                        </div>
                                                        <h4 className="text-lg font-bold text-white/90 mb-2">
                                                            {control.name}
                                                        </h4>
                                                        <p className="text-white/70 text-sm mb-4">
                                                            {control.description}
                                                        </p>

                                                        {control.issues.length > 0 && (
                                                            <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4">
                                                                <p className="text-red-400 font-black uppercase tracking-wider text-sm mb-2">
                                                                    {control.issues.length} OPEN ISSUE{control.issues.length !== 1 ? 'S' : ''}
                                                                </p>
                                                                {control.issues.map((issue) => (
                                                                    <div key={issue.id} className="text-red-300 text-sm mb-1">
                                                                        • {issue.title}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="text-right text-white/60 text-sm">
                                                    <p className="font-bold uppercase tracking-wide">
                                                        LAST: {new Date(control.lastAssessed).toLocaleDateString()}
                                                    </p>
                                                    <p className="font-bold uppercase tracking-wide">
                                                        NEXT: {new Date(control.nextAssessment).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </TabsContent>

                        <TabsContent value="audit" className="space-y-6">
                            <Card className="bg-black/30 border-white/20 backdrop-blur-sm">
                                <CardHeader className="border-b border-white/20">
                                    <CardTitle className="text-2xl font-black text-white uppercase tracking-wider">
                                        AUDIT TRAIL
                                    </CardTitle>
                                    <CardDescription className="text-white/70 uppercase tracking-wide font-bold">
                                        REAL-TIME SYSTEM ACCESS & CHANGE MONITORING
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="space-y-4">
                                        {auditEvents.map((event) => (
                                            <div key={event.id} className="bg-white/5 border border-white/10 rounded-lg p-4">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center space-x-4">
                                                        <div className="p-2 rounded-lg bg-blue-500/20">
                                                            <Activity className="h-5 w-5 text-blue-400" />
                                                        </div>
                                                        <div>
                                                            <p className="text-white font-bold uppercase tracking-wide">
                                                                {event.eventType.replace('_', ' ')} - {event.resource}
                                                            </p>
                                                            <p className="text-white/60 text-sm uppercase tracking-wide">
                                                                USER: {event.userId || 'SYSTEM'} | ACTION: {event.action}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="text-right text-white/60 text-sm">
                                                        <p className="font-bold uppercase tracking-wide">
                                                            {new Date(event.timestamp).toLocaleString()}
                                                        </p>
                                                        {event.ipAddress && (
                                                            <p className="font-bold uppercase tracking-wide">
                                                                IP: {event.ipAddress}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="reports" className="space-y-6">
                            <Card className="bg-black/30 border-white/20 backdrop-blur-sm">
                                <CardHeader className="border-b border-white/20">
                                    <CardTitle className="text-2xl font-black text-white uppercase tracking-wider">
                                        COMPLIANCE REPORTS
                                    </CardTitle>
                                    <CardDescription className="text-white/70 uppercase tracking-wide font-bold">
                                        AUDIT-READY DOCUMENTATION & EVIDENCE COLLECTION
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="p-12">
                                    <div className="text-center space-y-6">
                                        <div className="p-8 rounded-lg bg-white/5 border border-white/10">
                                            <FileText className="h-16 w-16 text-white/60 mx-auto mb-6" />
                                            <h3 className="text-2xl font-black text-white uppercase tracking-wider mb-4">
                                                ENTERPRISE REPORTING
                                            </h3>
                                            <p className="text-white/70 text-lg uppercase tracking-wide font-bold mb-4">
                                                AUTOMATED COMPLIANCE DOCUMENTATION
                                            </p>
                                            <p className="text-white/60 uppercase tracking-wide font-bold">
                                                INTEGRATES WITH STRONGDM/COMPLY FRAMEWORK
                                            </p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                </div>
            </div>
        </div>
    );
}
