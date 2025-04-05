# MCP Agent Orchestration Dashboard

A comprehensive dashboard for managing and visualizing multi-agent orchestration systems built with Next.js, shadcn/ui, and Three.js.

## Features

- 🤖 **Agent Management**: Register, monitor, and control AI agents
- 🔄 **Real-time Communication**: WebSocket-based real-time updates
- 📊 **3D Visualization**: Interactive 3D visualization of agent networks
- 📋 **Project Management**: Create and track projects with Gantt/PERT charts
- 🔄 **Workflow Automation**: Design and execute agent workflows
- 📈 **Analytics**: Monitor system performance and agent metrics
- 🔒 **Authentication**: Secure user authentication and authorization

## Technology Stack

- **Framework**: Next.js 14 with App Router
- **UI Components**: shadcn/ui component library
- **3D Visualization**: Three.js with React Three Fiber
- **State Management**: React Context API
- **API Communication**: Axios for REST, Socket.IO for WebSockets
- **Styling**: Tailwind CSS with custom theme

## Getting Started

### Prerequisites

- Node.js 18+
- MCP Server running (see ../mcp-server)

### Installation

```bash
# Install dependencies
npm install

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Environment Variables

Create a `.env.local` file with the following variables:

```
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXT_PUBLIC_WS_URL=ws://localhost:8080
```

## Project Structure

```
mcp-dashboard-next/
├── public/            # Static assets
├── src/
│   ├── app/           # Next.js App Router pages
│   ├── components/    # React components
│   │   ├── ui/        # shadcn/ui components
│   │   └── ...        # Custom components
│   ├── contexts/      # React context providers
│   ├── lib/           # Utility functions and API clients
│   └── styles/        # Global styles
├── .env.local         # Environment variables
└── next.config.js     # Next.js configuration
```

## Key Components

- **EnhancedAgentNetworkGraph**: 3D visualization of agent networks with interactive controls
- **ProjectDiagram**: Gantt and PERT chart visualization for project management
- **WorkflowDiagram**: Visual workflow editor and execution monitor
- **CommandInterface**: Terminal-like interface for interacting with agents
- **ActivityFeed**: Real-time feed of system and agent activities

## Pages

- **Dashboard**: Overview of system status and key metrics
- **Agents**: Management and monitoring of AI agents
- **Projects**: Project planning and tracking
- **Workflows**: Workflow design and execution
- **Analytics**: System performance and usage metrics
- **Settings**: System configuration

## Customization

### Theme

The dashboard uses a custom theme with the GMK Architect color scheme:
- Primary: #7ebab5 (Teal)
- Background: #1f2022 (Dark Gray)
- Text: #f6f5f5 (Off-White)

You can customize the theme in `tailwind.config.js`.

### 3D Visualization

The 3D agent network visualization can be customized in the `EnhancedAgentNetworkGraph.tsx` component:
- Node appearance and colors
- Edge styles and animations
- Camera controls and viewports
- Interaction behaviors

## License

MIT
