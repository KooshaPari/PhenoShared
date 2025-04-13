"use client";

import { useEffect, useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	ChevronDown,
	Settings,
	Trash2,
	Download,
	Share2,
	Server,
	CircleCheck,
	CircleAlert,
	CircleX,
	CircleSlash,
	RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ConnectionStatus } from "@/lib/websocket";
import jarvisService, { JarvisModel } from "@/lib/jarvis";

export function JarvisHeader() {
	const [isSettingsOpen, setIsSettingsOpen] = useState(false);
	const [serverUrl, setServerUrl] = useState("http://localhost:8080");
	const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
		ConnectionStatus.DISCONNECTED
	);
	const [selectedModel, setSelectedModel] = useState("Claude 3 Sonnet");
	const [models, setModels] = useState<JarvisModel[]>([]);
	const [isPolling, setIsPolling] = useState(false);

	// Group models by provider
	const modelsByProvider = useMemo(() => {
		const grouped: Record<string, JarvisModel[]> = {};

		// Sort models by provider and then by name
		models.sort((a, b) => {
			if (a.provider !== b.provider) {
				return a.provider.localeCompare(b.provider);
			}
			return a.name.localeCompare(b.name);
		});

		// Group models by provider
		models.forEach((model) => {
			if (!grouped[model.provider]) {
				grouped[model.provider] = [];
			}
			grouped[model.provider].push(model);
		});

		return grouped;
	}, [models]);

	useEffect(() => {
		// Setup event listener for connection status
		const handleConnectionStatus = (status: ConnectionStatus) => {
			setConnectionStatus(status);

			// When connected, fetch models
			if (status === ConnectionStatus.CONNECTED) {
				jarvisService.fetchAvailableModels();
			}
		};

		// Setup event listener for model updates
		const handleModelsUpdated = (updatedModels: JarvisModel[]) => {
			setModels(updatedModels);
			setIsPolling(true);

			// Set a timeout to show polling indicator briefly
			setTimeout(() => {
				setIsPolling(false);
			}, 1000);
		};

		jarvisService.on("connection_status", handleConnectionStatus);
		jarvisService.on("models_updated", handleModelsUpdated);

		// Get initial connection status
		setConnectionStatus(jarvisService.getConnectionStatus());

		// Get initial models
		setModels(jarvisService.getAvailableModels());

		return () => {
			jarvisService.removeListener("connection_status", handleConnectionStatus);
			jarvisService.removeListener("models_updated", handleModelsUpdated);
		};
	}, []);

	// Handle model selection
	const handleModelSelect = (modelId: string, modelName: string) => {
		setSelectedModel(modelName);
		jarvisService.setModel(modelId);
	};

	// Synchronize with Jarvis service model when component mounts
	useEffect(() => {
		const modelId = jarvisService.getModel();
		const model = jarvisService.getModelById(modelId);

		if (model) {
			setSelectedModel(model.name);
		}
	}, []);

	const handleServerConnect = () => {
		jarvisService.disconnect();
		// Update configuration and reconnect
		const url = new URL(serverUrl);
		const apiBaseUrl = `${url.protocol}//${url.host}/api`;

		// Set WebSocket URL in localStorage for persistence
		localStorage.setItem("jarvis_websocket_url", serverUrl);
		localStorage.setItem("jarvis_api_base_url", apiBaseUrl);

		// Reconnect with new URL
		jarvisService.connect();
		setIsSettingsOpen(false);
	};

	const handleClearConversation = () => {
		// We'll implement this in the JarvisChat component
		window.dispatchEvent(new CustomEvent("jarvis_clear_conversation"));
	};

	const renderConnectionIcon = () => {
		switch (connectionStatus) {
			case ConnectionStatus.CONNECTED:
				return <CircleCheck className='h-4 w-4 text-green-500' />;
			case ConnectionStatus.CONNECTING:
				return <RefreshCw className='h-4 w-4 text-amber-500 animate-spin' />;
			case ConnectionStatus.DISCONNECTED:
				return <CircleSlash className='h-4 w-4 text-gray-500' />;
			case ConnectionStatus.ERROR:
				return <CircleX className='h-4 w-4 text-red-500' />;
			default:
				return <CircleAlert className='h-4 w-4 text-gray-500' />;
		}
	};

  return (
		<div className='flex items-center justify-between border-b p-4'>
			<div className='flex items-center gap-2'>
				<h2 className='text-lg font-semibold'>Jarvis AI Assistant</h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
						<Button variant='outline' size='sm'>
							<span className='flex items-center gap-1'>
								{selectedModel}
								{isPolling && (
									<RefreshCw className='h-3 w-3 animate-spin text-muted-foreground' />
								)}
							</span>
							<ChevronDown className='ml-2 h-4 w-4' />
            </Button>
          </DropdownMenuTrigger>
					<DropdownMenuContent className='max-h-[400px] overflow-y-auto'>
            <DropdownMenuLabel>Select Model</DropdownMenuLabel>
            <DropdownMenuSeparator />

						{/* Show models grouped by provider */}
						{Object.entries(modelsByProvider).map(
							([provider, providerModels]) => (
								<div key={provider}>
									<DropdownMenuLabel className='text-xs text-muted-foreground mt-2 capitalize'>
										{provider}
									</DropdownMenuLabel>
									{providerModels.map((model) => (
										<DropdownMenuItem
											key={model.id}
											onClick={() => handleModelSelect(model.id, model.name)}
											disabled={!model.is_available}
											className='flex justify-between items-center'>
											<span>{model.name}</span>
											{selectedModel === model.name && (
												<CircleCheck className='h-4 w-4 ml-2' />
											)}
										</DropdownMenuItem>
									))}
									{provider !== Object.keys(modelsByProvider).slice(-1)[0] && (
										<DropdownMenuSeparator />
									)}
								</div>
							)
						)}

						{/* Show message when no models are available */}
						{Object.keys(modelsByProvider).length === 0 && (
							<div className='px-2 py-4 text-center text-sm text-muted-foreground'>
								No models available
							</div>
						)}
          </DropdownMenuContent>
        </DropdownMenu>

				<TooltipProvider>
					<Tooltip>
						<TooltipTrigger asChild>
							<Badge
								variant={
									connectionStatus === ConnectionStatus.CONNECTED
										? "success"
										: connectionStatus === ConnectionStatus.CONNECTING
										? "warning"
										: connectionStatus === ConnectionStatus.ERROR
										? "destructive"
										: "outline"
								}
								className='ml-2'>
								<span className='flex items-center gap-1'>
									{renderConnectionIcon()}
									{connectionStatus === ConnectionStatus.CONNECTED
										? "Connected"
										: connectionStatus === ConnectionStatus.CONNECTING
										? "Connecting"
										: connectionStatus === ConnectionStatus.DISCONNECTED
										? "Disconnected"
										: "Error"}
								</span>
							</Badge>
						</TooltipTrigger>
						<TooltipContent>
							{connectionStatus === ConnectionStatus.CONNECTED
								? "Connected to Jarvis"
								: connectionStatus === ConnectionStatus.CONNECTING
								? "Connecting to Jarvis..."
								: connectionStatus === ConnectionStatus.DISCONNECTED
								? "Disconnected from Jarvis"
								: "Error connecting to Jarvis"}
						</TooltipContent>
					</Tooltip>
				</TooltipProvider>
      </div>
			<div className='flex items-center gap-2'>
				<Button variant='ghost' size='icon' onClick={handleClearConversation}>
					<Trash2 className='h-4 w-4' />
        </Button>

				<Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
					<DialogTrigger asChild>
						<Button variant='ghost' size='icon'>
							<Server className='h-4 w-4' />
        </Button>
					</DialogTrigger>
					<DialogContent className='sm:max-w-[425px]'>
						<DialogHeader>
							<DialogTitle>Jarvis Server Settings</DialogTitle>
							<DialogDescription>
								Configure the connection to your Jarvis server. This requires a
								running MCP server.
							</DialogDescription>
						</DialogHeader>
						<div className='grid gap-4 py-4'>
							<div className='grid grid-cols-4 items-center gap-4'>
								<Label htmlFor='server-url' className='text-right'>
									Server URL
								</Label>
								<Input
									id='server-url'
									className='col-span-3'
									value={serverUrl}
									onChange={(e) => setServerUrl(e.target.value)}
									placeholder='http://localhost:8080'
								/>
							</div>
						</div>
						<DialogFooter>
							<Button onClick={handleServerConnect}>Connect</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>

				<Button variant='ghost' size='icon'>
					<Settings className='h-4 w-4' />
        </Button>
      </div>
    </div>
	);
}
