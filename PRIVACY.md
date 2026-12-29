# Privacy

npcbit (BetterNPC) runs on your computer and in your game. It has no accounts, no telemetry and no server of its own.

The one exception is the optional voice builder, `src/voices.mjs`. When you run it, it sends the lines of dialogue to ElevenLabs with your own API key and saves the audio files next to your project. ElevenLabs handles that data under its own terms. The key is read from the environment on the build machine and is not written into the game.

Residents remember player IDs and what those players did, for the game you build. That data stays wherever your game keeps its saves. If it identifies real people, you are responsible for telling them.
