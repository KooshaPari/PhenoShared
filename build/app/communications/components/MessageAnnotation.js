"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Badge } from "../../../components/ui/badge.js";
import { CheckCircle2, AlertCircle, Clock, Workflow, Briefcase, Bot, } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger, } from "../../../components/ui/tooltip.js";
export function MessageAnnotation({ type, id, name, status, onClick, }) {
    const getAnnotationColor = (type, status) => {
        if (!type)
            return "bg-gray-500/10 text-gray-500 border-gray-500/30";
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
        }
        else if (type === "workflow") {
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
        }
        else if (type === "project") {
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
        }
        else if (type === "agent") {
            return "bg-blue-500/10 text-blue-500 border-blue-500/30";
        }
        return "bg-gray-500/10 text-gray-500 border-gray-500/30";
    };
    const getAnnotationIcon = (type, status) => {
        if (!type)
            return null;
        switch (type) {
            case "task":
                if (status === "completed")
                    return _jsx(CheckCircle2, { className: 'h-3 w-3 mr-1' });
                if (status === "blocked")
                    return _jsx(AlertCircle, { className: 'h-3 w-3 mr-1' });
                if (status === "pending")
                    return _jsx(Clock, { className: 'h-3 w-3 mr-1' });
                return _jsx(CheckCircle2, { className: 'h-3 w-3 mr-1' });
            case "workflow":
                return _jsx(Workflow, { className: 'h-3 w-3 mr-1' });
            case "project":
                return _jsx(Briefcase, { className: 'h-3 w-3 mr-1' });
            case "agent":
                return _jsx(Bot, { className: 'h-3 w-3 mr-1' });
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
        return (_jsxs("div", { className: 'text-xs', children: [_jsxs("div", { className: 'font-semibold', children: [typeLabel, ": ", name] }), status && _jsxs("div", { className: 'mt-1', children: ["Status: ", statusLabel] }), _jsx("div", { className: 'mt-1 text-[#f6f5f5]/70', children: "Click to view details" })] }));
    };
    return (_jsx(TooltipProvider, { children: _jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx(Badge, { variant: 'outline', className: `${getAnnotationColor(type, status)} cursor-pointer hover:opacity-80 transition-opacity`, onClick: onClick, children: _jsxs("div", { className: 'flex items-center', children: [getAnnotationIcon(type, status), _jsx("span", { children: name })] }) }) }), _jsx(TooltipContent, { side: 'top', children: getTooltipContent() })] }) }));
}
