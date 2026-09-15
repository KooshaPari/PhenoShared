import { Button } from "@/components/ui/button";
import { Download, RefreshCw } from "lucide-react";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { addDays } from "date-fns";

export function WorkflowLogsHeader() {
	return (
		<div className='flex flex-col md:flex-row justify-between items-start md:items-center gap-4'>
			<div>
				<h1 className='text-2xl font-bold tracking-tight'>
					Workflow Execution Logs
				</h1>
				<p className='text-muted-foreground'>
					Track and analyze workflow executions
				</p>
			</div>
			<div className='flex flex-col sm:flex-row gap-4 w-full md:w-auto'>
				<DateRangePicker
					className='w-full sm:w-auto'
					defaultDate={{
						from: addDays(new Date(), -7),
						to: new Date(),
					}}
				/>
				<div className='flex gap-2'>
					<Button variant='outline' size='icon'>
						<RefreshCw className='h-4 w-4' />
					</Button>
					<Button variant='outline'>
						<Download className='mr-2 h-4 w-4' />
						Export
					</Button>
				</div>
			</div>
		</div>
	);
}
