import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { addDays } from "date-fns";

export function AnalyticsHeader() {
	return (
		<div className='flex flex-col md:flex-row justify-between items-start md:items-center gap-4'>
			<div>
				<h1 className='text-2xl font-bold tracking-tight'>Analytics</h1>
				<p className='text-muted-foreground'>
					Monitor agent performance and system metrics
				</p>
			</div>
			<div className='flex flex-col sm:flex-row gap-4 w-full md:w-auto'>
				<DateRangePicker
					className='w-full sm:w-auto'
					defaultDate={{
						from: addDays(new Date(), -30),
						to: new Date(),
					}}
				/>
				<Button variant='outline'>
					<Download className='mr-2 h-4 w-4' />
					Export
				</Button>
			</div>
		</div>
	);
}
