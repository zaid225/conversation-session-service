import { Injectable, NotFoundException } from '@nestjs/common';
import { SessionRepository } from './repositories/session.repository';
import { CreateSessionDto } from './dto/create-session.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { PaginatedResponse } from './dto/pagination.dto';
import { SessionDocument, SessionStatus } from './schemas/session.schema';
import { EventDocument } from './schemas/event.schema';

export interface SessionWithEvents {
  session: SessionResponse;
  events: PaginatedResponse<EventResponse>;
}

export interface SessionResponse {
  sessionId: string;
  status: SessionStatus;
  language: string;
  startedAt: Date;
  endedAt: Date | null;
  metadata: Record<string, unknown>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface EventResponse {
  eventId: string;
  sessionId: string;
  type: string;
  payload: Record<string, unknown>;
  timestamp: Date;
  createdAt?: Date;
}

@Injectable()
export class SessionsService {
  constructor(private readonly sessionRepository: SessionRepository) {}

  /**
   * Create or return existing session (idempotent)
   */
  async createOrGetSession(
    dto: CreateSessionDto,
  ): Promise<{ session: SessionResponse; created: boolean }> {
    const result = await this.sessionRepository.upsertSession(dto);
    return {
      session: this.toSessionResponse(result.session),
      created: result.created,
    };
  }

  /**
   * Add event to session (idempotent)
   */
  async addEvent(
    sessionId: string,
    dto: CreateEventDto,
  ): Promise<{ event: EventResponse; created: boolean }> {
    // Check if session exists
    const sessionExists = await this.sessionRepository.sessionExists(sessionId);
    if (!sessionExists) {
      throw new NotFoundException(`Session with ID '${sessionId}' not found`);
    }

    const result = await this.sessionRepository.addEvent(sessionId, dto);
    return {
      event: this.toEventResponse(result.event),
      created: result.created,
    };
  }

  /**
   * Get session with paginated events
   */
  async getSessionWithEvents(
    sessionId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<SessionWithEvents> {
    const session = await this.sessionRepository.findBySessionId(sessionId);
    if (!session) {
      throw new NotFoundException(`Session with ID '${sessionId}' not found`);
    }

    const { events, total } = await this.sessionRepository.getEventsBySessionId(
      sessionId,
      page,
      limit,
    );

    const totalPages = Math.ceil(total / limit);

    return {
      session: this.toSessionResponse(session),
      events: {
        data: events.map((e) => this.toEventResponse(e)),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      },
    };
  }

  /**
   * Complete session (idempotent)
   */
  async completeSession(sessionId: string): Promise<SessionResponse> {
    const session = await this.sessionRepository.completeSession(sessionId);
    if (!session) {
      throw new NotFoundException(`Session with ID '${sessionId}' not found`);
    }

    return this.toSessionResponse(session);
  }

  /**
   * Transform session document to response
   */
  private toSessionResponse(session: SessionDocument): SessionResponse {
    const obj = session.toObject();
    return {
      sessionId: obj.sessionId,
      status: obj.status,
      language: obj.language,
      startedAt: obj.startedAt,
      endedAt: obj.endedAt,
      metadata: obj.metadata,
      createdAt: obj.createdAt,
      updatedAt: obj.updatedAt,
    };
  }

  /**
   * Transform event document to response
   */
  private toEventResponse(event: EventDocument): EventResponse {
    const obj = event.toObject();
    return {
      eventId: obj.eventId,
      sessionId: obj.sessionId,
      type: obj.type,
      payload: obj.payload,
      timestamp: obj.timestamp,
      createdAt: obj.createdAt,
    };
  }
}
