import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type EventDocument = ConversationEvent & Document;

export enum EventType {
  USER_SPEECH = 'user_speech',
  BOT_SPEECH = 'bot_speech',
  SYSTEM = 'system',
}

@Schema({
  timestamps: true,
  collection: 'events',
})
export class ConversationEvent {
  @Prop({ required: true, index: true })
  eventId: string;

  @Prop({ required: true, index: true })
  sessionId: string;

  @Prop({ required: true, enum: EventType })
  type: EventType;

  @Prop({ type: Object, required: true })
  payload: Record<string, unknown>;

  @Prop({ required: true, type: Date, index: true })
  timestamp: Date;
}

export const EventSchema = SchemaFactory.createForClass(ConversationEvent);

// Compound unique index to ensure eventId is unique per session (idempotency)
EventSchema.index({ sessionId: 1, eventId: 1 }, { unique: true });

// Index for efficient pagination queries (events ordered by timestamp)
EventSchema.index({ sessionId: 1, timestamp: 1 });
