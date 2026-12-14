/*
# Enable reloadable AI chat sessions

1. Purpose
- Today, saving an AI chat writes a one-time snapshot into `materials` (type='chat').
- The user wants to reopen past conversations and CONTINUE them, so the same row
  must be updatable and identifiable as an active chat session.

2. Changes (no destructive operations)
- Adds a partial index on `materials (user_id, created_at desc)` where type='chat'
  to make listing recent chat sessions fast.

3. Security
- No changes to RLS: existing owner-scoped policies already allow the owner to
  SELECT and UPDATE their own chat rows.

4. Notes
- Uses IF NOT EXISTS so re-running is safe.
*/

CREATE INDEX IF NOT EXISTS idx_materials_chat_sessions
  ON materials (user_id, created_at DESC)
  WHERE type = 'chat';
