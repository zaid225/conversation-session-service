import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Session, SessionDocument, SessionStatus } from '../schemas/session.schema';
import {
  ConversationEvent,
  EventDocument,
} from '../schemas/event.schema';
import { CreateSessionDto } from '../dto/create-session.dto';
import { CreateEventDto } from '../dto/create-event.dto';

export interface UpsertResult {
  session: SessionDocument;
  created: boolean;
}

export interface AddEventResult {
  event: EventDocument;
  created: boolean;
}

@Injectable()
export class SessionRepository {
  constructor(
    @InjectModel(Session.name) private sessionModel: Model<SessionDocument>,
    @InjectModel(ConversationEvent.name) private eventModel: Model<EventDocument>,
  ) {}

  /**
   * Upsert session - creates if not exists, returns existing if it does
   * Uses findOneAndUpdate with upsert for atomic, idempotent operation
   * This ensures thread-safety under concurrent requests
   */
  async upsertSession(dto: CreateSessionDto): Promise<UpsertResult> {
    const now = new Date();
    const startedAt = dto.startedAt ? new Date(dto.startedAt) : now;

    // First, check if session already exists
    const existingSession = await this.sessionModel.findOne({ sessionId: dto.sessionId }).exec();

    if (existingSession) {
      return {
        session: existingSession,
        created: false,
      };
    }

    // Try to create the session
    // Use findOneAndUpdate with upsert for atomic operation
    // $setOnInsert only applies when creating a new document
    // This handles race conditions where multiple requests try to create the same session
    const session = await this.sessionModel.findOneAndUpdate(
      { sessionId: dto.sessionId },
      {
        $setOnInsert: {
          sessionId: dto.sessionId,
          status: dto.status || SessionStatus.INITIATED,
          language: dto.language,
          startedAt: startedAt,
          endedAt: null,
          metadata: dto.metadata || {},
        },
      },
      {
        upsert: true,
        new: true,
      },
    );

    // Since we checked for existing session above, if we get here and the session exists,
    // it means it was just created (either by us or a concurrent request)
    // We return created: true for simplicity - the important thing is idempotency
    return {
      session: session!,
      created: true,
    };
  }

  /**
   * Find session by sessionId
   */
  async findBySessionId(sessionId: string): Promise<SessionDocument | null> {
    return this.sessionModel.findOne({ sessionId }).exec();
  }

  /**
   * Add event to session - idempotent operation
   * Uses the compound unique index (sessionId, eventId) to prevent duplicates
   * Returns existing event if duplicate is attempted
   */
  async addEvent(
    sessionId: string,
    dto: CreateEventDto,
  ): Promise<AddEventResult> {
    const timestamp = dto.timestamp ? new Date(dto.timestamp) : new Date();

    try {
      // Try to create the event
      const event = await this.eventModel.create({
        eventId: dto.eventId,
        sessionId: sessionId,
        type: dto.type,
        payload: dto.payload,
        timestamp: timestamp,
      });

      // Update session status to active if it's initiated
      await this.sessionModel.updateOne(
        { sessionId, status: SessionStatus.INITIATED },
        { $set: { status: SessionStatus.ACTIVE } },
      );

      return { event, created: true };
    } catch (error: unknown) {
      // Handle duplicate key error (code 11000)
      if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
        // Return existing event for idempotency
        const existingEvent = await this.eventModel
          .findOne({ sessionId, eventId: dto.eventId })
          .exec();

        if (existingEvent) {
          return { event: existingEvent, created: false };
        }
      }
      throw error;
    }
  }

  /**
   * Get events for a session with pagination
   * Events are ordered by timestamp ascending
   */
  async getEventsBySessionId(
    sessionId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ events: EventDocument[]; total: number }> {
    const skip = (page - 1) * limit;

    const [events, total] = await Promise.all([
      this.eventModel
        .find({ sessionId })
        .sort({ timestamp: 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.eventModel.countDocuments({ sessionId }).exec(),
    ]);

    return { events, total };
  }

  /**
   * Complete session - idempotent operation
   * Only updates if session is not already completed/failed
   */
  async completeSession(sessionId: string): Promise<SessionDocument | null> {
    const result = await this.sessionModel.findOneAndUpdate(
      {
        sessionId,
        status: { $nin: [SessionStatus.COMPLETED, SessionStatus.FAILED] },
      },
      {
        $set: {
          status: SessionStatus.COMPLETED,
          endedAt: new Date(),
        },
      },
      { new: true },
    );

    // If not found with the filter, the session might already be completed
    // Return it as-is for idempotency
    if (!result) {
      return this.findBySessionId(sessionId);
    }

    return result;
  }

  /**
   * Check if session exists
   */
  async sessionExists(sessionId: string): Promise<boolean> {
    const count = await this.sessionModel.countDocuments({ sessionId }).exec();
    return count > 0;
  }
}
