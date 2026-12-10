import { Controller, Get, Post, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { FakeArenaLiveService } from './fake-arena-live.service';

@ApiTags('Games / Dev Tools & Mock Data')
@Controller('games/fake-data')
export class FakeArenaLiveController {
  constructor(private readonly fakeService: FakeArenaLiveService) {}

  @Public()
  @Get('summary')
  @ApiOperation({ summary: 'Get count summary of seeded arena and live stream mock data' })
  async getSummary() {
    const summary = await this.fakeService.getSummary();
    return {
      success: true,
      data: summary,
    };
  }

  @Public()
  @Post('seed')
  @ApiOperation({ summary: 'Seed realistic fake data for Arena (Đấu Trường) and Live (TikTok Live)' })
  async seed(@Body('targetEmail') targetEmail?: string) {
    const result = await this.fakeService.seedData(targetEmail);
    return {
      success: true,
      message: 'Khởi tạo thành công dữ liệu mẫu cho Đấu Trường và Live Stream.',
      data: result,
    };
  }

  @Public()
  @Post('clean')
  @ApiOperation({ summary: 'Safely clean up all generated mock data, preserving real accounts' })
  async clean() {
    const result = await this.fakeService.cleanFakeData();
    return {
      success: true,
      message: 'Đã dọn dẹp an toàn toàn bộ dữ liệu mock của Đấu Trường và Live Stream.',
      data: result,
    };
  }

  @Public()
  @Post('simulate-live')
  @ApiOperation({ summary: 'Trigger simulated audience comments burst into an active live room' })
  simulateLive(
    @Body('roomCode') roomCode: string,
    @Body('count') count?: number,
  ) {
    if (!roomCode) {
      return {
        success: false,
        message: 'Vui lòng cung cấp mã phòng roomCode (ví dụ: EN-LIVE-REFLEX hoặc mã phòng bạn đang tạo).',
      };
    }
    const result = this.fakeService.simulateLiveBatch(roomCode, count || 8);
    return {
      success: true,
      message: `Đã kích hoạt mô phỏng ${result.simulatedCount} comment khán giả vào phòng ${result.roomCode}.`,
      data: result,
    };
  }
}
