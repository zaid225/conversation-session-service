import {
  IsString,
  IsNotEmpty,
  IsObject,
  IsEnum,
  IsOptional,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EventType } from '../schemas/event.schema';

export class CreateEventDto {
  @ApiProperty({
    description: 'Unique identifier for the event within the session',
    example: 'event-001',
  })
  @IsString()
  @IsNotEmpty()
  eventId: string;

  @ApiProperty({
    description: 'Type of the event',
    enum: EventType,
    example: EventType.USER_SPEECH,
  })
  @IsEnum(EventType)
  type: EventType;

  @ApiProperty({
    description: 'Event payload containing the event data',
    example: { text: 'Hello, how can I help you?', confidence: 0.95 },
  })
  @IsObject()
  payload: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Timestamp of the event (ISO 8601 format). Defaults to current time if not provided.',
    example: '2024-01-15T10:30:05.000Z',
  })
  @IsOptional()
  @IsDateString()
  timestamp?: string;
}
