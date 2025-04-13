"use client";

import { useState, useEffect } from "react";
import { AgentCard } from "@/components/agent-card";
import { mockAgents } from "@/lib/db";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Plus } from "lucide-react";

export function AgentsList() {
	// Use client-side state for agents
	const [agents, setAgents] = useState([]);

	// Fetch agents on component mount
	useEffect(() => {
		setAgents(mockAgents);
	}, []);

	return (
		<div className='space-y-4'>
			<div className='flex flex-col sm:flex-row gap-4'>
				<div className='relative flex-1'>
					<Search className='absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground' />
					<Input placeholder='Search agents...' className='pl-8' />
				</div>
				<Button>
					<Plus className='mr-2 h-4 w-4' />
					New Agent
				</Button>
			</div>

			<div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'>
				{agents.map((agent) => (
					<AgentCard key={agent.id} agent={agent} />
				))}

				{agents.length === 0 && (
					<div className='col-span-full flex justify-center p-8 border rounded-lg'>
						<div className='text-center'>
							<h3 className='text-lg font-medium'>No agents found</h3>
							<p className='text-muted-foreground'>
								Try adjusting your search or create a new agent
							</p>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
