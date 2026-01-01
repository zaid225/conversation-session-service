# Design Document

## 1. How did you ensure idempotency?

Idempotency is ensured at multiple levels:

### Session Creation (POST /sessions)
- Uses MongoDB's `findOneAndUpdate` with `upsert: true` and `$setOnInsert` operator
- The `$setOnInsert` operator only sets fields when a new document is created
- If the session already exists, it returns the existing session unchanged
- This is atomic - even with concurrent requests for the same sessionId, only one document is created

```typescript
// Only sets these fields on insert, not on update
$setOnInsert: {
  sessionId: dto.sessionId,
  status: SessionStatus.INITIATED,
  language: dto.language,
  // ...
}
```

### Event Addition (POST /sessions/:sessionId/events)
- Uses a compound unique index on `(sessionId, eventId)` to prevent duplicates
- If a duplicate event is submitted, MongoDB throws error code 11000
- We catch this error and return the existing event instead of failing
- This ensures the same event can be safely submitted multiple times

```typescript
// Compound unique index
EventSchema.index({ sessionId: 1, eventId: 1 }, { unique: true });
```

### Session Completion (POST /sessions/:sessionId/complete)
- Uses conditional update that only modifies sessions not already completed/failed
- If the session is already completed, we return the existing session state
- Multiple completion requests return the same result

```typescript
findOneAndUpdate(
  { sessionId, status: { $nin: [SessionStatus.COMPLETED, SessionStatus.FAILED] } },
  { $set: { status: SessionStatus.COMPLETED, endedAt: new Date() } }
)
```

## 2. How does your design behave under concurrent requests?

### Session Creation
- **Atomic Operation**: `findOneAndUpdate` with `upsert: true` is atomic in MongoDB
- **Race Condition Handling**: If two requests try to create the same session simultaneously:
  - First request: Creates the session
  - Second request: Gets the existing session (due to `$setOnInsert`)
- **No Data Loss**: Both requests succeed, but only one session is created

### Event Addition
- **Unique Index Protection**: The compound unique index `(sessionId, eventId)` prevents duplicate events
- **Concurrent Event Writes**: Different events can be added concurrently without conflict
- **Same Event Concurrently**: If the same eventId is submitted twice simultaneously:
  - First request: Creates the event
  - Second request: Catches duplicate key error, returns existing event
- **Timestamp Ordering**: Events are stored with timestamps and ordered by timestamp when retrieved

### Session Completion
- **Conditional Update**: Only updates if status is not already completed/failed
- **Safe Concurrent Completion**: Multiple concurrent completion requests all succeed, but only one actually modifies the document

## 3. What MongoDB indexes did you choose and why?

### Sessions Collection

| Index | Fields | Type | Purpose |
|-------|--------|------|---------|
| Primary | `sessionId` | Unique | Fast session lookup, prevents duplicates |
| Status + Time | `status, startedAt` | Compound | Query sessions by status (e.g., "all active sessions"), ordered by start time |
| Created | `createdAt` | Single | General time-based queries and cleanup operations |

### Events Collection

| Index | Fields | Type | Purpose |
|-------|--------|------|---------|
| Session + Event | `sessionId, eventId` | Compound Unique | Ensures eventId uniqueness per session, fast event lookup |
| Session + Timestamp | `sessionId, timestamp` | Compound | Pagination query: get events for a session ordered by time |
| Session | `sessionId` | Single | Fast lookup of all events for a session |
| Timestamp | `timestamp` | Single | Time-based queries across all events |

### Why These Indexes?

1. **Unique sessionId index**: Essential for idempotent session creation and fast session lookups by the primary identifier

2. **Compound unique (sessionId, eventId)**: Enforces the business rule that eventId must be unique per session, not globally. This allows the same eventId to exist in different sessions while ensuring idempotency.

3. **Compound (sessionId, timestamp)**: Optimizes the most common query - fetching paginated events for a session ordered by time. Without this index, MongoDB would need to scan all events and sort them.

4. **Status + startedAt compound**: Supports administrative queries like "find all active sessions" efficiently, ordered chronologically.

## 4. How would you scale this system for millions of sessions per day?

### Database Layer

1. **Sharding by sessionId**
   - Use `sessionId` as the shard key
   - Distributes sessions across multiple MongoDB nodes
   - All events for a session stay on the same shard (locality)

2. **Read Replicas**
   - Configure replica sets with read preference for GET operations
   - Reduces load on primary for session/event reads

3. **Time-based Archival**
   - Archive completed sessions older than X days to cold storage
   - Reduces active dataset size
   - Use TTL indexes or background jobs

### Application Layer

1. **Horizontal Scaling**
   - Deploy multiple NestJS instances behind a load balancer
   - Stateless design allows easy horizontal scaling
   - Each instance connects to the same MongoDB cluster

2. **Connection Pooling**
   - Configure Mongoose connection pool size appropriately
   - Prevents connection exhaustion under high load

3. **Caching Layer**
   - Add Redis for frequently accessed sessions
   - Cache-aside pattern for session reads
   - Invalidate on session updates

### Infrastructure

1. **Message Queue for Events**
   - Use Kafka/RabbitMQ for high-throughput event ingestion
   - Decouples event receipt from processing
   - Enables batch writes to MongoDB

2. **Rate Limiting**
   - Implement per-client rate limiting
   - Protects against abuse and ensures fair resource allocation

3. **Monitoring & Alerting**
   - Track query performance with MongoDB slow query logs
   - Monitor index usage and adjust as needed
   - Set up alerts for connection pool exhaustion

### Proposed Architecture at Scale

```
                    ┌─────────────┐
                    │   Load      │
                    │  Balancer   │
                    └──────┬──────┘
                           │
           ┌───────────────┼───────────────┐
           │               │               │
     ┌─────┴─────┐   ┌─────┴─────┐   ┌─────┴─────┐
     │  NestJS   │   │  NestJS   │   │  NestJS   │
     │ Instance  │   │ Instance  │   │ Instance  │
     └─────┬─────┘   └─────┬─────┘   └─────┬─────┘
           │               │               │
           └───────────────┼───────────────┘
                           │
                    ┌──────┴──────┐
                    │    Redis    │
                    │   (Cache)   │
                    └──────┬──────┘
                           │
     ┌─────────────────────┼─────────────────────┐
     │                     │                     │
┌────┴────┐          ┌─────┴─────┐         ┌────┴────┐
│ MongoDB │          │  MongoDB  │         │ MongoDB │
│ Shard 1 │          │  Shard 2  │         │ Shard 3 │
└─────────┘          └───────────┘         └─────────┘
```

## 5. What did you intentionally keep out of scope, and why?

### Authentication & Authorization
- **Why excluded**: Assignment explicitly stated "No authentication required"
- **Impact**: All endpoints are publicly accessible
- **If included**: Would add JWT/OAuth2, role-based access control

### Background Jobs / Queues
- **Why excluded**: Assignment stated "No background jobs or queues"
- **Impact**: All processing is synchronous
- **If included**: Would use Bull/BullMQ for async event processing, session cleanup

### Comprehensive Test Suite
- **Why excluded**: Time constraints; focus on core functionality
- **Impact**: Limited automated verification
- **If included**: Would add unit tests for services, integration tests for repositories, e2e tests for endpoints

### Rate Limiting
- **Why excluded**: Simple solution scope
- **Impact**: No protection against abuse
- **If included**: Would use @nestjs/throttler or custom middleware

### API Versioning
- **Why excluded**: Single version scope
- **Impact**: No backward compatibility guarantees
- **If included**: Would use /v1/sessions prefix

### Soft Deletes
- **Why excluded**: Not required by specification
- **Impact**: No data recovery mechanism
- **If included**: Would add `deletedAt` field and filter queries

### WebSocket Support for Real-time Updates
- **Why excluded**: Not required; REST-only specification
- **Impact**: Clients must poll for updates
- **If included**: Would emit events on session/event creation

### Detailed Logging & Metrics
- **Why excluded**: Basic logging only
- **Impact**: Limited observability
- **If included**: Would add structured logging, Prometheus metrics, distributed tracing

### Input Sanitization for Metadata/Payload
- **Why excluded**: Generic object storage as specified
- **Impact**: Clients can store any valid JSON
- **If included**: Would add size limits, schema validation

### Session Expiration/TTL
- **Why excluded**: Not specified in requirements
- **Impact**: Sessions persist indefinitely
- **If included**: Would add TTL index or background cleanup job

---

## Additional Design Decisions

### Repository Pattern
Chose to implement a repository layer to:
- Separate data access logic from business logic
- Make the service layer testable with mocked repositories
- Enable future data source changes without service modifications

### DTO Validation
Used class-validator decorators to:
- Validate input at the controller level
- Provide clear error messages for invalid requests
- Ensure type safety throughout the application

### Global Exception Filter
Implemented to:
- Provide consistent error response format
- Handle MongoDB-specific errors gracefully
- Log unhandled exceptions for debugging

### In-Memory MongoDB for Development
Added mongodb-memory-server to:
- Allow development without installing MongoDB
- Simplify CI/CD pipeline setup
- Enable quick testing and prototyping
