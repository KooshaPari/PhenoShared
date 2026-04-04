# atoms.tech — SPEC.md

## Overview

atoms.tech is a comprehensive Next.js 15 application with React 19, featuring a modern SaaS platform architecture with server-side rendering, real-time collaboration features, and a rich component library built on Radix UI primitives.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      atoms.tech Platform                         │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                     App Router (Next.js 15)               │  │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐ │  │
│  │  │   (pages)   │ │  (routes)   │ │    API Routes       │ │  │
│  │  │             │ │             │ │                     │ │  │
│  │  │ • /dashboard│ │ • /app/*    │ │ • /api/trpc/*       │ │  │
│  │  │ • /projects │ │ • /admin/*  │ │ • /api/webhooks/*   │ │  │
│  │  │ • /settings │ │ • /auth/*   │ │ • /api/upload/*     │ │  │
│  │  └─────────────┘ └─────────────┘ └─────────────────────┘ │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              │                                   │
│  ┌───────────────────────────┴──────────────────────────────┐  │
│  │                    Feature Modules                          │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐  │  │
│  │  │  Tables  │ │  Canvas  │ │   Email  │ │  Analytics   │  │  │
│  │  │(AG Grid) │ │(Excalid) │ │(Resend)  │ │(Recharts)    │  │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────────┘  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              │                                   │
│  ┌───────────────────────────┴──────────────────────────────┐  │
│  │                  Infrastructure Layer                       │  │
│  │  ┌────────────┐ ┌────────────┐ ┌────────────────────┐ │  │
│  │  │  Supabase   │ │   Zustand   │ │   React Query      │ │  │
│  │  │  (DB/Auth)  │ │   (State)   │ │   (Server State)   │ │  │
│  │  └────────────┘ └────────────┘ └────────────────────┘ │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Components

### UI Primitives (Radix-based)

| Component | Library | Usage |
|-----------|---------|-------|
| `Dialog` | @radix-ui/react-dialog | Modals, confirmations |
| `Dropdown` | @radix-ui/react-dropdown-menu | Navigation menus |
| `Tooltip` | @radix-ui/react-tooltip | Help text, hints |
| `Tabs` | @radix-ui/react-tabs | Content organization |
| `Toast` | Sonner | Notifications |

### Domain Components

| Component | Tech Stack | Purpose |
|-----------|------------|---------|
| `DataGrid` | AG Grid | Advanced data tables |
| `Whiteboard` | Excalidraw | Collaborative drawing |
| `EmailComposer` | TipTap + React Email | Rich email editor |
| `FlowDiagram` | ReactFlow | Process visualization |
| `Charts` | Recharts | Data visualization |
| `VirtualList` | React Virtuoso | Large list rendering |

### Layout Components

| Component | Description |
|-----------|-------------|
| `DashboardShell` | Main app layout with sidebar |
| `DataTableLayout` | Table-optimized container |
| `SplitPane` | Resizable panes |
| `KanbanBoard` | Drag-drop board (dnd-kit) |

---

## Data Models

### Core Entities

```typescript
// User & Organization
interface User {
  id: string;
  email: string;
  organizations: Organization[];
  preferences: UserPreferences;
  createdAt: Date;
}

interface Organization {
  id: string;
  name: string;
  slug: string;
  members: Member[];
  settings: OrgSettings;
}

// Project/Workspace
interface Project {
  id: string;
  name: string;
  orgId: string;
  type: 'table' | 'canvas' | 'flow';
  collaborators: Collaborator[];
  createdAt: Date;
  updatedAt: Date;
}

// Table Data (AG Grid)
interface TableView {
  id: string;
  projectId: string;
  columns: ColumnDef[];
  rowData: RowData[];
  filters: FilterModel;
  sortModel: SortModel;
}
```

### Real-time Collaboration

```typescript
interface CollaborationSession {
  sessionId: string;
  projectId: string;
  participants: Participant[];
  cursorPositions: Map<string, CursorPosition>;
  activeEdits: ActiveEdit[];
}

interface Participant {
  userId: string;
  name: string;
  avatar: string;
  cursor: { x: number; y: number };
  status: 'active' | 'idle' | 'offline';
}
```

---

## Stack

| Category | Technology | Version |
|----------|------------|---------|
| Framework | Next.js | 15.3.1 |
| React | React | 19.1.0 |
| Language | TypeScript | 5.8.3 |
| Styling | Tailwind CSS | 3.4.17 |
| Components | Radix UI | Latest |
| Animation | Framer Motion | 12.19.1 |
| Forms | React Hook Form + Zod | v7 + v3 |
| State | Zustand | 5.0.5 |
| Server State | TanStack Query | 5.81.2 |
| Database | Supabase | v2 |
| Testing | Jest + Playwright | v30 + v1.53 |

---

## Performance

### Rendering Strategy

| Route Type | Strategy |
|------------|----------|
| Marketing pages | Static (SSG) |
| Dashboard | Server + Client hydration |
| Data tables | SSR + Virtual scrolling |
| Real-time features | CSR + WebSocket |

### Optimization Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| First Contentful Paint | <1.5s | Lighthouse |
| Time to Interactive | <3s | Lighthouse |
| Bundle size (initial) | <200KB | webpack-bundle-analyzer |
| Table scroll (10k rows) | 60fps | Chrome DevTools |
| Query cache hit rate | >80% | React Query Devtools |

---

## API Layer

### tRPC Router Structure

```typescript
// server/routers/
├── _app.ts              # Root router
├── user.ts              # User operations
├── org.ts               # Organization operations
├── project.ts           # Project CRUD
├── table.ts             # Table data operations
├── canvas.ts            # Canvas/excalidraw ops
├── collaboration.ts     # Real-time session ops
└── webhook.ts           # External integrations
```

### Supabase Integration

| Feature | Implementation |
|---------|----------------|
| Auth | @supabase/ssr for session management |
| Database | Row Level Security (RLS) policies |
| Real-time | Supabase Realtime for presence |
| Storage | Buckets for file uploads |

---

## Project Structure

```
atoms.tech/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (marketing)/        # Landing pages
│   │   ├── (dashboard)/        # App pages
│   │   ├── api/                # API routes
│   │   └── layout.tsx          # Root layout
│   ├── components/
│   │   ├── ui/                 # Radix-based primitives
│   │   ├── forms/              # Form components
│   │   ├── tables/             # AG Grid wrappers
│   │   ├── canvas/             # Excalidraw integration
│   │   └── layout/             # Shell components
│   ├── hooks/                  # Custom React hooks
│   ├── lib/                    # Utilities
│   ├── server/                 # tRPC routers
│   ├── stores/                 # Zustand stores
│   ├── types/                  # TypeScript definitions
│   └── styles/                 # Global styles
├── public/                     # Static assets
├── supabase/                   # Migrations/functions
└── tests/                      # Playwright tests
```

---

## Security

| Layer | Implementation |
|-------|----------------|
| Auth | Supabase Auth with PKCE flow |
| Authorization | RLS policies per org |
| API | tRPC context with session validation |
| Data | Zod validation on all inputs |
| Files | Signed URLs with expiration |

---

## References

- [Next.js 15 Docs](https://nextjs.org/docs)
- [Radix UI Primitives](https://www.radix-ui.com/primitives)
- [Supabase Documentation](https://supabase.com/docs)
- [AG Grid React](https://www.ag-grid.com/react-data-grid/)
