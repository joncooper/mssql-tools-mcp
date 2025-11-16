#!/bin/bash

# MSSQL Tools MCP Server - Setup Verification Script
# Run this script to verify your installation is correct

set -e

echo "========================================="
echo "MSSQL Tools MCP Server - Setup Verification"
echo "========================================="
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counters
PASSED=0
FAILED=0

# Helper functions
pass() {
    echo -e "${GREEN}✓${NC} $1"
    ((PASSED++))
}

fail() {
    echo -e "${RED}✗${NC} $1"
    ((FAILED++))
}

warn() {
    echo -e "${YELLOW}⚠${NC} $1"
}

# Test 1: Node.js version
echo "Test 1: Checking Node.js version..."
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -ge 18 ]; then
        pass "Node.js $(node --version) installed (requires 18+)"
    else
        fail "Node.js version too old. Found $(node --version), requires 18+"
    fi
else
    fail "Node.js not found. Please install Node.js 18+"
fi
echo ""

# Test 2: npm installed
echo "Test 2: Checking npm..."
if command -v npm &> /dev/null; then
    pass "npm $(npm --version) installed"
else
    fail "npm not found"
fi
echo ""

# Test 3: sqlcmd installed
echo "Test 3: Checking sqlcmd..."
if command -v sqlcmd &> /dev/null; then
    pass "sqlcmd found at $(which sqlcmd)"
else
    fail "sqlcmd not found. Please install mssql-tools"
    warn "macOS: brew install mssql-tools18"
    warn "Linux: sudo apt-get install mssql-tools18"
fi
echo ""

# Test 4: bcp installed
echo "Test 4: Checking bcp..."
if command -v bcp &> /dev/null; then
    pass "bcp found at $(which bcp)"
else
    fail "bcp not found. Please install mssql-tools"
fi
echo ""

# Test 5: Dependencies installed
echo "Test 5: Checking npm dependencies..."
if [ -d "node_modules" ]; then
    if [ -d "node_modules/@modelcontextprotocol" ]; then
        pass "npm dependencies installed"
    else
        fail "MCP SDK not found. Run: npm install"
    fi
else
    fail "node_modules not found. Run: npm install"
fi
echo ""

# Test 6: TypeScript installed
echo "Test 6: Checking TypeScript..."
if [ -f "node_modules/.bin/tsc" ]; then
    pass "TypeScript installed"
else
    fail "TypeScript not found. Run: npm install"
fi
echo ""

# Test 7: Built files exist
echo "Test 7: Checking build output..."
if [ -f "dist/index.js" ]; then
    pass "dist/index.js exists"
else
    fail "dist/index.js not found. Run: npm run build"
fi

if [ -f "dist/index.js" ] && [ -x "dist/index.js" ]; then
    pass "dist/index.js is executable"
else
    if [ -f "dist/index.js" ]; then
        warn "dist/index.js is not executable. Run: chmod +x dist/index.js"
    fi
fi
echo ""

# Test 8: All source files present
echo "Test 8: Checking source files..."
SOURCE_FILES=(
    "src/index.ts"
    "src/types.ts"
    "src/logger.ts"
    "src/errors.ts"
    "src/config.ts"
    "src/connection-pool.ts"
    "src/sqlcmd-executor.ts"
    "src/bcp-executor.ts"
    "src/output-parser.ts"
    "src/resources.ts"
    "src/prompts.ts"
)

MISSING_FILES=0
for file in "${SOURCE_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        ((MISSING_FILES++))
    fi
done

if [ $MISSING_FILES -eq 0 ]; then
    pass "All source files present (${#SOURCE_FILES[@]} files)"
else
    fail "$MISSING_FILES source file(s) missing"
fi
echo ""

# Test 9: Server can start
echo "Test 9: Testing server startup..."
timeout 3s node dist/index.js > /dev/null 2>&1 &
SERVER_PID=$!
sleep 1

if kill -0 $SERVER_PID 2>/dev/null; then
    pass "Server started successfully"
    kill $SERVER_PID 2>/dev/null || true
else
    fail "Server failed to start"
    warn "Try running manually: node dist/index.js"
fi
echo ""

# Test 10: Configuration files
echo "Test 10: Checking configuration files..."
if [ -f "package.json" ]; then
    pass "package.json exists"
else
    fail "package.json missing"
fi

if [ -f "tsconfig.json" ]; then
    pass "tsconfig.json exists"
else
    fail "tsconfig.json missing"
fi
echo ""

# Summary
echo "========================================="
echo "Summary"
echo "========================================="
echo -e "${GREEN}Passed: $PASSED${NC}"
echo -e "${RED}Failed: $FAILED${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}All tests passed!${NC} ✓"
    echo ""
    echo "Next steps:"
    echo "1. Configure your client (see INSTALLATION.md)"
    echo "2. Test with: 'Test the connection to my SQL Server'"
    echo "3. Try: 'List all databases'"
    echo ""
    exit 0
else
    echo -e "${RED}Some tests failed.${NC} Please fix the issues above."
    echo ""
    echo "Common fixes:"
    echo "- Install dependencies: npm install"
    echo "- Build the project: npm run build"
    echo "- Install mssql-tools (see INSTALLATION.md)"
    echo ""
    exit 1
fi
