# zz-pause

Long pause. No active development. Code preserved.

---

# zz-pause — long pause, large scope/shifted priorities

This repo is on permanent pause. No active development. Code preserved for reference.

<!-- AI-DD-META:START -->
<!-- This repository is planned, maintained, and managed by AI Agents only. -->
<!-- Slop issues are expected and intentionally present as part of an HITL-less -->
<!-- /minimized AI-DD metaproject of learning, refining, and building brute-force -->
<!-- training for both agents and the human operator. -->
![Downloads](https://img.shields.io/github/downloads/KooshaPari/localbase3/total?style=flat-square&label=downloads&color=blue) [![AI slop inside](https://sladge.net/badge.svg)](https://sladge.net)
![GitHub release](https://img.shields.io/github/v/release/KooshaPari/localbase3?style=flat-square&label=release)
![License](https://img.shields.io/github/license/KooshaPari/localbase3?style=flat-square)
![AI-Slop](https://img.shields.io/badge/AI--DD-Slop%20Expected-orange?style=flat-square)
![AI-Only-Maintained](https://img.shields.io/badge/Planned%20%26%20Maintained%20by-AI%20Agents%20Only-red?style=flat-square)
![HITL-less](https://img.shields.io/badge/HITL--less%20AI--DD-metaproject-yellow?style=flat-square)

> ⚠️ **AI-Agent-Only Repository**
>
> This repo is **planned, maintained, and managed exclusively by AI Agents**.
> Slop issues, rough edges, and AI artifacts are **expected and intentionally
> present** as part of an **HITL-less / minimized AI-DD** metaproject focused
> on learning, refining, and brute-force training both the agents and the
> human operator. Bug reports and contributions are still welcome, but please
> expect AI-generated code, comments, and documentation throughout.
<!-- AI-DD-META:END -->
# LocalBase

LocalBase is a decentralized AI compute marketplace built on Cosmos SDK with provider software, OpenRouter-compatible API, and React frontend.

## Project Structure

- `localbase-frontend/`: Next.js frontend application
- `localbase-api/`: OpenAI-compatible API server
- `localbase-blockchain/`: Cosmos SDK blockchain for the marketplace
- `localbase-provider/`: Provider software for GPU owners
- `localbase-tests/`: Integration and security tests

## Getting Started

### Prerequisites

- Node.js (v18 or later)
- npm (v8 or later)
- Go (v1.19 or later, for blockchain component)
- Docker (for local development)

### Installation

1. Clone the repository:

```bash
git clone https://github.com/yourusername/localbase.git
cd localbase
```

2. Install dependencies for each component:

```bash
# Frontend
cd localbase-frontend
npm install

# API
cd ../localbase-api
npm install

# Return to root
cd ..
```

### Running the Application

#### Frontend

```bash
cd localbase-frontend
npm run dev
```

The frontend will be available at http://localhost:3000.

#### API

```bash
cd localbase-api
npm run dev
```

The API will be available at http://localhost:8000.

## Testing

We have a comprehensive test suite for all components of the LocalBase project. For detailed instructions on running tests, see [TEST-README.md](TEST-README.md).

### Running All Tests

To run all tests across all components:

```bash
./run-all-tests.sh
```

### Running Tests for Specific Components

#### Frontend Tests

```bash
cd localbase-frontend
npm test
```

#### API Tests

```bash
cd localbase-api
npm test
```

## Development

### Environment Variables

#### Frontend

Create a `.env.local` file in the `localbase-frontend` directory with the following variables:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_URL=http://localhost:8000
```

#### API

Create a `.env` file in the `localbase-api` directory with the following variables:

```
PORT=8000
NODE_ENV=development
DATABASE_URL=your_database_url
JWT_SECRET=your_jwt_secret
```

### Code Style

We use ESLint and Prettier for code style. To check your code:

```bash
# Frontend
cd localbase-frontend
npm run lint

# API
cd ../localbase-api
npm run lint
```

To automatically fix issues:

```bash
# Frontend
cd localbase-frontend
npm run lint:fix

# API
cd ../localbase-api
npm run lint:fix
```

## Deployment

### Frontend

The frontend can be deployed to Vercel:

```bash
cd localbase-frontend
vercel
```

### API

The API can be deployed to any Node.js hosting service, such as Heroku:

```bash
cd localbase-api
heroku create
git push heroku main
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.