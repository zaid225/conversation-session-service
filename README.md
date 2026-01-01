# Conversation Session Service

A backend service for a Voice AI platform built with NestJS, TypeScript, and MongoDB.

## Overview

This service manages conversation sessions and their associated events. Each incoming call creates a conversation session that can receive multiple events over time.

## Tech Stack

- **Framework**: NestJS
- **Language**: TypeScript
- **Database**: MongoDB with Mongoose ODM
- **Validation**: class-validator, class-transformer

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- MongoDB (optional - the app can use in-memory MongoDB for development)

## Setup Instructions

### 1. Install Dependencies

```bash
cd conversation-session-service
npm install
```

### 2. Configure Environment

The `.env` file is already configured with default settings:

```env
PORT=3000
# Set to 'true' to use in-memory MongoDB (useful for development without MongoDB installed)
USE_MEMORY_DB=true
# Or use a real MongoDB instance:
# MONGODB_URI=mongodb://localhost:27017/conversation-sessions
```

**Development without MongoDB**: The app uses `mongodb-memory-server` when `USE_MEMORY_DB=true`. This creates an in-memory MongoDB instance automatically.

**Production with real MongoDB**: Set `USE_MEMORY_DB=false` and provide `MONGODB_URI`:
```env
USE_MEMORY_DB=false
MONGODB_URI=mongodb://localhost:27017/conversation-sessions
```

### 3. Run the Application

Development mode (with hot reload):
```bash
npm run start:dev
```

Production mode:
```bash
npm run build
npm run start:prod
```

The application will start on http://localhost:3000

## API Endpoints

### 1. Create or Upsert Session

```http
POST /sessions
Content-Type: application/json

{
  "sessionId": "session-123",
  "language": "en",
  "metadata": {
    "callerId": "+1234567890"
  }
}
```

**Response:**
```json
{
  "message": "Session created successfully",
  "created": true,
  "session": {
    "sessionId": "session-123",
    "status": "initiated",
    "language": "en",
    "startedAt": "2024-01-15T10:30:00.000Z",
    "endedAt": null,
    "metadata": {
      "callerId": "+1234567890"
    }
  }
}
```

### 2. Add Event to Session

```http
POST /sessions/:sessionId/events
Content-Type: application/json

{
  "eventId": "event-001",
  "type": "user_speech",
  "payload": {
    "transcript": "Hello, how can I help you?"
  }
}
```

**Response:**
```json
{
  "message": "Event added successfully",
  "created": true,
  "event": {
    "eventId": "event-001",
    "sessionId": "session-123",
    "type": "user_speech",
    "payload": {
      "transcript": "Hello, how can I help you?"
    },
    "timestamp": "2024-01-15T10:30:05.000Z"
  }
}
```

### 3. Get Session with Events

```http
GET /sessions/:sessionId?page=1&limit=20
```

**Response:**
```json
{
  "session": {
    "sessionId": "session-123",
    "status": "active",
    "language": "en",
    "startedAt": "2024-01-15T10:30:00.000Z",
    "endedAt": null,
    "metadata": {}
  },
  "events": {
    "data": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 45,
      "totalPages": 3,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
}
```

### 4. Complete Session

```http
POST /sessions/:sessionId/complete
```

**Response:**
```json
{
  "message": "Session completed successfully",
  "session": {
    "sessionId": "session-123",
    "status": "completed",
    "language": "en",
    "startedAt": "2024-01-15T10:30:00.000Z",
    "endedAt": "2024-01-15T10:45:00.000Z",
    "metadata": {}
  }
}
```

## Event Types

- `user_speech`: User spoken content
- `bot_speech`: AI/Bot responses
- `system`: System-level events

## Session Statuses

- `initiated`: Session just created
- `active`: Session has received events
- `completed`: Session ended normally
- `failed`: Session ended with failure

## Project Structure

```
src/
├── main.ts                          # Application entry point
├── app.module.ts                    # Root module
├── common/
│   └── filters/
│       └── http-exception.filter.ts # Global exception handling
├── database/
│   └── database.module.ts           # MongoDB connection module
└── sessions/
    ├── sessions.module.ts           # Sessions feature module
    ├── sessions.controller.ts       # HTTP endpoints
    ├── sessions.service.ts          # Business logic
    ├── repositories/
    │   └── session.repository.ts    # Data access layer
    ├── schemas/
    │   ├── session.schema.ts        # Session MongoDB schema
    │   └── event.schema.ts          # Event MongoDB schema
    └── dto/
        ├── create-session.dto.ts    # Session creation validation
        ├── create-event.dto.ts      # Event creation validation
        ├── pagination.dto.ts        # Pagination validation
        └── index.ts                 # DTO exports
```

## Assumptions

1. **Session IDs are externally provided**: The caller is responsible for generating unique session IDs.

2. **Events are immutable**: Once created, events cannot be modified or deleted.

3. **Timestamps can be provided externally**: If not provided, server time is used.

4. **No authentication required**: As per assignment constraints.

5. **Development uses in-memory MongoDB**: For easier local development without requiring MongoDB installation.

## Running Tests

```bash
# Unit tests
npm run test

# e2e tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Available Scripts

- `npm run start` - Start in development mode
- `npm run start:dev` - Start with hot reload
- `npm run start:prod` - Start in production mode
- `npm run build` - Build the application
- `npm run lint` - Run linter
- `npm run test` - Run unit tests
