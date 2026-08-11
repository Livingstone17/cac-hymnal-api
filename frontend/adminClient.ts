export interface ChangeReport {
  generatedAt: string;
  collections: Record<
    string,
    {
      added: number[];
      modified: number[];
      removed: number[];
    }
  >;
  totals: {
    added: number;
    modified: number;
    removed: number;
  };
}

export function createHymnalAdminClient({
  baseUrl,
  adminKey,
  fetchImpl = fetch
}: {
  baseUrl: string;
  adminKey: string;
  fetchImpl?: typeof fetch;
}) {
  async function request<T>(path: string, init: RequestInit = {}) {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        "x-admin-key": adminKey,
        ...(init.headers ?? {})
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `Request failed: ${response.status}`);
    }

    return data as T;
  }

  return {
    health() {
      return request<{
        ok: boolean;
        running: boolean;
        service: string;
      }>("/health", {
        headers: {
          // Health does not require the key, but this is harmless.
          "x-admin-key": adminKey
        }
      });
    },

    getChanges() {
      return request<ChangeReport>("/admin/changes");
    },

    sync() {
      return request<{
        ok: boolean;
        changes: ChangeReport;
        stdout: string;
        stderr: string;
      }>("/admin/sync", {
        method: "POST",
        body: "{}"
      });
    },

    publish() {
      return request<{
        ok: boolean;
        commitSha: string;
        branch: string;
        files: number;
        url: string;
      }>("/admin/publish", {
        method: "POST",
        body: "{}"
      });
    }
  };
}
