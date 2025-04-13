"use client";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Search, Filter, RefreshCw } from "lucide-react";

export function AuditLogsFilters() {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Filters</CardTitle>
				<CardDescription>Filter audit logs by various criteria</CardDescription>
			</CardHeader>
			<CardContent className='space-y-4'>
				<div className='space-y-2'>
					<Label htmlFor='search'>Search</Label>
					<div className='relative'>
						<Search className='absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground' />
						<Input id='search' placeholder='Search logs...' className='pl-8' />
					</div>
				</div>

				<div className='space-y-2'>
					<Label>Date Range</Label>
					<DateRangePicker />
				</div>

				<div className='space-y-2'>
					<Label htmlFor='event-type'>Event Type</Label>
					<Select defaultValue='all'>
						<SelectTrigger id='event-type'>
							<SelectValue placeholder='Select event type' />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value='all'>All Events</SelectItem>
							<SelectItem value='auth'>Authentication</SelectItem>
							<SelectItem value='data'>Data Access</SelectItem>
							<SelectItem value='config'>Configuration</SelectItem>
							<SelectItem value='agent'>Agent Operations</SelectItem>
							<SelectItem value='workflow'>Workflow Operations</SelectItem>
							<SelectItem value='api'>API Access</SelectItem>
							<SelectItem value='admin'>Admin Actions</SelectItem>
						</SelectContent>
					</Select>
				</div>

				<div className='space-y-2'>
					<Label htmlFor='user'>User</Label>
					<Select defaultValue='all'>
						<SelectTrigger id='user'>
							<SelectValue placeholder='Select user' />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value='all'>All Users</SelectItem>
							<SelectItem value='user_1'>Alex Johnson</SelectItem>
							<SelectItem value='user_2'>Sarah Williams</SelectItem>
							<SelectItem value='user_3'>Michael Brown</SelectItem>
							<SelectItem value='user_4'>Emily Davis</SelectItem>
							<SelectItem value='user_5'>David Wilson</SelectItem>
							<SelectItem value='system'>System</SelectItem>
						</SelectContent>
					</Select>
				</div>

				<div className='space-y-2'>
					<Label htmlFor='severity'>Severity</Label>
					<Select defaultValue='all'>
						<SelectTrigger id='severity'>
							<SelectValue placeholder='Select severity' />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value='all'>All Severities</SelectItem>
							<SelectItem value='critical'>Critical</SelectItem>
							<SelectItem value='high'>High</SelectItem>
							<SelectItem value='medium'>Medium</SelectItem>
							<SelectItem value='low'>Low</SelectItem>
							<SelectItem value='info'>Informational</SelectItem>
						</SelectContent>
					</Select>
				</div>

				<div className='space-y-2'>
					<Label className='text-base'>Additional Filters</Label>
					<div className='space-y-2'>
						<div className='flex items-center space-x-2'>
							<Checkbox id='failed' />
							<Label htmlFor='failed' className='text-sm font-normal'>
								Failed Events Only
							</Label>
						</div>
						<div className='flex items-center space-x-2'>
							<Checkbox id='admin-actions' />
							<Label htmlFor='admin-actions' className='text-sm font-normal'>
								Admin Actions Only
							</Label>
						</div>
						<div className='flex items-center space-x-2'>
							<Checkbox id='api-access' />
							<Label htmlFor='api-access' className='text-sm font-normal'>
								API Access Only
							</Label>
						</div>
					</div>
				</div>

				<div className='flex gap-2 pt-2'>
					<Button className='flex-1'>
						<Filter className='mr-2 h-4 w-4' />
						Apply Filters
					</Button>
					<Button variant='outline' size='icon'>
						<RefreshCw className='h-4 w-4' />
					</Button>
				</div>
			</CardContent>
		</Card>
	);
}
