"use client";

import { Button } from "@/components/ui/button";
import { Download, FileText } from "lucide-react";

export function AuditLogsHeader() {
	return (
		<div className='flex flex-col md:flex-row justify-between items-start md:items-center gap-4'>
			<div>
				<h1 className='text-2xl font-bold tracking-tight'>Audit Logs</h1>
				<p className='text-muted-foreground'>
					Track all system activities for security and compliance
				</p>
			</div>
			<div className='flex gap-2'>
				<Button variant='outline'>
					<FileText className='mr-2 h-4 w-4' />
					Generate Report
				</Button>
				<Button>
					<Download className='mr-2 h-4 w-4' />
					Export Logs
				</Button>
			</div>
		</div>
	);
}
