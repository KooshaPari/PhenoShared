import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Mock cost breakdown data
const costByModelData = [
	{ name: "GPT-4o", value: 5250, color: "#3b82f6" },
	{ name: "Claude 3 Opus", value: 3800, color: "#8b5cf6" },
	{ name: "Llama 3 70B", value: 1850, color: "#10b981" },
	{ name: "DALL-E 3", value: 1200, color: "#f97316" },
	{ name: "Whisper", value: 745, color: "#6366f1" },
];

const costByServiceData = [
	{ name: "Model Inference", value: 8500, color: "#3b82f6" },
	{ name: "Data Storage", value: 1200, color: "#8b5cf6" },
	{ name: "API Requests", value: 950, color: "#10b981" },
	{ name: "Compute Resources", value: 1800, color: "#f97316" },
	{ name: "Network Transfer", value: 395, color: "#6366f1" },
];

const costByAgentData = [
	{ name: "Customer Support", value: 3200, color: "#3b82f6" },
	{ name: "Data Analysis", value: 2800, color: "#8b5cf6" },
	{ name: "Content Generation", value: 2400, color: "#10b981" },
	{ name: "Research Assistant", value: 1950, color: "#f97316" },
	{ name: "Code Assistant", value: 1600, color: "#6366f1" },
	{ name: "Other Agents", value: 895, color: "#94a3b8" },
];

const costTrendData = [
	{ name: "Jan", models: 8200, services: 2800, total: 11000 },
	{ name: "Feb", models: 8500, services: 3000, total: 11500 },
	{ name: "Mar", models: 9200, services: 3100, total: 12300 },
	{ name: "Apr", models: 8800, services: 2900, total: 11700 },
	{ name: "May", models: 9500, services: 3200, total: 12700 },
	{ name: "Jun", models: 9800, services: 3400, total: 13200 },
];

export function CostBreakdown() {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Cost Breakdown</CardTitle>
				<CardDescription>
					Analyze your costs by different categories
				</CardDescription>
			</CardHeader>
			<CardContent>
				<Tabs defaultValue='models'>
					<TabsList className='grid grid-cols-4 mb-4'>
						<TabsTrigger value='models'>By Model</TabsTrigger>
						<TabsTrigger value='services'>By Service</TabsTrigger>
						<TabsTrigger value='agents'>By Agent</TabsTrigger>
						<TabsTrigger value='trend'>Cost Trend</TabsTrigger>
					</TabsList>
					<TabsContent value='models'>
						<div className='grid grid-cols-1 md:grid-cols-2 gap-8'>
							<div className='flex items-center justify-center p-8 bg-muted rounded-md'>
								<div className='text-center'>
									<p className='text-sm text-muted-foreground'>
										Chart visualization would render here
									</p>
								</div>
							</div>
							<div className='flex flex-col justify-center'>
								<div className='flex flex-col gap-2'>
									{costByModelData.map((item) => (
										<div
											key={item.name}
											className='flex items-center justify-between'>
											<div className='flex items-center text-sm'>
												<div
													className='mr-2 h-4 w-4 rounded-full'
													style={{ backgroundColor: item.color }}
												/>
												<span>{item.name}</span>
											</div>
											<div className='flex items-center gap-2'>
												<span className='font-medium'>
													${item.value.toLocaleString()}
												</span>
												<span className='text-xs text-muted-foreground'>
													(
													{(
														(item.value /
															costByModelData.reduce(
																(acc, curr) => acc + curr.value,
																0
															)) *
														100
													).toFixed(1)}
													%)
												</span>
											</div>
										</div>
									))}
								</div>
								<div className='mt-4 pt-4 border-t'>
									<div className='flex items-center justify-between'>
										<span className='font-medium'>Total</span>
										<span className='font-bold'>
											$
											{costByModelData
												.reduce((acc, curr) => acc + curr.value, 0)
												.toLocaleString()}
										</span>
									</div>
								</div>
							</div>
						</div>
					</TabsContent>
					<TabsContent value='services'>
						<div className='grid grid-cols-1 md:grid-cols-2 gap-8'>
							<div className='flex items-center justify-center p-8 bg-muted rounded-md'>
								<div className='text-center'>
									<p className='text-sm text-muted-foreground'>
										Chart visualization would render here
									</p>
								</div>
							</div>
							<div className='flex flex-col justify-center'>
								<div className='flex flex-col gap-2'>
									{costByServiceData.map((item) => (
										<div
											key={item.name}
											className='flex items-center justify-between'>
											<div className='flex items-center text-sm'>
												<div
													className='mr-2 h-4 w-4 rounded-full'
													style={{ backgroundColor: item.color }}
												/>
												<span>{item.name}</span>
											</div>
											<div className='flex items-center gap-2'>
												<span className='font-medium'>
													${item.value.toLocaleString()}
												</span>
												<span className='text-xs text-muted-foreground'>
													(
													{(
														(item.value /
															costByServiceData.reduce(
																(acc, curr) => acc + curr.value,
																0
															)) *
														100
													).toFixed(1)}
													%)
												</span>
											</div>
										</div>
									))}
								</div>
								<div className='mt-4 pt-4 border-t'>
									<div className='flex items-center justify-between'>
										<span className='font-medium'>Total</span>
										<span className='font-bold'>
											$
											{costByServiceData
												.reduce((acc, curr) => acc + curr.value, 0)
												.toLocaleString()}
										</span>
									</div>
								</div>
							</div>
						</div>
					</TabsContent>
					<TabsContent value='agents'>
						<div className='grid grid-cols-1 md:grid-cols-2 gap-8'>
							<div className='flex items-center justify-center p-8 bg-muted rounded-md'>
								<div className='text-center'>
									<p className='text-sm text-muted-foreground'>
										Chart visualization would render here
									</p>
								</div>
							</div>
							<div className='flex flex-col justify-center'>
								<div className='flex flex-col gap-2'>
									{costByAgentData.map((item) => (
										<div
											key={item.name}
											className='flex items-center justify-between'>
											<div className='flex items-center text-sm'>
												<div
													className='mr-2 h-4 w-4 rounded-full'
													style={{ backgroundColor: item.color }}
												/>
												<span>{item.name}</span>
											</div>
											<div className='flex items-center gap-2'>
												<span className='font-medium'>
													${item.value.toLocaleString()}
												</span>
												<span className='text-xs text-muted-foreground'>
													(
													{(
														(item.value /
															costByAgentData.reduce(
																(acc, curr) => acc + curr.value,
																0
															)) *
														100
													).toFixed(1)}
													%)
												</span>
											</div>
										</div>
									))}
								</div>
								<div className='mt-4 pt-4 border-t'>
									<div className='flex items-center justify-between'>
										<span className='font-medium'>Total</span>
										<span className='font-bold'>
											$
											{costByAgentData
												.reduce((acc, curr) => acc + curr.value, 0)
												.toLocaleString()}
										</span>
									</div>
								</div>
							</div>
						</div>
					</TabsContent>
					<TabsContent value='trend'>
						<div className='flex items-center justify-center p-8 bg-muted rounded-md'>
							<div className='text-center'>
								<p className='text-sm text-muted-foreground'>
									Cost trend chart would render here
								</p>
								<p className='text-xs text-muted-foreground mt-2'>
									Showing data from Jan to Jun
								</p>
							</div>
						</div>
					</TabsContent>
				</Tabs>
			</CardContent>
		</Card>
	);
}
