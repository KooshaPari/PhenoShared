# atoms.tech

Portfolio and research platform showcasing Phenotype ecosystem projects, built with Next.js 16 and modern web technologies.

## Overview

atoms.tech is a high-performance web platform for exploring the Phenotype organization's research, projects, and technological innovations. It serves as a central hub for documentation, demos, and interactive explorations of the Phenotype ecosystem.

## Technology Stack

- **Framework**: Next.js 16 (React 19, App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS, CSS-in-JS
- **Package Manager**: Bun (recommended)
- **Deployment**: Vercel, self-hosted
- **Key Features**: Server components, streaming, ISR

## Key Features

- High-performance static and dynamic content delivery
- Interactive project showcases
- Research and documentation hub
- Real-time updates with streaming
- SEO optimization (metadata, structured data)
- Responsive design for all platforms
- Performance-optimized images with next/image
- Font optimization with next/font

## Quick Start

```bash
# Clone repository
git clone https://github.com/KooshaPari/atoms.tech.git
cd atoms.tech

# Review governance
cat CLAUDE.md

# Install dependencies (using Bun)
bun install

# Run development server
bun dev
# or
npm run dev

# Visit application
# Open http://localhost:3000 in your browser

# Build for production
bun run build
bun run start

# Run type checking
bun run typecheck

# Run linting
bun run lint

# Format code
bun run format
```

## Project Structure

```
atoms.tech/
├── app/                        # Next.js App Router
│   ├── layout.tsx              # Root layout
│   ├── page.tsx                # Home page
│   ├── projects/               # Project directory
│   │   └── [id]/               # Project detail pages
│   ├── research/               # Research section
│   ├── components/             # Shared components
│   │   ├── Header.tsx
│   │   ├── Navigation.tsx
│   │   ├── ProjectCard.tsx
│   │   └── Footer.tsx
│   └── api/                    # API routes
├── lib/
│   ├── projects.ts             # Project data/utilities
│   ├── utils.ts                # Utility functions
│   └── types.ts                # TypeScript types
├── public/                     # Static assets
│   ├── images/
│   ├── icons/
│   └── fonts/
├── styles/
│   ├── globals.css             # Global styles
│   └── variables.css           # CSS variables
├── .env.example                # Environment template
├── next.config.js              # Next.js configuration
├── tsconfig.json               # TypeScript configuration
├── tailwind.config.js          # Tailwind configuration
├── postcss.config.js           # PostCSS configuration
└── package.json                # Dependencies
```

## Development Guidelines

### Creating New Pages

```bash
# Create new route in app/ directory
touch app/new-page/page.tsx
```

### Adding Components

```bash
# Create reusable components in app/components/
touch app/components/NewComponent.tsx
```

### Styling

- Use Tailwind CSS for utility classes
- Follow design system conventions
- Maintain responsive design

### Environment Variables

```bash
# Copy template and configure
cp .env.example .env.local
```

## Related Phenotype Projects

- **[AgilePlus](../AgilePlus)** — Project management and specs
- **[phenotype-shared](../phenotype-shared)** — Shared infrastructure
- **[thegent](../thegent)** — Primary engineering platform

## Governance & Documentation

- **CLAUDE.md** — Development standards
- **docs/ARCHITECTURE.md** — System design (if present)
- **Next.js Docs** — https://nextjs.org/docs
- **License**: MIT

## Deployment

### Deploy on Vercel

The easiest way to deploy atoms.tech is on [Vercel Platform](https://vercel.com):

```bash
# Connect repository to Vercel
# Auto-deployment on push to main
```

### Self-Hosted

```bash
# Build
bun run build

# Start production server
bun run start
```

---

**Status**: Active development  
**Maintained by**: Phenotype Org  
**Last Updated**: 2026-04-24

## License

MIT — see [LICENSE](./LICENSE).
