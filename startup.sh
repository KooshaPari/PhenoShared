#!/bin/bash

# ATOMS.tech Development Environment Startup Script
# This script sets up the development environment for the ATOMS.tech requirements platform

set -e  # Exit on any error

echo "🚀 Starting ATOMS.tech Development Environment Setup..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    print_error "package.json not found. Please run this script from the project root."
    exit 1
fi

# Ensure we're pulling from the correct repository
print_status "Checking repository configuration..."
CURRENT_REMOTE=$(git remote get-url origin)
EXPECTED_REMOTE="https://github.com/KooshaPari/atoms.tech"

if [ "$CURRENT_REMOTE" != "$EXPECTED_REMOTE" ]; then
    print_warning "Current remote: $CURRENT_REMOTE"
    print_warning "Expected remote: $EXPECTED_REMOTE"
    print_status "Updating remote to KooshaPari/atoms.tech..."
    git remote set-url origin $EXPECTED_REMOTE
    print_success "Remote updated successfully"
fi

# Pull latest changes from main
print_status "Pulling latest changes from main branch..."
git fetch origin
git checkout main
git pull origin main
print_success "Repository updated to latest main branch"

# Install dependencies
print_status "Installing dependencies..."
if command -v bun &> /dev/null; then
    print_status "Using bun for package management..."
    bun install
    print_success "Dependencies installed successfully with bun"
elif command -v npm &> /dev/null; then
    print_status "Using npm for package management..."
    npm install
    print_success "Dependencies installed successfully with npm"
else
    print_error "Neither bun nor npm is available. Please install one of them first."
    exit 1
fi

# Create .env.local if it doesn't exist
if [ ! -f ".env.local" ]; then
    print_status "Creating .env.local file..."
    cat > .env.local << 'EOF'
NEXT_PUBLIC_SUPABASE_URL=https://ydogoylwenufckscqijp.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlkb2dveWx3ZW51ZmNrc2NxaWpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzY3MzUxNjYsImV4cCI6MjA1MjMxMTE2Nn0.Oy0K0aalki4e4b5h8caHYdWxZVKB6IWDDYQ3zvCUu4Y
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_GUMLOOP_API_KEY=37d086fd263349acbd91f4820664a36c
NEXT_PUBLIC_GUMLOOP_USER_ID=fA7XMmX3SHR5e6x7EMiGptFdsPq1
NEXT_PUBLIC_GUMLOOP_FILE_CONVERT_FLOW_ID=wcJ4nNGLL1DXygqge6dSyz
NEXT_PUBLIC_GUMLOOP_REQ_ANALYSIS_FLOW_ID=phwq1oskp9zenRv69UUbSx
NEXT_PUBLIC_GUMLOOP_REQ_ANALYSIS_REASONING_FLOW_ID=placeholder_reasoning_flow_id
NEXT_PUBLIC_GUMLOOP_TEXT_TO_MERMAID_FLOW_ID=placeholder_mermaid_flow_id
NEXT_PUBLIC_CHUNKR_API_KEY=ch_5JyKxfqGFcT_J5ugar741tnHj43ZBTN1VebeC9rtF9YH4
EOF
    print_success ".env.local created successfully"
else
    print_success ".env.local already exists"
fi

# Kill any existing processes on port 3000
print_status "Checking for existing processes on port 3000..."
if lsof -ti:3000 > /dev/null 2>&1; then
    print_warning "Killing existing processes on port 3000..."
    kill -9 $(lsof -ti:3000) 2>/dev/null || true
    sleep 2
    print_success "Existing processes terminated"
fi

# Start the development server
print_status "Starting development server..."
echo "📝 Server logs will be saved to dev-server.log"
echo "🌐 Application will be available at: http://localhost:3000"
echo "👤 Test credentials: kooshapari@kooshapari.com | 118118"
echo ""

# Start server in background and capture PID
if command -v bun &> /dev/null; then
    bun run dev > dev-server.log 2>&1 &
else
    npm run dev > dev-server.log 2>&1 &
fi
DEV_PID=$!

# Wait a moment for server to start
sleep 3

# Check if server is running
if ps -p $DEV_PID > /dev/null; then
    print_success "Development server started successfully (PID: $DEV_PID)"
    print_success "🎉 ATOMS.tech development environment is ready!"
    echo ""
    echo "📋 Quick Commands:"
    echo "  - View logs: tail -f dev-server.log"
    echo "  - Stop server: kill $DEV_PID"
    echo "  - Check server status: ps -p $DEV_PID"
    echo ""
    echo "🔗 Useful URLs:"
    echo "  - Application: http://localhost:3000"
    echo "  - Login with: kooshapari@kooshapari.com | 118118"
else
    print_error "Failed to start development server"
    print_error "Check dev-server.log for details"
    exit 1
fi
