import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { SessionsService, SessionWithEvents, SessionResponse, EventResponse } from './sessions.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { PaginationDto } from './dto/pagination.dto';

interface CreateSessionResponse {
  message: string;
  created: boolean;
  session: SessionResponse;
}

interface AddEventResponse {
  message: string;
  created: boolean;
  event: EventResponse;
}

interface CompleteSessionResponse {
  message: string;
  session: SessionResponse;
}

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Create or get session',
    description:
      'Creates a new session or returns existing one if sessionId already exists (idempotent). ' +
      'Returns 200 with created=true if new session was created, or created=false if session already existed.',
  })
  @ApiBody({ type: CreateSessionDto })
  @ApiResponse({
    status: 200,
    description: 'Session created or already exists',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Session created successfully' },
        created: { type: 'boolean', example: true },
        session: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', example: 'session-123-abc' },
            status: { type: 'string', example: 'initiated' },
            language: { type: 'string', example: 'en-US' },
            startedAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
            endedAt: { type: 'string', nullable: true, example: null },
            metadata: { type: 'object', example: { userId: 'user-456' } },
            createdAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
            updatedAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request - validation error' })
  async createSession(
    @Body() createSessionDto: CreateSessionDto,
  ): Promise<CreateSessionResponse> {
    const { session, created } =
      await this.sessionsService.createOrGetSession(createSessionDto);

    return {
      message: created
        ? 'Session created successfully'
        : 'Session already exists',
      created,
      session,
    };
  }

  @Post(':sessionId/events')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Add event to session',
    description:
      'Adds a new event to the specified session (idempotent). ' +
      'If an event with the same eventId already exists in the session, it returns the existing event.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'The unique session identifier',
    example: 'session-123-abc',
  })
  @ApiBody({ type: CreateEventDto })
  @ApiResponse({
    status: 200,
    description: 'Event added or already exists',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Event added successfully' },
        created: { type: 'boolean', example: true },
        event: {
          type: 'object',
          properties: {
            eventId: { type: 'string', example: 'event-001' },
            sessionId: { type: 'string', example: 'session-123-abc' },
            type: { type: 'string', example: 'user_speech' },
            payload: { type: 'object', example: { text: 'Hello' } },
            timestamp: { type: 'string', example: '2024-01-15T10:30:05.000Z' },
            createdAt: { type: 'string', example: '2024-01-15T10:30:05.000Z' },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request - validation error' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async addEvent(
    @Param('sessionId') sessionId: string,
    @Body() createEventDto: CreateEventDto,
  ): Promise<AddEventResponse> {
    const { event, created } = await this.sessionsService.addEvent(
      sessionId,
      createEventDto,
    );

    return {
      message: created ? 'Event added successfully' : 'Event already exists',
      created,
      event,
    };
  }

  @Get(':sessionId')
  @ApiOperation({
    summary: 'Get session with events',
    description:
      'Retrieves a session by its ID along with paginated events. ' +
      'Use page and limit query parameters to control pagination.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'The unique session identifier',
    example: 'session-123-abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Session with paginated events',
    schema: {
      type: 'object',
      properties: {
        session: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', example: 'session-123-abc' },
            status: { type: 'string', example: 'active' },
            language: { type: 'string', example: 'en-US' },
            startedAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
            endedAt: { type: 'string', nullable: true, example: null },
            metadata: { type: 'object', example: {} },
            createdAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
            updatedAt: { type: 'string', example: '2024-01-15T10:35:00.000Z' },
          },
        },
        events: {
          type: 'object',
          properties: {
            data: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  eventId: { type: 'string', example: 'event-001' },
                  sessionId: { type: 'string', example: 'session-123-abc' },
                  type: { type: 'string', example: 'user_speech' },
                  payload: { type: 'object', example: { text: 'Hello' } },
                  timestamp: { type: 'string', example: '2024-01-15T10:30:05.000Z' },
                  createdAt: { type: 'string', example: '2024-01-15T10:30:05.000Z' },
                },
              },
            },
            pagination: {
              type: 'object',
              properties: {
                page: { type: 'number', example: 1 },
                limit: { type: 'number', example: 20 },
                total: { type: 'number', example: 45 },
                totalPages: { type: 'number', example: 3 },
                hasNextPage: { type: 'boolean', example: true },
                hasPrevPage: { type: 'boolean', example: false },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async getSession(
    @Param('sessionId') sessionId: string,
    @Query() paginationDto: PaginationDto,
  ): Promise<SessionWithEvents> {
    return this.sessionsService.getSessionWithEvents(
      sessionId,
      paginationDto.page,
      paginationDto.limit,
    );
  }

  @Post(':sessionId/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Complete a session',
    description:
      'Marks a session as completed (idempotent). ' +
      'Sets the session status to "completed" and records the end time.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'The unique session identifier',
    example: 'session-123-abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Session completed successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Session completed successfully' },
        session: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', example: 'session-123-abc' },
            status: { type: 'string', example: 'completed' },
            language: { type: 'string', example: 'en-US' },
            startedAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
            endedAt: { type: 'string', example: '2024-01-15T11:00:00.000Z' },
            metadata: { type: 'object', example: {} },
            createdAt: { type: 'string', example: '2024-01-15T10:30:00.000Z' },
            updatedAt: { type: 'string', example: '2024-01-15T11:00:00.000Z' },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async completeSession(
    @Param('sessionId') sessionId: string,
  ): Promise<CompleteSessionResponse> {
    const session = await this.sessionsService.completeSession(sessionId);

    return {
      message: 'Session completed successfully',
      session,
    };
  }
}
