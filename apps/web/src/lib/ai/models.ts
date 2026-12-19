/**
 * Model identifiers for the AI routes.
 *
 * These live in one place because provider model IDs get retired. The app was
 * pinned to `llama-3.1-8b-instant`, which Groq has since removed — every AI
 * feature returned a 404 until this was changed, and the failure was invisible
 * from four separate hardcoded strings.
 *
 * To check what the account can currently reach:
 *   curl -H "Authorization: Bearer $GROQ_KEY" https://api.groq.com/openai/v1/models
 */

/** Text-only reasoning and classification. Returns clean JSON with `response_format`. */
export const GROQ_TEXT_MODEL = 'openai/gpt-oss-20b';

/** Vision model, used when a concern has photos attached. */
export const GEMINI_VISION_MODEL = 'gemini-2.0-flash';
