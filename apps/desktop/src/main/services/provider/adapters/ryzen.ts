import type { ProviderAdapter, ProviderConfig, ProviderModel, ProviderTestResult, ModelTestResult, ProviderCapabilities } from "../index";

const RYZEN_CAPABILITIES: ProviderCapabilities = {
  chat: true,
  completion: true,
  embeddings: false,
  images: false,
  audio: false,
  fineTuning: false,
  batch: false,
};

const RYZEN_KNOWN_MODELS: ProviderModel[] = [
  {
    id: "ryzen-7b-instruct",
    name: "RYZEN 7B Instruct",
    providerId: "",
    contextWindow: 32768,
    maxOutputTokens: 8192,
    supportsStreaming: true,
    supportsTools: true,
    supportsVision: false,
    supportsReasoning: true,
  },
  {
    id: "ryzen-3b-instruct",
    name: "RYZEN 3B Instruct",
    providerId: "",
    contextWindow: 16384,
    maxOutputTokens: 4096,
    supportsStreaming: true,
    supportsTools: true,
    supportsVision: false,
    supportsReasoning: true,
  },
  {
    id: "ryzen-1.5b-instruct",
    name: "RYZEN 1.5B Instruct",
    providerId: "",
    contextWindow: 8192,
    maxOutputTokens: 4096,
    supportsStreaming: true,
    supportsTools: true,
    supportsVision: false,
    supportsReasoning: true,
  },
];

export class RyzenAdapter implements ProviderAdapter {
  readonly id = "ryzen";
  readonly name = "RYZEN";
  readonly displayName = "RYZEN (Autonomous Agent)";
  readonly defaultBaseUrl = "http://127.0.0.1:11436";
  readonly kind = "local" as const;
  readonly capabilities = RYZEN_CAPABILITIES;
  readonly requiresApiKey = false;
  readonly modelsEndpoint = "/v1/models";

  getHeaders(config: ProviderConfig): Record<string, string> {
    return { "Content-Type": "application/json" };
  }

  transformRequest(config: ProviderConfig, request: unknown): unknown {
    return request;
  }

  transformResponse(response: unknown): unknown {
    return response;
  }

  async discoverModels(config: ProviderConfig): Promise<ProviderModel[]> {
    const baseUrl = config.baseUrl.replace(/\/+$/, "");
    const url = `${baseUrl}${this.modelsEndpoint}`;

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: this.getHeaders(config),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data: any = await response.json();

      if (!data || typeof data !== "object" || !Array.isArray(data.data)) {
        return RYZEN_KNOWN_MODELS.map(m => ({ ...m, providerId: config.id }));
      }

      return data.data
        .filter((item: any) =>
          item !== null && typeof item === "object" && "id" in item
        )
        .map((item: any) => ({
          id: item.id,
          name: item.id,
          providerId: config.id,
          contextWindow: 32768,
          maxOutputTokens: 8192,
          supportsStreaming: true,
          supportsTools: true,
          supportsVision: false,
          supportsReasoning: true,
          metadata: item,
        }));
    } catch (error) {
      console.warn(`[RyzenAdapter] Model discovery failed:`, error);
      return RYZEN_KNOWN_MODELS.map(m => ({ ...m, providerId: config.id }));
    }
  }

  async testConnection(config: ProviderConfig): Promise<ProviderTestResult> {
    const start = Date.now();

    try {
      const models = await this.discoverModels(config);
      const latency = Date.now() - start;

      return {
        success: true,
        latency,
        modelsFound: models.length,
        details: `Connected to RYZEN server. Found ${models.length} model(s).`,
      };
    } catch (error) {
      return {
        success: false,
        latency: Date.now() - start,
        error: error instanceof Error ? error.message : String(error),
        details: "Make sure RYZEN server is running and accessible at the configured URL.",
      };
    }
  }

  async testModel(config: ProviderConfig, modelId: string): Promise<ModelTestResult> {
    const start = Date.now();
    const baseUrl = config.baseUrl.replace(/\/+$/, "");

    try {
      const response = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: this.getHeaders(config),
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content: "Test" }],
          stream: false,
          max_tokens: 5,
          temperature: 0,
        }),
      });

      const latency = Date.now() - start;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        return {
          success: false,
          latency,
          error: `HTTP ${response.status}: ${errorText.slice(0, 200)}`,
        };
      }

      const data: any = await response.json().catch(() => ({}));
      const usage = data.usage?.total_tokens ?? 0;

      return {
        success: true,
        latency,
        tokensUsed: usage,
      };
    } catch (error) {
      return {
        success: false,
        latency: Date.now() - start,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

export const ryzenAdapter = new RyzenAdapter();