# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Plether is a DeFi landing page for a synthetic USD index protocol. It's a static Next.js site deployed on Vercel.

## Commands

```bash
npm run dev      # Start dev server at localhost:3000
npm run build    # Production build
npm run lint     # ESLint
```

## Tech Stack

- Next.js 16 with App Router (`/app` directory)
- React 19
- TypeScript (strict mode)
- Tailwind CSS 4
- GSAP + ScrollTrigger for animations
- Lucide React for icons

## Architecture

**Single-page structure:**
- `app/layout.tsx` - Root layout with Geist fonts and metadata
- `app/page.tsx` - Main landing page with inline `FeatureCard` component
- `app/globals.css` - Tailwind imports and CSS variables for theming

**Styling approach:**
- Utility-first Tailwind classes
- Dark mode default (slate-950 background, blue accent colors)

**Path alias:** `@/*` maps to project root

## Key Files

- `SPECS.md` - Detailed specification with copy, design direction, and external links (GitHub, Twitter, waitlist URLs)

## Issue Tracking

This project uses **bd** (beads) for issue tracking. Run `bd onboard` to get started.

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --status in_progress  # Claim work
bd close <id>         # Complete work
bd sync               # Sync with git
```
