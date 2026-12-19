import { Controller, Post, Get, Body, Query, UseGuards, Res, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response, Request } from 'express';
import { AIService } from './ai.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';

const ttsRateLimitMap = new Map<string, { count: number; resetAt: number }>();

@ApiTags('AI Vocabulary Assistant')
@Controller('ai')
export class AIController {
  constructor(private readonly aiService: AIService) {}

  @Public()
  @Get('semantic-search')
  @ApiOperation({ summary: 'Semantic search for vocabulary by concept or related idea' })
  semanticSearch(@Query('query') query: string) {
    return this.aiService.semanticSearch(query);
  }

  @Public()
  @Get('suggestions')
  @ApiOperation({ summary: 'Smart autocomplete and cached Q&A suggestions to save API tokens' })
  getSuggestions(@Query('q') q?: string) {
    return this.aiService.getChatSuggestions(q);
  }

  @Public()
  @Get('tts')
  @ApiOperation({ summary: 'Server-side high-fidelity Neural TTS Proxy (Brian Multilingual Male Voice, +25% Speed)' })
  async textToSpeech(
    @Query('text') text: string,
    @Query('lang') lang: string = 'auto',
    @Query('voice') voice: string = 'brian',
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const clean = (text || '').trim();
      if (!clean) {
        return res.status(400).send('Text is required');
      }

      if (clean.length > 300) {
        return res.status(400).send('Văn bản vượt quá độ dài tối đa 300 ký tự cho phát âm công khai.');
      }

      // IP-based Rate Limiter: max 30 requests per minute per IP
      const clientIp =
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.ip ||
        '127.0.0.1';
      const now = Date.now();
      const ipRecord = ttsRateLimitMap.get(clientIp);
      if (ipRecord && ipRecord.resetAt > now) {
        if (ipRecord.count >= 30) {
          return res.status(429).send('Tần suất yêu cầu phát âm vượt quá giới hạn (30 req/phút). Vui lòng thử lại sau.');
        }
        ipRecord.count += 1;
      } else {
        if (ttsRateLimitMap.size > 1000) {
          for (const [k, v] of ttsRateLimitMap.entries()) {
            if (v.resetAt <= now) ttsRateLimitMap.delete(k);
          }
        }
        ttsRateLimitMap.set(clientIp, { count: 1, resetAt: now + 60000 });
      }

      // 1. High-Fidelity Microsoft Edge Neural Multilingual Male Voice (+25% Fast Speed)
      try {
        // @ts-ignore
        const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
        const tts = new MsEdgeTTS();

        const neuralVoices: Record<string, string> = {
          en: 'en-US-BrianMultilingualNeural',
          de: 'de-DE-KatjaNeural', es: 'es-ES-ElviraNeural', fr: 'fr-FR-DeniseNeural',
          zh: 'zh-CN-XiaoxiaoNeural', ja: 'ja-JP-NanamiNeural', ko: 'ko-KR-SunHiNeural',
          th: 'th-TH-PremwadeeNeural', vi: 'vi-VN-NamMinhNeural',
          pt: 'pt-BR-FranciscaNeural', it: 'it-IT-IsabellaNeural',
          ru: 'ru-RU-SvetlanaNeural', ar: 'ar-SA-ZariyahNeural',
        };
        const selectedVoice = voice === 'namminh'
          ? 'vi-VN-NamMinhNeural'
          : neuralVoices[lang.toLowerCase().split('-')[0]] || 'en-US-BrianMultilingualNeural';

        await tts.setMetadata(selectedVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(clean, { rate: '+14%', pitch: '+0Hz' });

        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');

        audioStream.pipe(res);
        return;
      } catch (edgeErr) {
        console.warn('Edge Neural TTS streaming error, falling back:', edgeErr);
      }

      // 2. Fallback to Google TTS (Free & Fast)
      const supportedTtsLanguages = new Set(['en', 'de', 'es', 'fr', 'zh', 'ja', 'ko', 'th', 'vi', 'pt', 'it', 'ru', 'ar']);
      const requestedLang = lang.toLowerCase().split('-')[0];
      const targetLang = supportedTtsLanguages.has(requestedLang) ? requestedLang : 'en';
      const googleUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clean)}&tl=${targetLang}&client=tw-ob`;

      const response = await fetch(googleUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
      });

      if (!response.ok) {
        return res.status(response.status).send('TTS upstream failure');
      }

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const arrayBuffer = await response.arrayBuffer();
      return res.send(Buffer.from(arrayBuffer));
    } catch (err: any) {
      return res.status(500).send(err.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('pipeline')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Execute multi-tier AI pipeline (Search + Learning Engine + Router + Evaluation)' })
  pipelineQuery(
    @CurrentUser('id') userId: string,
    @Body('query') query: string,
    @Body('contextWord') contextWord?: string,
  ) {
    return this.aiService.pipelineQuery(userId, query, contextWord);
  }

  @UseGuards(JwtAuthGuard)
  @Post('explain')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Request deep educational explanation of a word calibrated to user level' })
  explainWord(
    @Body('word') word: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.aiService.explainWord(word, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('generate-sentences')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate graded example sentences across CEFR levels (A2-C1)' })
  generateSentences(
    @Body('word') word: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.aiService.generateSentences(word, userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('tutor')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Interactive chat with AI Personal Tutor' })
  tutorChat(
    @Body('message') message: string,
    @Body('contextWord') contextWord: string,
    @Body('language') language: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.aiService.tutorChat(message, userId, contextWord, language);
  }

  @UseGuards(JwtAuthGuard)
  @Post('tutor/analyze')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Analyze AI tutor conversation and reinforce Personal Vocabulary Brain' })
  analyzeConversation(
    @CurrentUser('id') userId: string,
    @Body('messages') messages: Array<{ role: string; content: string }>,
  ) {
    return this.aiService.analyzeTutorConversation(userId, messages);
  }

  @UseGuards(JwtAuthGuard)
  @Post('story')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate a short context story containing target vocabulary words' })
  generateStory(
    @CurrentUser('id') userId: string,
    @Body('words') words: string[],
    @Body('topic') topic?: string,
  ) {
    return this.aiService.generateStory(userId, words, topic);
  }

  @UseGuards(JwtAuthGuard)
  @Post('text-to-vocab')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Analyze raw text and extract high-yield vocabulary words' })
  textToVocabulary(
    @CurrentUser('id') userId: string,
    @Body('text') text: string,
  ) {
    return this.aiService.textToVocabulary(userId, text);
  }

  @UseGuards(JwtAuthGuard)
  @Post('sound-better')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Transform sentence into Correct, Natural, Professional, and Native-style expressions' })
  makeMeSoundBetter(
    @Body('sentence') sentence: string,
    @Body('topic') topic?: string,
    @Body('language') language?: string,
  ) {
    return this.aiService.makeMeSoundBetter(sentence, topic, language || 'en');
  }

  @UseGuards(JwtAuthGuard)
  @Post('roleplay')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Execute multi-turn real-world simulation and roleplay conversation' })
  roleplay(
    @CurrentUser('id') userId: string,
    @Body('scenarioId') scenarioId: string,
    @Body('message') message: string,
    @Body('history') history?: Array<{ role: string; content: string }>,
    @Body('language') language?: string,
  ) {
    return this.aiService.roleplayStep(userId, scenarioId, message, history, language || 'en');
  }

  @UseGuards(JwtAuthGuard)
  @Post('pronunciation')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Evaluate pronunciation with phoneme analysis, stress, and articulation guide' })
  evaluatePronunciation(
    @Body('word') word: string,
    @Body('spokenText') spokenText: string,
    @Body('mode') mode?: 'kid' | 'adult',
    @Body('language') language?: string,
  ) {
    return this.aiService.evaluatePronunciation(word, spokenText, mode, language);
  }

  @UseGuards(JwtAuthGuard)
  @Get('error-bank')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Retrieve user root-cause error bank and weakness heatmap' })
  getErrorBank(@CurrentUser('id') userId: string) {
    return this.aiService.getErrorBankAndHeatmap(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('smart-content')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Extract interactive smart transcript and practice from URL or text' })
  smartContent(@Body('source') source: string) {
    return this.aiService.smartContentExtract(source);
  }

  @UseGuards(JwtAuthGuard)
  @Get('power-score')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get holistic English Power Score (0-1000) and weekly AI coach report' })
  getPowerScore(@CurrentUser('id') userId: string) {
    return this.aiService.getEnglishPowerScoreAndReport(userId);
  }
}
