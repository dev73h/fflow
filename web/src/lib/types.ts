export type JobStatus = "queued" | "rendering" | "uploading" | "done" | "error" | "canceled";

export type Job = {
  id: string;
  kind: string;
  status: JobStatus;
  payload: Record<string, unknown>;
  output_key: string | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};
