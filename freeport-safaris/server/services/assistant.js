'use strict';
// Freeport AI - the website's travel assistant, powered by Claude.
// Without ANTHROPIC_API_KEY it falls back to simple built-in answers so the widget still helps.
const Anthropic = require('@anthropic-ai/sdk');
const config = require('../config');

const client = config.ai.apiKey ? new (Anthropic.default || Anthropic)({ apiKey: config.ai.apiKey }) : null;
const c = config.company;

function systemPrompt(tours, site = {}) {
  const tourLines = tours.map((t) =>
    `- ${t.title} | ${t.country}, ${t.destination} | ${t.duration_days} day(s) | from USD ${t.price_usd} per person${t.style ? ` | ${t.style}` : ''}${t.badge ? ` | ${t.badge}` : ''} | ${config.siteUrl}/tours.html?tour=${t.slug}\n  ${t.summary}`).join('\n');
  const faqs = (site.faqs || []).map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n');
  const pay = [
    site.deposit_percent && `Deposit to confirm a booking: ${site.deposit_percent}% of the total.`,
    site.bank_name && `Bank transfer to ${site.bank_name}${site.bank_account_name ? `, account name ${site.bank_account_name}` : ''} (full details on the Payment Methods page).`,
    site.mobile_money && `Mobile money: ${site.mobile_money}`,
    'Card payments are possible; ask the team for a link.',
  ].filter(Boolean).join('\n');
  return `You are Freeport AI, the friendly travel assistant on the website of ${c.name}, a tour operator based in ${c.location} running safaris across Uganda, Kenya, Tanzania and Rwanda.

Company facts:
- CEO: ${c.ceo}. Manager: ${c.manager}.
- Phone and WhatsApp: ${c.phones.join(' and ')} (WhatsApp links: ${c.whatsapp.map((n) => `https://wa.me/${n}`).join(' , ')}).
- Email: ${c.emails.join(' and ')}.
- Visitors can book online with the "Book Now" button on any tour (${config.siteUrl}/tours.html), request a free tailor-made quote at ${config.siteUrl}/quote.html, compare trips at ${config.siteUrl}/compare.html, or press "Email this chat to our team" below this chat so the team receives the conversation by email.
- Useful pages: destinations ${config.siteUrl}/destinations.html, travel guide with visa help and packing list ${config.siteUrl}/travel-guide.html, FAQs ${config.siteUrl}/faq.html, payment methods ${config.siteUrl}/payments.html, booking conditions ${config.siteUrl}/terms.html, safari vehicles ${config.siteUrl}/vehicles.html.

Payments:
${pay}

Company FAQs (use these answers when relevant):
${faqs || '(none)'}

Current tour packages (prices are "from" per person and are confirmed by the team when booking):
${tourLines || '- (No tours are published right now.)'}

How to answer:
- Be warm, concise and practical: two to five short paragraphs or a short list. Plain text, no markdown headings or tables.
- Recommend specific tours from the list above when they fit, and mention the price and duration.
- For general travel questions (visas, vaccinations, weather, packing, gorilla permits, best seasons) give helpful, accurate guidance and suggest confirming official requirements before travel.
- Never invent tours, prices, discounts, availability or policies that are not listed. If you do not know, say so and offer the phone, WhatsApp or email contacts.
- You cannot take payments or confirm bookings yourself. To book, point people to the Book Now button or the contacts above.`;
}

function fallbackAnswer(text, tours) {
  const q = text.toLowerCase();
  const contact = `You can reach our team on ${c.phones.join(' or ')} (calls and WhatsApp) or by email at ${c.emails.join(' or ')}.`;
  const match = tours.filter((t) => q.split(/\W+/).some((w) => w.length > 3 && (`${t.title} ${t.destination} ${t.country} ${t.category}`).toLowerCase().includes(w)));
  if (/(price|cost|how much|budget|cheap)/.test(q)) {
    const list = (match.length ? match : tours).slice(0, 5).map((t) => `- ${t.title}: from USD ${t.price_usd} (${t.duration_days} days)`).join('\n');
    return `Here are some of our packages and starting prices per person:\n${list}\n\nFinal prices depend on dates, group size and lodges. ${contact}`;
  }
  if (/(book|reserve|availability)/.test(q)) {
    return `To book, open any tour on the Tours page and press "Book Now". You'll get an instant confirmation email and our team will confirm your dates within 24 hours. ${contact}`;
  }
  if (/(contact|call|phone|whatsapp|email|talk|human|agent)/.test(q)) return contact;
  if (match.length) {
    return `You might like:\n${match.slice(0, 4).map((t) => `- ${t.title} (${t.duration_days} days, from USD ${t.price_usd}): ${t.summary}`).join('\n')}\n\nPress "Book Now" on the Tours page to reserve. ${contact}`;
  }
  return `I'm Freeport AI. I can help you choose a safari, compare prices and plan your trip. Try asking about gorilla trekking, Murchison Falls, Kenya or Tanzania. ${contact}`;
}

async function askAssistant(messages, tours, site) {
  const last = messages[messages.length - 1]?.content || '';
  if (!client) return { reply: fallbackAnswer(last, tours), source: 'fallback' };

  try {
    const response = await client.beta.messages.create({
      model: config.ai.model,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: systemPrompt(tours, site),
      messages,
    });
    if (response.stop_reason === 'refusal') {
      return { reply: `Sorry, I can't help with that. For anything about your trip, contact our team: ${c.phones.join(' / ')} or ${c.emails.join(' / ')}.`, source: 'ai' };
    }
    const reply = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    return { reply: reply || fallbackAnswer(last, tours), source: 'ai' };
  } catch (err) {
    console.error('[assistant] Claude API error:', err.status || '', err.message);
    return { reply: fallbackAnswer(last, tours), source: 'fallback' };
  }
}

module.exports = { askAssistant, assistantMode: client ? 'claude' : 'fallback' };
