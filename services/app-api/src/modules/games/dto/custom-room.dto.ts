import { Type } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsEnum, IsBoolean, IsInt, Min, Max, IsArray, ArrayMaxSize, ValidateNested, MaxLength, Matches, IsIn } from 'class-validator';
import { GameModeType, RoomVisibility, QuestionSourceType } from '@prisma/client';

export class CreateCustomRoomDto {
  @IsOptional() @IsInt() @Min(0) @Max(8640000000000000) startsAt?: number;
  @IsOptional() @IsInt() @Min(0) @Max(8640000000000000) endsAt?: number;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  languageId?: string = 'en';

  @IsEnum(GameModeType)
  @IsOptional()
  gameMode?: GameModeType = GameModeType.TRANSLATION_RUSH;

  @IsEnum(RoomVisibility)
  @IsOptional()
  visibility?: RoomVisibility = RoomVisibility.PUBLIC;

  @IsString()
  @IsOptional()
  password?: string;

  @IsEnum(QuestionSourceType)
  @IsOptional()
  sourceType?: QuestionSourceType = QuestionSourceType.SYSTEM_PRESET;

  @IsString()
  @IsOptional()
  sourceId?: string;

  @IsString()
  @IsOptional()
  difficulty?: string = 'INTERMEDIATE';

  @IsInt()
  @Min(5)
  @Max(50)
  @IsOptional()
  questionCount?: number = 10;

  @IsInt()
  @Min(2)
  @IsOptional()
  maxPlayers?: number = 10000;

  @IsBoolean()
  @IsOptional()
  isLiveMode?: boolean = false;

  @IsString()
  @IsOptional()
  liveProvider?: string = 'MOCK';

  @IsInt()
  @Min(5)
  @Max(60)
  @IsOptional()
  roundDurationSec?: number = 15;

  @IsBoolean()
  @IsOptional()
  allowLateJoin?: boolean = false;

  @IsBoolean()
  @IsOptional()
  penaltyForWrong?: boolean = false;

  @IsBoolean()
  @IsOptional()
  shuffleQuestions?: boolean = true;

  @IsBoolean()
  @IsOptional()
  shuffleOptions?: boolean = true;

  @IsBoolean()
  @IsOptional()
  showAnswerAfterEach?: boolean = true;
}

export class VerifyRoomPasswordDto {
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class InviteRoomPlayerDto {
  @IsString()
  @IsNotEmpty()
  inviteeUserId: string;
}

export class UpdateCustomRoomDto {
  @IsOptional() @IsEnum(QuestionSourceType) sourceType?: QuestionSourceType;
  @IsOptional() @IsString() sourceId?: string | null;

  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(GameModeType)
  @IsOptional()
  gameMode?: GameModeType;

  @IsEnum(RoomVisibility)
  @IsOptional()
  visibility?: RoomVisibility;

  @IsString()
  @IsOptional()
  password?: string;

  @IsOptional() @IsInt() @Min(0) @Max(8_640_000_000_000_000)
  startsAt?: number | null;

  @IsOptional() @IsInt() @Min(0) @Max(8_640_000_000_000_000)
  endsAt?: number | null;

  @IsString()
  @IsOptional()
  difficulty?: string;

  @IsInt()
  @Min(1)
  @Max(50)
  @IsOptional()
  questionCount?: number;

  @IsInt()
  @Min(2)
  @IsOptional()
  maxPlayers?: number;

  @IsInt()
  @Min(5)
  @Max(60)
  @IsOptional()
  roundDurationSec?: number;

  @IsBoolean()
  @IsOptional()
  penaltyForWrong?: boolean;

  @IsBoolean()
  @IsOptional()
  shuffleQuestions?: boolean;

  @IsBoolean()
  @IsOptional()
  shuffleOptions?: boolean;

  @IsBoolean()
  @IsOptional()
  showAnswerAfterEach?: boolean;
}



export class QuizQuestionDto {
  @IsString() @MaxLength(100) id: string;
  @IsString() @IsNotEmpty() @MaxLength(500) prompt: string;
  @IsOptional() @IsArray() @ArrayMaxSize(4)
  @IsString({ each: true }) @MaxLength(300, { each: true }) options?: string[];
  @IsOptional() @IsInt() @Min(0) @Max(3) correctOptionIndex?: number;
  @IsOptional() @IsString() @MaxLength(300) correctAnswer?: string;
  @IsOptional() @IsString() @MaxLength(1200) explanation?: string;
  @IsOptional() @MaxLength(2048) @Matches(/^(?:https?:\/\/[^\s]+|\/(?![\/\\])[^\s\\]+)$/u) imageUrl?: string;
  @IsOptional() @MaxLength(2048) @Matches(/^(?:https?:\/\/[^\s]+|\/(?![\/\\])[^\s\\]+)$/u) audioUrl?: string;
  @IsOptional() @IsInt() @Min(0) @Max(10000) points?: number;
  @IsOptional() @IsInt() @Min(5) @Max(120) durationSec?: number;
}

export class UpdateQuizRoomDto {
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => QuizQuestionDto)
  questions: QuizQuestionDto[];

  @IsOptional() @IsInt() @Min(0) @Max(8_640_000_000_000_000) startsAt?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(8_640_000_000_000_000) endsAt?: number | null;
  @IsOptional() @IsBoolean() showLeaderboard?: boolean;
  @IsOptional() @IsBoolean() showAnswerAfterEach?: boolean;
  @IsOptional() @IsBoolean() allowSpectators?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(10000) wrongPoints?: number;
  @IsOptional() @IsIn(['ROUND_BY_ROUND', 'EXAM', 'TIMED_RUN']) gameplayFormat?: 'ROUND_BY_ROUND' | 'EXAM' | 'TIMED_RUN';
  @IsOptional() @IsInt() @Min(0) @Max(14400) examTotalSeconds?: number;
  @IsOptional() @IsBoolean() showFinalLeaderboard?: boolean;
  @IsOptional() @IsBoolean() useSpeedBonus?: boolean;
  @IsOptional() @IsBoolean() roundUntimed?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(60) revealSec?: number;
  @IsOptional() @IsBoolean() showExplanation?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(60) chartSec?: number;
  @IsOptional() @IsInt() @Min(1) @Max(60) rankingSec?: number;
  @IsOptional() @IsInt() @Min(0) @Max(10000) liveBasePoints?: number;
  @IsOptional() @IsArray() @ArrayMaxSize(3) @IsInt({ each: true })
  @Min(0, { each: true }) @Max(10000, { each: true }) speedPoints?: number[];
}
