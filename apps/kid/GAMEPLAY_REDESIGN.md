# Kid Mini-game Redesign

## Experience goals

- Help a child understand the next action at a glance and begin playing without reading a long tutorial.
- Make English practice the action that advances the game, rather than decoration around a quiz.
- Give immediate, kind feedback. A wrong answer offers a clue or another try; it does not shame the player or erase earned progress.
- Keep each round short, make audio replay available, and use pictures, words, motion, and sound together so colour or audio is never the only cue.
- Let each game's central verb feel different while sharing navigation, progress, touch, pause, and reward conventions.

## Shared play pattern

`See or hear a clue → make one clear choice/action → see what changed → learn the word or pattern → continue.`

Use a short warm-up, a few varied rounds, and a clear finish. Raise challenge through one new distinction or combination at a time. Keep a no-timer practice path wherever timing is not the core skill. Do not print an answer beside an audio or meaning clue.

## Per-game loop and design direction

| Game | Player loop | Main design constraint |
| --- | --- | --- |
| Listen & Find | Hear a word → choose its picture → reveal and repeat the word | Keep the target audio-only before the choice. |
| Memory Flip | Turn two cards → match word and picture → hear the pair | Make matched pairs stay visible and let children take their time. |
| Word Pop | Hear a word → pop its matching word bubble → watch the word join a streak | Keep the target out of visible text; use gentle, predictable bubble motion. |
| Sort & Match | Pick an item → choose or drop it into a category → see the category rule | Provide tap-to-sort as well as drag. |
| Animal Hunt | Hear or read a target → explore hiding places → find and name the animal | Wrong spots reveal a small clue without resetting discoveries. |
| Phonics Monster | Hear a sound → feed a matching letter or word → blend it into a spoken word | Progress from single sounds to simple blends; pronounce the result. |
| Listen & Catch | Hear a word → catch the matching moving fruit → repeat it | Keep the target audio-led; allow replay and avoid a punitive miss timer. |
| Rocket Words | Read a meaning clue → fuel the rocket with the matching word → launch and add a star | Show the meaning as the clue and English words as choices, never both for the same answer. |
| Mountain Climb | Solve a vocabulary clue → move one foothold → reach the summit | Each answer visibly moves the climber; retries keep the current height. |
| Speak & Unlock | Hear a model → speak a short phrase → get a specific pronunciation hint → try again or open the door | Reward understandable attempts; never make speech recognition the only way to continue. |
| Build Sentence | Read a scene clue → arrange word carriages → hear the finished sentence | Allow tap-to-place and undo; explain one ordering hint after a miss. |
| Simon Says | Hear a command → choose the matching action card → see the mascot perform it | Keep the spoken command hidden in text until the answer is chosen. |
| Story Quest | Hear/read a short story beat → choose an item/action that fits → see the story respond | Choices should be supported by story context, not arbitrary right-answer guessing. |
| Cooking Time | Hear a recipe step → choose the ingredient/action → watch the recipe advance | Show what the recipe needs now and celebrate the finished dish. |
| Dress Character | Hear a clothing word → choose the matching item → see the character wear it | Keep the word spoken before selection; retain previously chosen clothes. |
| Treasure Map | Explore → solve a language gate → collect a useful clue → unlock the next landmark | Exploration must lead to a meaningful word task and visible progress. |
| Word Builder | Hear/see a meaning → place letter tiles → hear the completed word | Keep duplicate letters distinct, support undo, and offer progressive hints. |
| Word Catcher | Hear/read a clue → move the basket to a lane → catch the matching falling word | Basket position must affect the catch; a direct tap should not auto-move it. |
| Magic Castle | Learn a room clue → choose a useful spell/object → restore one room | Each room should teach a different language action and show a room-level payoff. |
| Boss Challenge | Complete five short skill phases → weaken the boss on each success → finish with a mixed-skill round | Avoid a single generic quiz repeated five times; preserve progress through retries. |
| Animal Rescue | Hear a word → identify the animal word to open a lock → rescue five animals | Rescue progress must be finite, visible, and tied to vocabulary recall. |

## Implementation status

- Shared game shell and catalog now use a responsive six-region illustrated map, shared round HUD, touch-sized controls, and contextual game prompts.
- Memory Flip uses one picture and one English word per pair; solved pairs remain face-up.
- Story Quest keeps answer labels hidden until a correct choice and gives a context clue after a miss.
- Animal Hunt hides the target name from its visual target banner so the audio prompt remains meaningful.
- Magic Castle uses an audio-led sentence match without printing the target sentence in the instruction banner.
- Boss Challenge includes an ordered word-tile sentence phase alongside its other skill rounds.
- Word Catcher uses a separate lane-selection action before the basket can catch a falling word.
- The remaining games retain their distinct mechanics documented above. Keep this table current when a game's core action changes; prompt and visual updates alone do not count as a gameplay redesign.
