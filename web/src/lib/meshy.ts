import type { CreateTextTo3DInput, MeshyTask } from "./meshy-types";

const apiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");
const TERMINAL = new Set(["SUCCEEDED", "FAILED", "CANCELED"]);

function endpoint(path: string): string {
  if (!apiUrl) throw new Error("VITE_API_URL is not configured");
  return apiUrl + path;
}

function retryDelayMs(header: string | null): number {
  if (!header) return 5000;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 5000;
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(`Freedom Arena API HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export async function createTextTo3D(input: CreateTextTo3DInput): Promise<{ task: MeshyTask; retryAfter: string | null }> {
  const response = await fetch(endpoint("/meshy/text-to-3d"), {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(input),
  });
  const task = await readJson<MeshyTask>(response);
  return { task, retryAfter: response.headers.get("Retry-After") };
}

export async function getMeshyTask(taskId: string): Promise<{ task: MeshyTask; retryAfter: string | null }> {
  const response = await fetch(endpoint(`/meshy/tasks/${encodeURIComponent(taskId)}`), {
    credentials: "include",
    headers: { accept: "application/json" },
  });
  const task = await readJson<MeshyTask>(response);
  return { task, retryAfter: response.headers.get("Retry-After") };
}

export async function waitForMeshyTask(
  taskId: string,
  options: { timeoutMs?: number; signal?: AbortSignal; initialRetryAfter?: string | null } = {},
): Promise<MeshyTask> {
  const deadline = Date.now() + (options.timeoutMs ?? 20 * 60 * 1000);
  let delay = retryDelayMs(options.initialRetryAfter ?? null);

  while (Date.now() < deadline) {
    if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, delay);
      options.signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      }, { once: true });
    });

    const result = await getMeshyTask(taskId);
    if (TERMINAL.has(result.task.status)) {
      if (result.task.status !== "SUCCEEDED") {
        throw new Error(result.task.task_error?.message ?? `Meshy task ended: ${result.task.status}`);
      }
      return result.task;
    }
    delay = retryDelayMs(result.retryAfter);
  }

  throw new Error("Meshy task polling timed out");
}

export async function downloadMeshyGlb(taskId: string): Promise<Blob> {
  const response = await fetch(endpoint(`/meshy/tasks/${encodeURIComponent(taskId)}/glb`), {
    credentials: "include",
  });
  if (!response.ok) throw new Error(`GLB download failed (HTTP ${response.status})`);
  return response.blob();
}
