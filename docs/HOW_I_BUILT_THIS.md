# How I built this

Chess Coach was built with AI coding agents, and with the chess checked by software rather than by the model’s confidence.

One agent planned the work, reviewed every draft, and kept the rules in the rules library. A local model, through Ollama, drafted small pieces of code from a narrow prompt: the types, the behavior, and the edge cases for that one change. Drafts were read before they were kept. When a draft was wrong, it was corrected or dropped.

The app does not let a language model invent legal moves, grades, or engine scores. Stockfish and the rules library supply those. The optional coach model (`qwen3:8b`) only arranges facts the app has already checked, and the app rejects a reply that cites a move or a score it cannot verify. When that model is off, the built-in coach still answers from those same facts.

That split is the point. The agents sped up the writing. The chess stays grounded.
