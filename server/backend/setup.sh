#!/bin/bash

# PadelTime Backend Quick Start Script

echo "🎾 PadelTime Backend Setup"
echo "=========================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

echo "✅ Node.js version: $(node --version)"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env with your credentials before continuing."
    echo ""
    read -p "Press Enter after you've configured .env..."
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed"
echo ""

# Check if migrations should be run
echo "🗄️  Database Setup"
echo "=================="
echo ""
echo "To set up your database:"
echo "1. Create a Supabase project at https://supabase.com"
echo "2. Go to SQL Editor in Supabase dashboard"
echo "3. Run migrations/001_initial_schema.sql"
echo "4. Run migrations/002_helper_functions.sql"
echo ""
read -p "Press Enter when database is ready..."

# Build TypeScript
echo ""
echo "🔨 Building TypeScript..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ Build failed"
    exit 1
fi

echo "✅ Build successful"
echo ""

# All done
echo "✅ Setup complete!"
echo ""
echo "🚀 To start the development server:"
echo "   npm run dev"
echo ""
echo "📚 Documentation:"
echo "   - README.md - Setup & deployment guide"
echo "   - API_DOCS.md - API reference"
echo "   - IMPLEMENTATION_SUMMARY.md - What's been built"
echo ""
echo "🔗 Useful links:"
echo "   - Supabase: https://supabase.com"
echo "   - Stripe: https://dashboard.stripe.com"
echo "   - Twilio: https://console.twilio.com"
echo ""
