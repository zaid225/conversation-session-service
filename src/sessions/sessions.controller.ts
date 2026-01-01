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

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  /**
   * POST /sessions
   * Create or upsert session (idempotent)
   * Returns 201 if created, 200 if already exists
   */
  @Post()
  @HttpCode(HttpStatus.OK) // Default to 200, we'll handle 201 in response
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

  /**
   * POST /sessions/:sessionId/events
   * Add event to session (idempotent)
   */
  @Post(':sessionId/events')
  @HttpCode(HttpStatus.OK)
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

  /**
   * GET /sessions/:sessionId
   * Get session with paginated events
   */
  @Get(':sessionId')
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

  /**
   * POST /sessions/:sessionId/complete
   * Complete session (idempotent)
   */
  @Post(':sessionId/complete')
  @HttpCode(HttpStatus.OK)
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
