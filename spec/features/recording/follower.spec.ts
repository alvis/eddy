import { describe, expect, it } from 'vitest';

import { estimateSpeech, splitWords } from '#film';

import { Follower } from '../../../src/features/recording/prompter/follower';
import {
  findHeard,
  toLetters,
} from '../../../src/features/recording/prompter/hearing';

const text = 'That used to take me eleven messages. Now it takes only one.';
const words = splitWords(text, 'en');

const getWord = (follower: Follower): string =>
  words[follower.position]?.text ?? 'end';

/**
 * lets somebody speak
 * @param follower follower that listens
 * @param seconds how long they speak
 */
const speak = (follower: Follower, seconds: number): void => {
  for (let time = 0; time < seconds - 0.001; time += 0.05) {
    follower.pass(0.05, true);
  }
};

describe('cl:Follower', () => {
  it('should move while a voice is heard and wait while it is not', () => {
    const follower = new Follower(words);

    expect(getWord(follower)).toBe('That');
    speak(follower, estimateSpeech('That used to '));
    expect(getWord(follower)).toBe('take');
    follower.pass(0.2, false);
    follower.pass(10, false);
    expect(getWord(follower)).toBe('take');
    speak(follower, 60);
    expect(getWord(follower)).toBe('end');
    // only words that were understood tell that the line was read
    expect(follower.isDone).toBe(false);
  });

  it('should have nothing to follow without words', () => {
    const follower = new Follower([]);

    follower.pass(1, true);

    expect(follower.position).toBe(0);
    expect(follower.isDone).toBe(false);
  });

  it('should keep the pace of the speaker', () => {
    const slow = new Follower(words, 2);

    speak(slow, estimateSpeech('That used to '));
    expect(getWord(slow)).toBe('used');
  });

  it('should find the end of the sentence when the speaker breathes', () => {
    const early = new Follower(words);
    const late = new Follower(words);

    speak(early, estimateSpeech('That used to take me eleven '));
    speak(late, estimateSpeech('That used to take me eleven messages. Now '));
    early.pass(0.4, false);
    late.pass(0.4, false);

    expect(getWord(early)).toBe('Now');
    expect(getWord(late)).toBe('Now');
  });

  it('should follow the words that were understood', () => {
    const follower = new Follower(words);

    follower.hear('that used to take');
    expect(getWord(follower)).toBe('me');
    // something that is not in the script holds the text soon
    follower.hear('that used to take sorry the phone is ringing again');
    speak(follower, 20);
    expect(['eleven', 'messages']).toContain(getWord(follower));

    follower.hear('... that used to take me 11 messages now it takes only');
    expect(getWord(follower)).toBe('one');
    expect(follower.isDone).toBe(false);
    follower.hear('... that used to take me 11 messages now it takes only one');
    expect(getWord(follower)).toBe('end');
    expect(follower.isDone).toBe(true);
  });

  it('should go back when the speaker begins again', () => {
    const follower = new Follower(words);

    follower.hear('that used to take me eleven messages now it');
    expect(getWord(follower)).toBe('takes');
    follower.hear(
      'that used to take me eleven messages now it no again that used to take me',
    );
    expect(getWord(follower)).toBe('eleven');
  });

  it('should move by hand', () => {
    const follower = new Follower(words);

    follower.move(2);
    expect(getWord(follower)).toBe('to');
    follower.move(-9);
    expect(getWord(follower)).toBe('That');
    follower.move(99);
    expect(getWord(follower)).toBe('end');
    follower.hear('that used to take');
    follower.move(-1);
    expect(getWord(follower)).toBe('take');
    expect(new Follower([]).position).toBe(0);
  });
});

describe('fn:findHeard', () => {
  it.each([
    [
      'Japanese',
      '以前は十一通のメッセージが必要でした。今は一通です。',
      '以前は11通のメッセージ',
      'が',
    ],
    [
      'Cantonese',
      '以前要發十一個訊息，而家只要一個。',
      '以前要發十一個信息',
      '，而',
    ],
    [
      'Arabic',
      'كان ذلك يستغرق إحدى عشرة رسالة. الآن واحدة تكفي.',
      'كان ذلك يستغرق احدى عشرة',
      ' رسالة',
    ],
    [
      'Thai',
      'เมื่อก่อนต้องส่งสิบเอ็ดข้อความ ตอนนี้แค่ข้อความเดียว',
      'เมื่อก่อนต้องส่งสิบเอ็ด',
      'ข้อความ',
    ],
    [
      'German',
      'Früher brauchte ich elf Nachrichten. Heute nur noch eine.',
      'früher brauchte ich',
      ' elf',
    ],
  ])('should find a place in %s', (...[, line, heard, next]) => {
    const end = findHeard(toLetters(line), toLetters(heard), { from: 0 })!;

    expect(toLetters(line).slice(end)).toMatch(
      new RegExp(`^${toLetters(next)}`, 'u'),
    );
  });

  it('should stay where it is when the same words come twice', () => {
    const script = toLetters('We try it. You try it. They try it.');
    const second = toLetters('We try it. You try it.').length;

    expect(findHeard(script, 'tryit', { from: second })).toBe(second);
    expect(findHeard(script, 'try', { from: 0 })).toBeUndefined();
    expect(findHeard('go', 'go', { from: 0 })).toBe(2);
  });
});
