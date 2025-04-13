import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

// Mock forecast data
const forecastData = [
	{ month: "Jan", actual: 11000, forecast: 11000 },
	{ month: "Feb", actual: 11500, forecast: 11500 },
	{ month: "Mar", actual: 12300, forecast: 12300 },
	{ month: "Apr", actual: 11700, forecast: 11700 },
	{ month: "May", actual: 12700, forecast: 12700 },
	{ month: "Jun", actual: 13200, forecast: 13200 },
	{ month: "Jul", actual: null, forecast: 13800 },
	{ month: "Aug", actual: null, forecast: 14500 },
	{ month: "Sep", actual: null, forecast: 15200 },
	{ month: "Oct", actual: null, forecast: 16000 },
	{ month: "Nov", actual: null, forecast: 16800 },
	{ month: "Dec", actual: null, forecast: 17500 },
];

export function CostForecast() {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Cost Forecast</CardTitle>
				<CardDescription>Projected costs for the next 6 months</CardDescription>
			</CardHeader>
			<CardContent>
				<div className='h-[300px] flex items-center justify-center bg-muted rounded-md mb-4'>
					<div className='text-center'>
						<p className='text-sm text-muted-foreground'>
							Cost forecast chart would render here
						</p>
						<p className='text-xs text-muted-foreground mt-2'>
							Showing actual and projected costs for the year
						</p>
						<div className='flex items-center justify-center gap-4 mt-4'>
							<div className='flex items-center'>
								<div className='w-3 h-3 rounded-full bg-blue-500 mr-2'></div>
								<span className='text-sm'>Actual</span>
							</div>
							<div className='flex items-center'>
								<div className='w-3 h-3 rounded-full bg-purple-500 mr-2'></div>
								<span className='text-sm'>Forecast</span>
							</div>
						</div>
					</div>
				</div>
				<div className='mt-4 grid grid-cols-3 gap-4 text-center'>
					<div>
						<div className='text-sm font-medium text-muted-foreground'>
							Current Monthly
						</div>
						<div className='text-xl font-bold'>$13,200</div>
					</div>
					<div>
						<div className='text-sm font-medium text-muted-foreground'>
							Projected EOY
						</div>
						<div className='text-xl font-bold'>$17,500</div>
					</div>
					<div>
						<div className='text-sm font-medium text-muted-foreground'>
							YoY Growth
						</div>
						<div className='text-xl font-bold text-amber-500'>+32%</div>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
