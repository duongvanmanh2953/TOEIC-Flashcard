import { describe, expect, it } from 'vitest';
import apiBank from '../../../api/src/modules/games/live-toeic-bank.json';
import appBank from '../../../../services/app-api/src/modules/games/live-toeic-bank.json';
import { buildMultipleChoiceQuestion } from '../../../api/src/modules/games/multilingual-questions.data';

describe('Live TOEIC question bank', () => {
  it('keeps both API deployments on the same 100 distinct entries', () => {
    expect(apiBank).toEqual(appBank);
    expect(apiBank).toHaveLength(100);
    expect(new Set(apiBank.map(item => item.id)).size).toBe(100);
    expect(new Set(apiBank.map(item => item.targetWord.toLowerCase())).size).toBe(100);
  });

  it('builds unambiguous vocabulary, recognition and missing-word questions', () => {
    for (const item of apiBank) {
      expect(item.exampleSentence.toLowerCase()).toContain(item.targetWord.toLowerCase());
      for (const type of ['VOCABULARY_QUIZ', 'WORD_RECOGNITION', 'MISSING_WORD']) {
        const question = buildMultipleChoiceQuestion(item, type);
        const options = question.options!.map(option => String(option).slice(3));
        const answer = type === 'VOCABULARY_QUIZ' ? item.meaningVi : item.targetWord;
        expect(new Set(options).size).toBe(4);
        expect(options[question.correctOptionIndex!]).toBe(answer);
        expect(question.acceptedAnswers).toContain(answer.toLowerCase());
        if (type === 'MISSING_WORD') {
          expect(question.prompt).toContain('______');
          expect(question.prompt.toLowerCase()).not.toContain(item.targetWord.toLowerCase());
        }
      }
    }
  });
});
