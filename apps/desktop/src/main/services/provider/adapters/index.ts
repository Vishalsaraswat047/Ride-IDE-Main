import { providerRegistry } from "../index";
import { nvidiaAdapter } from "./nvidia";
import { openaiAdapter } from "./openai";
import { anthropicAdapter } from "./anthropic";
import { googleAdapter } from "./google";
import { ollamaAdapter } from "./ollama";
import { openrouterAdapter } from "./openrouter";
import { openaiCompatibleAdapter } from "./openai-compatible";
import { frodgeAdapter } from "./frodge";
import { ryzenAdapter } from "./ryzen";

export function registerBuiltinAdapters(): void {
  providerRegistry.registerAdapter(frodgeAdapter);
  providerRegistry.registerAdapter(ryzenAdapter);
  providerRegistry.registerAdapter(nvidiaAdapter);
  providerRegistry.registerAdapter(openaiAdapter);
  providerRegistry.registerAdapter(anthropicAdapter);
  providerRegistry.registerAdapter(googleAdapter);
  providerRegistry.registerAdapter(ollamaAdapter);
  providerRegistry.registerAdapter(openrouterAdapter);
  providerRegistry.registerAdapter(openaiCompatibleAdapter);
}

export * from "./nvidia";
export * from "./openai";
export * from "./anthropic";
export * from "./google";
export * from "./ollama";
export * from "./openrouter";
export * from "./openai-compatible";
export * from "./frodge";
export * from "./ryzen";