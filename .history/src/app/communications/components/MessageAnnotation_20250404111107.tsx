"use client";

import React from "react";
import { Badge } from "../../../components/ui/badge.js";
import {
	CheckCircle2,
	AlertCircle,
	Clock,
	Workflow,
	Briefcase,
	Bot,
} from "lucide-react";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "../../../components/ui/tooltip.js";

export interface AnnotationProps {
	type?: "task" | "workflow" | "project" | "agent";
	id?: string;
	name?: string;
	status?: string;
	onClick?: () => void;
}

export function MessageAnnotation({
	type,
	id,
	name,
	status,
	onClick,
}: AnnotationProps) {
	const getAnnotationColor = (type?: string, status?: string) => {
		if (!type) return "bg-gray-500/10 text-gray-500 border-gray-500/30";
		if (type === "task") {
			switch (status) {
				case "completed":
					return "bg-green-500/10 text-green-500 border-green-500/30";
				case "in_progress":
					return "bg-blue-500/10 text-blue-500 border-blue-500/30";
				case "blocked":
					return "bg-red-500/10 text-red-500 border-red-500/30";
				case "pending":
					return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
				default:
					return "bg-gray-500/10 text-gray-500 border-gray-500/30";
			}
		} else if (type === "workflow") {
			switch (status) {
				case "active":
					return "bg-purple-500/10 text-purple-500 border-purple-500/30";
				case "paused":
					return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
				case "completed":
					return "bg-green-500/10 text-green-500 border-green-500/30";
				default:
					return "bg-gray-500/10 text-gray-500 border-gray-500/30";
			}
		} else if (type === "project") {
			switch (status) {
				case "active":
					return "bg-[#7ebab5]/10 text-[#7ebab5] border-[#7ebab5]/30";
				case "completed":
					return "bg-green-500/10 text-green-500 border-green-500/30";
				case "on_hold":
					return "bg-yellow-500/10 text-yellow-500 border-yellow-500/30";
				default:
					return "bg-gray-500/10 text-gray-500 border-gray-500/30";
			}
		} else if (type === "agent") {
			return "bg-blue-500/10 text-blue-500 border-blue-500/30";
		}
		return "bg-gray-500/10 text-gray-500 border-gray-500/30";
	};

	const getAnnotationIcon = (type?: string, status?: string) => {
		if (!type) return null;
		switch (type) {
			case "task":
				if (status === "completed")
					return <CheckCircle2 className='h-3 w-3 mr-1' />;
				if (status === "blocked")
					return <AlertCircle className='h-3 w-3 mr-1' />;
				if (status === "pending") return <Clock className='h-3 w-3 mr-1' />;
				return <CheckCircle2 className='h-3 w-3 mr-1' />;
			case "workflow":
				return <Workflow className='h-3 w-3 mr-1' />;
			case "project":
				return <Briefcase className='h-3 w-3 mr-1' />;
			case "agent":
				return <Bot className='h-3 w-3 mr-1' />;
			default:
				return null;
		}
	};

	const getTooltipContent = () => {
		let typeLabel = type
			? type.charAt(0).toUpperCase() + type.slice(1)
			: "Unknown";
		let statusLabel = status ? status.replace("_", " ") : "";
		statusLabel =
			statusLabel && statusLabel.length > 0
				? statusLabel.charAt(0).toUpperCase() + statusLabel.slice(1)
				: "";

		return (
			<div className='text-xs'>
				<div className='font-semibold'>
					{typeLabel}: {name}
				</div>
				{status && <div className='mt-1'>Status: {statusLabel}</div>}
				<div className='mt-1 text-[#f6f5f5]/70'>Click to view details</div>
			</div>
		);
	};

	return (
		<TooltipProvider>
			<Tooltip>
				<TooltipTrigger asChild>
					<Badge
						variant='outline'
						className={`${getAnnotationColor(
							type,
							status
						)} cursor-pointer hover:opacity-80 transition-opacity`}
						onClick={onClick}>
						<div className='flex items-center'>
							{getAnnotationIcon(type, status)}
							<span>{name}</span>
						</div>
					</Badge>
				</TooltipTrigger>
				<TooltipContent side='top'>{getTooltipContent()}</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
}
