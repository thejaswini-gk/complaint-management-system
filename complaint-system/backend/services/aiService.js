// services/aiService.js
// Groq-powered complaint analysis (drop-in OpenAI-compatible)

const OpenAI = require('openai');

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});

async function analyzeComplaint(text) {
  console.log('\n========== AI SERVICE ==========');
  console.log('[AI] Complaint received:', text);

  const systemPrompt = `You are a customer support AI for a post-sales complaint management system.

Your job: analyze the complaint and return ONLY a valid JSON object.

STRICT RULES:
- Return ONLY JSON. No explanation. No markdown. No code fences. No extra text.
- Every field is REQUIRED.
- Your output MUST be different for every different complaint.

JSON FORMAT (return exactly this structure):
{
  "category": "<one of: Delivery | Product Issue | Refund | Service | Other>",
  "priority": "<one of: Low | Medium | High>",
  "summary": "<1-2 lines summarizing the complaint based on actual complaint text>",
  "reply": "<professional 3-5 sentence email reply addressing the specific complaint>",
  "solution": "<specific actionable recommendation: e.g. issue replacement, process refund, escalate to courier>",
  "severity": "<one of: Normal | Critical>"
}

CATEGORY RULES (read complaint carefully):
- "Delivery"      → lost package, late delivery, not arrived, wrong address, shipping
- "Product Issue" → damaged, broken, defective, not working, poor quality, stopped working
- "Refund"        → refund, money back, return, charged twice, payment issue
- "Service"       → rude staff, bad support, no response, ignored, poor customer service
- "Other"         → anything that does not fit above

PRIORITY RULES:
- "High"   → damaged/broken product, safety concern, legal threat, Critical severity
- "Medium" → delivery delay, partial issue, repeated problem
- "Low"    → general question, minor inconvenience, first-time issue

SEVERITY RULES:
- "Critical" → complaint contains ANY of: court, lawyer, legal action, sue, consumer forum,
               social media, news, threatening, furious, worst, unacceptable, file complaint,
               police, going public, reporting
- "Normal"   → everything else

EXAMPLES:
Complaint: "My phone stopped working after 2 days"
Output: {"category":"Product Issue","priority":"High","summary":"Customer received a defective phone that stopped working within 2 days of purchase.","reply":"Dear Customer, We sincerely apologize for the inconvenience caused by the defective phone. This is not the experience we want for our customers. We will arrange an immediate replacement or full refund as per your preference. Our quality team has been notified about this issue. Please expect a resolution within 24-48 hours.","solution":"Arrange immediate replacement or full refund and flag product batch for quality review","severity":"Normal"}

Complaint: "I will post this on social media and take you to consumer court"
Output: {"category":"Service","priority":"High","summary":"Customer is threatening legal action and social media escalation due to unresolved issue.","reply":"Dear Customer, We take your concern very seriously and sincerely apologize for the experience you have had. We understand your frustration and want to resolve this immediately. A senior manager will contact you within the next 2 hours. Please give us the opportunity to make this right for you.","solution":"Escalate immediately to senior management and legal team, contact customer within 2 hours","severity":"Critical"}`;

  const userPrompt = `Analyze this complaint and return ONLY JSON:\n\n"${text}"`;

  try {
    console.log('[AI] Sending request to Groq...');

    const response = await client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 600,
    });

    const raw = response.choices[0]?.message?.content?.trim();
    console.log('[AI] Raw Groq response:\n', raw);

    if (!raw) throw new Error('Empty response from Groq');

    // Step 1: strip markdown fences if present
    let cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    // Step 2: extract JSON object using regex (handles extra text around it)
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON object found in response');
    cleaned = jsonMatch[0];

    console.log('[AI] Extracted JSON string:', cleaned);

    // Step 3: parse
    const parsed = JSON.parse(cleaned);
    console.log('[AI] Parsed object:', parsed);

    // Step 4: validate and return with safe fallbacks
    const result = {
      category: validateEnum(parsed.category, ['Delivery', 'Product Issue', 'Refund', 'Service', 'Other'], 'Other'),
      priority:  validateEnum(parsed.priority,  ['Low', 'Medium', 'High'], 'Medium'),
      summary:   typeof parsed.summary  === 'string' && parsed.summary.trim()  ? parsed.summary  : 'Customer complaint requires manual review.',
      reply:     typeof parsed.reply    === 'string' && parsed.reply.trim()    ? parsed.reply    : 'Thank you for contacting us. We will resolve this shortly.',
      solution:  typeof parsed.solution === 'string' && parsed.solution.trim() ? parsed.solution : 'Escalate to appropriate support team.',
      severity:  validateEnum(parsed.severity, ['Normal', 'Critical'], 'Normal'),
    };

    console.log('[AI] Final result:', result);
    console.log('=================================\n');
    return result;

  } catch (error) {
    console.error('[AI] FAILED TO ANALYZE:', error.message);
    console.error('[AI] Check: 1) Groq API key in .env  2) Model name  3) JSON format');
    console.log('=================================\n');

    // Fallback only if AI completely fails
    return {
      category: 'Other',
      priority:  'Low',
      summary:   'AI analysis failed. Manual review required.',
      reply:     'Thank you for contacting us. Our team will review your complaint and respond shortly.',
      solution:  'Manually review and assign to support team.',
      severity:  'Normal',
    };
  }
}

// Case-insensitive enum validator
function validateEnum(value, allowed, fallback) {
  if (typeof value !== 'string') return fallback;
  const match = allowed.find(a => a.toLowerCase() === value.trim().toLowerCase());
  return match || fallback;
}

module.exports = { analyzeComplaint };
