"use client";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	MoreHorizontal,
	AlertCircle,
	AlertTriangle,
	Info,
	CheckCircle,
	FileText,
	ExternalLink,
} from "lucide-react";

// Mock audit logs data
const auditLogs = [
	{
		id: "log_1",
		timestamp: "2023-06-16T11:45:00Z",
		user: "Alex Johnson",
		event: "User Login",
		category: "Authentication",
		severity: "info",
		status: "success",
		ip: "192.168.1.100",
		details: "Successful login from Chrome on Windows",
	},
	{
		id: "log_2",
		timestamp: "2023-06-16T11:30:00Z",
		user: "Sarah Williams",
		event: "Agent Configuration Changed",
		category: "Configuration",
		severity: "medium",
		status: "success",
		ip: "192.168.1.101",
		details: "Modified Customer Support Agent settings",
	},
	{
		id: "log_3",
		timestamp: "2023-06-16T11:15:00Z",
		user: "System",
		event: "API Key Created",
		category: "Security",
		severity: "high",
		status: "success",
		ip: "192.168.1.1",
		details: "New API key generated for Production environment",
	},
	{
		id: "log_4",
		timestamp: "2023-06-16T11:00:00Z",
		user: "Michael Brown",
		event: "Sensitive Data Access",
		category: "Data Access",
		severity: "high",
		status: "success",
		ip: "192.168.1.102",
		details: "Accessed customer financial records",
	},
	{
		id: "log_5",
		timestamp: "2023-06-16T10:45:00Z",
		user: "Unknown",
		event: "Failed Login Attempt",
		category: "Authentication",
		severity: "critical",
		status: "failed",
		ip: "203.0.113.42",
		details: "Multiple failed login attempts for admin account",
	},
	{
		id: "log_6",
		timestamp: "2023-06-16T10:30:00Z",
		user: "Emily Davis",
		event: "Workflow Execution",
		category: "Operation",
		severity: "info",
		status: "success",
		ip: "192.168.1.103",
		details: "Executed Customer Onboarding workflow",
	},
	{
		id: "log_7",
		timestamp: "2023-06-16T10:15:00Z",
		user: "David Wilson",
		event: "Agent Deployment",
		category: "Deployment",
		severity: "medium",
		status: "success",
		ip: "192.168.1.104",
		details: "Deployed Data Analysis Agent to production",
	},
	{
		id: "log_8",
		timestamp: "2023-06-16T10:00:00Z",
		user: "System",
		event: "Backup Created",
		category: "System",
		severity: "info",
		status: "success",
		ip: "192.168.1.1",
		details: "Automatic daily backup completed successfully",
	},
	{
		id: "log_9",
		timestamp: "2023-06-16T09:45:00Z",
		user: "Alex Johnson",
		event: "User Permission Changed",
		category: "Security",
		severity: "high",
		status: "success",
		ip: "192.168.1.100",
		details: "Elevated permissions for Sarah Williams to Admin",
	},
	{
		id: "log_10",
		timestamp: "2023-06-16T09:30:00Z",
		user: "System",
		event: "API Rate Limit Exceeded",
		category: "API",
		severity: "medium",
		status: "failed",
		ip: "198.51.100.23",
		details: "Rate limit exceeded for Development API key",
	},
];

// Format timestamp
const formatTimestamp = (timestamp: string) => {
	const date = new Date(timestamp);
	return date.toLocaleString();
};

// Get severity badge
const getSeverityBadge = (severity: string) => {
	switch (severity) {
		case "critical":
			return (
				<Badge variant='destructive' className='flex items-center gap-1'>
					<AlertCircle className='h-3 w-3' /> Critical
				</Badge>
			);
		case "high":
			return (
				<Badge
					variant='destructive'
					className='bg-amber-500 hover:bg-amber-500/80 flex items-center gap-1'>
					<AlertTriangle className='h-3 w-3' /> High
				</Badge>
			);
		case "medium":
			return (
				<Badge
					variant='outline'
					className='bg-yellow-500/10 text-yellow-500 border-yellow-500/20 flex items-center gap-1'>
					<AlertTriangle className='h-3 w-3' /> Medium
				</Badge>
			);
		case "low":
			return (
				<Badge
					variant='outline'
					className='bg-blue-500/10 text-blue-500 border-blue-500/20 flex items-center gap-1'>
					<Info className='h-3 w-3' /> Low
				</Badge>
			);
		default:
			return (
				<Badge variant='outline' className='flex items-center gap-1'>
					<Info className='h-3 w-3' /> Info
				</Badge>
			);
	}
};

// Get status badge
const getStatusBadge = (status: string) => {
	switch (status) {
		case "success":
			return (
				<Badge
					variant='outline'
					className='bg-green-500/10 text-green-500 border-green-500/20 flex items-center gap-1'>
					<CheckCircle className='h-3 w-3' /> Success
				</Badge>
			);
		case "failed":
			return (
				<Badge
					variant='outline'
					className='bg-red-500/10 text-red-500 border-red-500/20 flex items-center gap-1'>
					<AlertCircle className='h-3 w-3' /> Failed
				</Badge>
			);
		default:
			return (
				<Badge variant='outline' className='flex items-center gap-1'>
					<Info className='h-3 w-3' /> {status}
				</Badge>
			);
	}
};

export function AuditLogsList() {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Audit Logs</CardTitle>
				<CardDescription>
					Detailed record of all system activities
				</CardDescription>
			</CardHeader>
			<CardContent>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Timestamp</TableHead>
							<TableHead>User</TableHead>
							<TableHead>Event</TableHead>
							<TableHead>Category</TableHead>
							<TableHead>Severity</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className='text-right'>Actions</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{auditLogs.map((log) => (
							<TableRow key={log.id}>
								<TableCell>{formatTimestamp(log.timestamp)}</TableCell>
								<TableCell>{log.user}</TableCell>
								<TableCell>{log.event}</TableCell>
								<TableCell>
									<Badge variant='outline'>{log.category}</Badge>
								</TableCell>
								<TableCell>{getSeverityBadge(log.severity)}</TableCell>
								<TableCell>{getStatusBadge(log.status)}</TableCell>
								<TableCell className='text-right'>
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<Button variant='ghost' className='h-8 w-8 p-0'>
												<span className='sr-only'>Open menu</span>
												<MoreHorizontal className='h-4 w-4' />
											</Button>
										</DropdownMenuTrigger>
										<DropdownMenuContent align='end'>
											<DropdownMenuLabel>Actions</DropdownMenuLabel>
											<DropdownMenuItem>
												<FileText className='mr-2 h-4 w-4' /> View Details
											</DropdownMenuItem>
											<DropdownMenuItem>
												<ExternalLink className='mr-2 h-4 w-4' /> Export
											</DropdownMenuItem>
											<DropdownMenuSeparator />
											<DropdownMenuItem>
												<AlertTriangle className='mr-2 h-4 w-4' /> Flag for
												Review
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	);
}
