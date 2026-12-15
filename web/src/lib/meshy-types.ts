export type MeshyTaskStatus = "PENDING" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED" | "CANCELED";

export interface MeshyTask {
  id: string;
  status: MeshyTaskStatus;
  progress?: number;
  task_error?: { message?: string; type?: string; code?: string } | null;
  output?: { model_urls?: Record<string, string | undefined> | null } | null;
}

export interface CreateTextTo3DInput {
  prompt: string;
  texture_model: string;
  ai_model?: string;
  enable_pbr?: boolean;
  should_texture?: boolean;
}
