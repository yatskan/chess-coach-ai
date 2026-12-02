export function refersToPlayedLine(question: string): boolean {
  const text = question.toLowerCase().replace(/[*_`]/g, '');
  if (/\b(?:what if|suppose|if (?:I|we)|could (?:I|we) have|would (?:I|we) have|thinking of|considering)\b/i.test(text)) return false;
  const playedPhrases = [
    'the line i played',
    'the line we played',
    'the line i actually played',
    'the moves i played',
    'the continuation we played',
    'the continuation i played',
    'my actual game',
    'what i actually played',
    'the moves we played',
    'our actual game',
    'in my game',
    'what we actually played',
    'the continuation i chose'
  ];

  return playedPhrases.some(phrase => text.includes(phrase));
}
