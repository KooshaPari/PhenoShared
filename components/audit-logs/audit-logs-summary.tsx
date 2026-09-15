"use client";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	BadgeAlertIcon as Alert,
	UserCheck,
	FileText,
	Settings,
	AlertTriangle,
	ShieldCheck,
} from "lucide-react";

export function AuditLogsSummary() {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Summary</CardTitle>
				<CardDescription>Audit log statistics</CardDescription>
			</CardHeader>
			<CardContent className='space-y-4'>
				<div className='space-y-2'>
					<div className='flex items-center justify-between'>
						<div className='flex items-center gap-2'>
							<Alert className='h-4 w-4 text-red-500' />
							<span className='text-sm'>Critical Events</span>
						</div>
						<span className='font-medium'>3</span>
					</div>
					<div className='flex items-center justify-between'>
						<div className='flex items-center gap-2'>
							<AlertTriangle className='h-4 w-4 text-amber-500' />
							<span className='text-sm'>High Severity</span>
						</div>
						<span className='font-medium'>12</span>
					</div>
					<div className='flex items-center justify-between'>
						<div className='flex items-center gap-2'>
							<ShieldCheck className='h-4 w-4 text-blue-500' />
							<span className='text-sm'>Security Events</span>
						</div>
						<span className='font-medium'>28</span>
					</div>
					<div className='flex items-center justify-between'>
						<div className='flex items-center gap-2'>
							<UserCheck className='h-4 w-4 text-green-500' />
							<span className='text-sm'>Authentication</span>
						</div>
						<span className='font-medium'>45</span>
					</div>
					<div className='flex items-center justify-between'>
						<div className='flex items-center gap-2'>
							<Settings className='h-4 w-4 text-purple-500' />
							<span className='text-sm'>Configuration</span>
						</div>
						<span className='font-medium'>32</span>
					</div>
					<div className='flex items-center justify-between'>
						<div className='flex items-center gap-2'>
							<FileText className='h-4 w-4 text-gray-500' />
							<span className='text-sm'>Data Access</span>
						</div>
						<span className='font-medium'>87</span>
					</div>
				</div>

				<div className='pt-2 border-t'>
					<div className='flex items-center justify-between'>
						<span className='text-sm font-medium'>Total Events</span>
						<span className='font-medium'>207</span>
					</div>
					<div className='text-xs text-muted-foreground mt-1'>Last 7 days</div>
				</div>
			</CardContent>
		</Card>
	);
}
