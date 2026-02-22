import {
  parseSlackDraftBody,
  handleSlackDraft,
  type Env as SlackDraftEnv,
} from "./slack-draft.js";

export type Env = SlackDraftEnv;

export default {
  async fetch(
    request: Request,
    env: Env,
    _ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health" || url.pathname === "/") {
      return Response.json(
        { status: "ok", message: "Worker running. POST to /slack/draft with session_id, message, channel, sender." },
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (url.pathname === "/slack/draft") {
      if (request.method !== "POST") {
        return Response.json(
          {
            error: "Method Not Allowed",
            message: "Use POST with JSON body: { session_id, message, channel, sender }. GET/HEAD are not accepted.",
          },
          { status: 405, headers: { "Content-Type": "application/json", Allow: "POST" } }
        );
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return Response.json(
          { error: "Invalid JSON body" },
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      const parsed = parseSlackDraftBody(body);
      if (!parsed) {
        return Response.json(
          {
            error:
              "Missing or invalid body: need session_id (uuid), message, channel, sender; optional thread_ts",
          },
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      const result = await handleSlackDraft(parsed, env);
      if (!result.ok) {
        return Response.json(
          { error: result.error },
          { status: 500, headers: { "Content-Type": "application/json" } }
        );
      }
      return Response.json(
        { ok: true, approval_id: result.approval_id },
        { status: 201, headers: { "Content-Type": "application/json" } }
      );
    }

    return Response.json({ error: "Not Found", path: url.pathname }, { status: 404, headers: { "Content-Type": "application/json" } });
  },
};
