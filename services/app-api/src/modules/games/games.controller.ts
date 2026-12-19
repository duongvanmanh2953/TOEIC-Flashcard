import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { GamesService } from './games.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { GameModeType, Role, CefrLevel } from '@prisma/client';

@ApiTags('Realtime Games & Competitive Leaderboard')
@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Public()
  @Get('ai-opponents')
  @ApiOperation({ summary: 'List disclosed AI opponents for solo practice' })
  getAiOpponents() {
    return this.gamesService.getAiOpponents();
  }

  @Public()
  @Get('lobby')
  @ApiOperation({ summary: 'Get realtime game lobby status, daily operating hours, and schedule' })
  async getLobby() {
    const hoursStatus = this.gamesService.getOperatingHoursStatus();
    const schedule = await this.gamesService.getGameSchedule();
    const activeRooms = this.gamesService.roomManager.getActiveRooms().filter((room) => room.status !== 'WAITING').map((r) => ({
      roomCode: r.roomCode,
      gameMode: r.gameMode,
      title: r.title,
      status: r.status,
      playerCount: r.players.size,
      currentRound: r.currentRound,
      totalRounds: r.totalRounds,
      players: this.gamesService.roomManager.getInAppLeaderboard(r.roomCode)
        .filter((player) => player.isConnected)
        .map(({ userId, displayName, avatar, score, rank }) => ({ userId, displayName, avatar, score, rank })),
    }));

    return {
      hoursStatus,
      schedule,
      activeRooms,
    };
  }

  @Public()
  @Get('leaderboard')
  @ApiOperation({ summary: 'Get redesigned competitive leaderboard with Podium & Daily Champion' })
  async getLeaderboard(
    @Query('timeframe') timeframe?: 'daily' | 'weekly' | 'monthly' | 'all-time',
    @Query('gameMode') gameMode?: GameModeType,
    @Query('date') date?: string,
    @Query('userId') userId?: string,
  ) {
    return this.gamesService.getCompetitiveLeaderboard({
      timeframe,
      gameMode,
      date,
      currentUserId: userId,
    });
  }

  @Public()
  @Get('user-overview')
  @ApiOperation({ summary: 'Get public user Arena profile stats' })
  async getUserOverview(@Query('userId') userId: string) {
    if (!userId) return null;
    const overview = await this.gamesService.getUserArenaOverview(userId);
    return {
      userId: overview.userId,
      displayName: overview.displayName,
      avatar: overview.avatar,
      englishLevel: overview.englishLevel,
      arenaRank: overview.arenaRank,
      lifetimePoints: overview.lifetimePoints,
      weeklyPoints: overview.weeklyPoints,
      seasonPoints: overview.seasonPoints,
      currentStreak: overview.currentStreak,
      bestStreak: overview.bestStreak,
      matchesPlayed: overview.matchesPlayed,
      topThreeFinishes: overview.topThreeFinishes,
      bestRank: overview.bestRank,
      bestScore: overview.bestScore,
      totalXP: overview.totalXP,
      badges: overview.badges,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('my-overview')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user Arena overview' })
  async getMyOverview(@Req() req: any) {
    return this.gamesService.getUserArenaOverview(req.user?.id);
  }

  @Public()
  @Get('configs')
  @ApiOperation({ summary: 'Get public game mode configs' })
  async getConfigs() {
    return this.gamesService.getGameConfigs();
  }

  // =========================================================================
  // ADMIN GAME & QUESTION BANK MANAGEMENT
  // =========================================================================

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Post('admin/toggle-test-mode')
  @ApiOperation({ summary: 'Toggle game test mode (bypass 19:00-22:00 restriction for QA)' })
  toggleTestMode(@Body('enabled') enabled: boolean) {
    const status = this.gamesService.setTestMode(Boolean(enabled));
    return { testMode: status, message: `Test mode is now ${status ? 'ENABLED' : 'DISABLED'}` };
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Get('admin/questions')
  @ApiOperation({ summary: 'Admin: Get game questions pool' })
  getAdminQuestions(
    @Query('gameMode') gameMode?: GameModeType,
    @Query('cefrLevel') cefrLevel?: CefrLevel,
    @Query('search') search?: string,
  ) {
    return this.gamesService.getAdminQuestions({ gameMode, cefrLevel, search });
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Post('admin/questions')
  @ApiOperation({ summary: 'Admin: Add question to question bank' })
  createQuestion(@Body() body: any) {
    return this.gamesService.createQuestion(body);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Put('admin/questions/:id')
  @ApiOperation({ summary: 'Admin: Edit question' })
  updateQuestion(@Param('id') id: string, @Body() body: any) {
    return this.gamesService.updateQuestion(id, body);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Delete('admin/questions/:id')
  @ApiOperation({ summary: 'Admin: Delete question' })
  deleteQuestion(@Param('id') id: string) {
    return this.gamesService.deleteQuestion(id);
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Get('admin/configs')
  @ApiOperation({ summary: 'Admin: Get game schedules and configs' })
  getAdminConfigs() {
    return this.gamesService.getGameConfigs();
  }

  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Put('admin/configs/:id')
  @ApiOperation({ summary: 'Admin: Update game schedule and configuration' })
  updateAdminConfig(@Param('id') id: string, @Body() body: any) {
    return this.gamesService.updateGameConfig(id, body);
  }

  @Public()
  @Get('game-assets')
  @ApiOperation({ summary: 'Get game asset manifest with thumbnails and metadata' })
  getGameAssets(@Query('category') category?: string) {
    const { loadManifestData } = require('./game-assets.controller');
    return loadManifestData(category);
  }
}

