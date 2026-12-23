import { describe, expect, it } from "vitest";
import {
  TELEGRAM_COPY_TEXT_LIMIT,
  aiInstructions,
  formatRichMessage,
  webhookReply,
} from "./message";

describe("formatRichMessage", () => {
  it("keeps the default layout", () => {
    expect(
      formatRichMessage({
        event: "John Appleseed",
        text: "hi",
        channel: "WhatsApp",
        emoji: "💬",
        metadata: { contact: "A" },
      })
    ).toBe(
      "💬 • <ins>#WhatsApp</ins>\n\n<b>John Appleseed</b>\n\n<code>hi</code>\n\n#contact: A"
    );
  });

  it("plain renders only a bold title and the text", () => {
    expect(
      formatRichMessage({
        event: "John Appleseed",
        text: "a < b",
        channel: "WhatsApp",
        emoji: "💬",
        metadata: { contact: "A" },
        plain: true,
      })
    ).toBe("<b>John Appleseed</b>\n\na &lt; b");
  });

  it("plain without a title is just the text", () => {
    expect(formatRichMessage({ event: "", text: "hi", plain: true })).toBe("hi");
  });
});

describe("aiInstructions", () => {
  it("includes setup hint when webhookId is omitted", () => {
    expect(aiInstructions("https://telert.reily.app")).toBe(
      'Send Telegram notifications by POSTing JSON like {"event": "Deploy finished", "text": "v1.2 is live"} to https://telert.reily.app/t/<webhook-id>. Get the webhook id by sending /webhook to @telerts_bot in Telegram. Full API: https://telert.reily.app/llms.txt'
    );
  });
});

describe("webhookReply", () => {
  it("is the URL in a code block with Copy AI Instruction and Docs buttons", () => {
    const { text, replyMarkup } = webhookReply("https://x.app", "abc");
    expect(text).toBe("<pre>https://x.app/t/abc</pre>");
    expect(replyMarkup).toEqual({
      inline_keyboard: [
        [
          {
            text: "Copy AI Instruction",
            copy_text: {
              text: 'Send Telegram notifications by POSTing JSON like {"event": "Deploy finished", "text": "v1.2 is live"} to https://x.app/t/abc. Full API: https://x.app/llms.txt',
            },
            style: "primary",
          },
          { text: "Docs", url: "https://x.app/#id=abc&api-rich" },
        ],
      ],
    });
  });

  it("keeps copy_text within Telegram's 256-char limit for production URLs with UUIDs", () => {
    const uuid = "12e942d9-f425-4be7-8411-c4f6f2e28e19";
    const { replyMarkup } = webhookReply("https://telert.reily.app", uuid);
    const copyButton = replyMarkup.inline_keyboard[0][0];
    expect(copyButton.text).toBe("Copy AI Instruction");
    expect(copyButton.copy_text?.text).toBe(
      aiInstructions("https://telert.reily.app", uuid)
    );
    expect(copyButton.copy_text?.text.length).toBeLessThanOrEqual(
      TELEGRAM_COPY_TEXT_LIMIT
    );
  });

  it("falls back to a shorter instruction when a very long prefix would exceed 256 chars", () => {
    const longPrefix = "https://" + "a".repeat(60) + ".example.com";
    const uuid = "12e942d9-f425-4be7-8411-c4f6f2e28e19";
    const { replyMarkup } = webhookReply(longPrefix, uuid);
    const copyText = replyMarkup.inline_keyboard[0][0].copy_text!.text;
    expect(copyText).toContain(`${longPrefix}/t/${uuid}`);
    expect(copyText.length).toBeLessThanOrEqual(TELEGRAM_COPY_TEXT_LIMIT);
  });
});
