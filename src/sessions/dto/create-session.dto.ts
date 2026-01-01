import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsObject,
  IsEnum,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SessionStatus } from '../schemas/session.schema';

export class CreateSessionDto {
  @ApiProperty({
    description: 'Unique identifier for the session',
    example: 'session-123-abc',
  })
  @IsString()
  @IsNotEmpty()
  sessionId: string;

  @ApiProperty({
    description: 'Language code for the conversation',
    example: 'en-US',
  })
  @IsString()
  @IsNotEmpty()
  language: string;

  @ApiPropertyOptional({
    description: 'Current status of the session',
    enum: SessionStatus,
    default: SessionStatus.INITIATED,
    example: SessionStatus.INITIATED,
  })
  @IsOptional()
  @IsEnum(SessionStatus)
  status?: SessionStatus;

  @ApiPropertyOptional({
    description: 'Timestamp when the session started (ISO 8601 format)',
    example: '2024-01-15T10:30:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  startedAt?: string;

  @ApiPropertyOptional({
    description: 'Additional metadata for the session',
    example: { userId: 'user-456', platform: 'web' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
