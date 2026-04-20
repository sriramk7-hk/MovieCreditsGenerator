
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../server/.env') });

async function list() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('GEMINI_API_KEY not found in .env');
    return;
  }

  try {
    const fetch = require('node-fetch'); // If needed, or use native fetch if available
  } catch (e) { }

  try {
    // We can just hit the REST API directly since the SDK might not expose listModels clearly in all versions
    const response = await globalThis.fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const data = await response.json();
    if (data.models) {
      console.log('Available models:');
      data.models.forEach(m => console.log(`- ${m.name}`));
    } else {
      console.log('No models found or error:', data);
    }
  } catch (e) {
    console.error('Error fetching models:', e.message);
  }
}

list();
