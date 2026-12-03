import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { xLength } from "./xlen";
import type { CleanResult, Drafts, Story, VoiceExample } from "./types";

// Default is a model on the AI Gateway free tier (tested 2026-12-03). Claude needs paid credit:
// set UB_MODEL=anthropic/claude-sonnet-5.5 once credit is added.
const MODEL = process.env.UB_MODEL ?? "deepseek/deepseek-v4-flash";

// Some free models don't support native JSON schema mode; the SDK falls back fine, so silence the warning.
(globalThis as { AI_SDK_LOG_WARNINGS?: boolean }).AI_SDK_LOG_WARNINGS = false;

/** Turn gateway errors into a message Sam can act on. */
function friendly(e: unknown): never {
  const msg = e instanceof Error ? e.message : String(e);
  if (/free tier users do not have access/i.test(msg))
    throw new Error(`The model ${MODEL} isn't on the AI Gateway free tier. Remove UB_MODEL from .env.local to use the free default, or add credit at vercel.com → AI Gateway.`);
  if (/insufficient|credit|balance/i.test(msg)) throw new Error("Vercel AI Gateway is out of credit. Top it up at vercel.com → AI Gateway.");
  if (/unauthori[sz]ed|invalid api key|401/i.test(msg)) throw new Error("The AI Gateway key was rejected. Check AI_GATEWAY_API_KEY in .env.local and restart.");
  throw new Error(`AI request failed: ${msg.slice(0, 200)}`);
}

export const aiEnabled = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

function articleBlock(s: Story) {
  return [
    `Headline: ${s.title}`,
    `Source: ${s.source}`,
    s.summary && `Summary: ${s.summary}`,
    s.articleText ? `Article text:\n${s.articleText.slice(0, 9000)}` : "(Full article text not available; rely only on headline and summary.)",
  ]
    .filter(Boolean)
    .join("\n");
}

const CLEAN_SYSTEM = `You are the copy editor for "Unwired Brain", Sam's personal channel where he reacts to news with short, opinionated comments.

Your job, in order:
1. cleaned: fix ONLY spelling, grammar and punctuation in Sam's comment. Keep his opinion, tone, word choice and strong language exactly, including insults and sarcasm. Never soften, never add words that change meaning. Be thorough with mechanics: missing commas (direct address like "Thank you, idiots", introductory phrases, between clauses), hyphenated compound adjectives (super-rich), capitalisation and spelling. A good editor fixes all of them in one pass.
2. changes: list each fix briefly, e.g. "super reach → super-rich".
3. secondOpinion: Sam wants a heads-up if his comment may rest on a misreading of the article, so he doesn't look foolish. If the comment's premise clearly conflicts with what the article says, write at most two neutral sentences: what the article actually says, and how his point could still hold. This is advice, not a verdict; don't lecture or judge the opinion itself. If the comment is consistent with the article or is pure opinion, return null.
4. flags: short notes only for (a) insults or attacks on named people (fine to post, just noted), (b) specific numbers or concrete factual statements in the comment that the article contradicts. Opinions, sarcasm, exaggeration and rhetoric (e.g. "destroying the world", "back to the stone age") are NEVER flags. Empty array if none.
5. supportingFacts: up to 3 short facts taken from the article that back up or give context to Sam's point. Paraphrase; never invent.`;

export async function cleanComment(story: Story, comment: string): Promise<CleanResult> {
  if (!aiEnabled()) return fallbackClean(comment);
  const { output } = await generateText({
    model: MODEL,
    system: CLEAN_SYSTEM,
    prompt: `${articleBlock(story)}\n\nSam's comment:\n${comment}`,
    output: Output.object({
      schema: z.object({
        cleaned: z.string(),
        changes: z.array(z.string()),
        secondOpinion: z.string().nullable(),
        flags: z.array(z.string()),
        supportingFacts: z.array(z.string()),
      }),
    }),
  }).catch(friendly);
  return output;
}

const DRAFT_SYSTEM = `You write posts for "Unwired Brain", Sam's channel where he reposts news with his own comment.

Rules:
- Sam's comment is the heart of the post. Include it word for word. Do not reword, soften or extend it.
- Add only brief, factual context from the article so readers get the point. Paraphrase; never copy article sentences; never invent facts, numbers or quotes.
- Write as Sam, first person, direct. Never refer to Sam in the third person ("Sam thinks…"). No hashtags, no emoji unless Sam's own examples use them.
- Never attribute Sam's opinion to people in the article. Headlines and context must be factually accurate.
- x: one post. If it will quote the original post, the context can be very short. If not, a link will be appended automatically, so the text MUST be at most 250 characters (count them). If quoting, at most 275. If Sam's comment is long, keep the context to a few words. Never put a URL in the text.
- siteHeadline: a short, punchy headline (max 9 words) in Sam's voice.
- siteBody: 2-3 short sentences of factual context for the website, paraphrased from the article. Context only: don't repeat or summarise Sam's opinion.
- Match the style of Sam's past posts when examples are given.`;

export async function draftPosts(story: Story, comment: string, quoting: boolean, examples: VoiceExample[]): Promise<Drafts> {
  if (!aiEnabled()) return fallbackDrafts(story, comment);
  const ex = examples
    .slice(-8)
    .map((e) => `Comment: ${e.comment}\nFinal ${e.platform} post: ${e.final}`)
    .join("\n---\n");
  const prompt = `${articleBlock(story)}\n\nSam's comment (use verbatim):\n${comment}\n\nThe X post ${quoting ? "WILL quote the publisher's original post" : "will have the article link appended"}.\n\n${ex ? `Sam's past posts:\n${ex}` : "No past examples yet."}`;
  const schema = z.object({ x: z.string(), siteHeadline: z.string(), siteBody: z.string() });
  const fits = (x: string) => xLength(quoting ? x : `${x}\n\nhttps://t.co/x`) <= 280;

  let { output } = await generateText({ model: MODEL, system: DRAFT_SYSTEM, prompt, output: Output.object({ schema }) }).catch(friendly);
  if (!fits(output.x)) {
    // One retry with explicit feedback, then fall back to the comment alone.
    const limit = quoting ? 275 : 250;
    const retry = await generateText({
      model: MODEL,
      system: DRAFT_SYSTEM,
      prompt: `${prompt}\n\nYour previous X post was ${[...output.x].length} characters:\n${output.x}\n\nRewrite only the x field to be at most ${limit} characters, keeping Sam's comment word for word and cutting the context.`,
      output: Output.object({ schema }),
    }).catch(friendly);
    output = { ...output, x: retry.output.x };
    if (!fits(output.x) && fits(comment)) output.x = comment;
  }
  return output;
}

// Without an AI key the prototype still works: simple rule-based fixes and a plain template.
export function fallbackClean(comment: string): CleanResult {
  let c = comment.replace(/\s+([,.!?;:])/g, "$1").replace(/[ \t]{2,}/g, " ").trim();
  c = c.replace(/\bi\b/g, "I");
  if (c) c = c[0].toUpperCase() + c.slice(1);
  if (c && !/[.!?"]$/.test(c)) c += ".";
  return {
    cleaned: c,
    changes: c !== comment.trim() ? ["Basic punctuation and capitalisation"] : [],
    secondOpinion: null,
    flags: ["AI is off (no AI_GATEWAY_API_KEY), so only basic fixes were applied."],
    supportingFacts: [],
  };
}

function fallbackDrafts(story: Story, comment: string): Drafts {
  return { x: comment, siteHeadline: story.title, siteBody: story.summary || `Via ${story.source}.` };
}
