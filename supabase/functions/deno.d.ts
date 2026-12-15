// Minimal typings for the Deno runtime used by Supabase edge functions,
// so the editor's TypeScript server understands `Deno.*` in these files.
// Not used at deploy time (Deno ships its own types).
declare namespace Deno {
  const env: {
    get(key: string): string | undefined;
  };
  function serve(handler: (req: Request) => Response | Promise<Response>): unknown;
}
