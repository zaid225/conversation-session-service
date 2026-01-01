import {
  IsString,
  IsNotEmpty,
  IsObject,
  IsEnum,
  IsOptional,
  IsDateString,
} from 'class-validator';
import { EventType } from '../schemas/event.schema';

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  eventId: string;

  @IsEnum(EventType)
  type: EventType;

  @IsObject()
  payload: Record<string, unknown>;

  @IsOptional()
  @IsDateString()
  timestamp?: string;
}
