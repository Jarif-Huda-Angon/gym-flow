import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-meal', async (req, res) => {
    try {
      const { imageBase64, mimeType, mealContext } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        mealContext?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please provide an image of a meal or meal plan.' });
        return;
      }

      const safeMime =
        typeof mimeType === 'string' && /^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(mimeType)
          ? mimeType
          : 'image/jpeg';

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const promptText = [
        'Analyze this image. It may be either a photograph of a prepared meal/food plate OR a photo/screenshot of a written or printed meal plan.',
        'Identify the meal title, classify mealType as one of Breakfast, Lunch, Dinner, Snack, or Meal Plan, list up to 12 concise food items (each with approximate portion), and estimate total calories, protein (g), carbs (g), and fat (g) as realistic integers.',
        mealContext ? `Additional member context: ${String(mealContext).slice(0, 200)}` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: cleanBase64,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a precise sports nutritionist analyzing meal photos and written meal plans for gym members. Return structured JSON matching the schema. Keep item names concise (under 60 chars each).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short descriptive name of the meal or meal plan.' },
              mealType: {
                type: Type.STRING,
                description: 'One of: Breakfast, Lunch, Dinner, Snack, Meal Plan',
              },
              calories: { type: Type.INTEGER, description: 'Estimated total calories (kcal).' },
              proteinG: { type: Type.INTEGER, description: 'Estimated protein in grams.' },
              carbsG: { type: Type.INTEGER, description: 'Estimated carbohydrates in grams.' },
              fatG: { type: Type.INTEGER, description: 'Estimated dietary fat in grams.' },
              items: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of detected food items with portions.',
              },
              notes: {
                type: Type.STRING,
                description: 'Brief 1-sentence coaching note on macro balance.',
              },
            },
            required: ['title', 'mealType', 'calories', 'proteinG', 'carbsG', 'fatG', 'items', 'notes'],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Empty response from nutrition analysis model.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const validMealTypes = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Meal Plan'];
      const normalized = {
        title: String(parsed.title || 'Scanned Meal').slice(0, 120),
        mealType: validMealTypes.includes(parsed.mealType) ? parsed.mealType : 'Meal Plan',
        calories: Math.max(0, Math.min(5000, Math.round(Number(parsed.calories) || 0))),
        proteinG: Math.max(0, Math.min(400, Math.round(Number(parsed.proteinG) || 0))),
        carbsG: Math.max(0, Math.min(600, Math.round(Number(parsed.carbsG) || 0))),
        fatG: Math.max(0, Math.min(300, Math.round(Number(parsed.fatG) || 0))),
        items: Array.isArray(parsed.items)
          ? parsed.items.slice(0, 20).map((item: unknown) => String(item).slice(0, 80))
          : [],
        notes: String(parsed.notes || '').slice(0, 300),
      };

      res.json(normalized);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to analyze meal image.';
      console.error('Meal analysis error:', err);
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IronLedger Gym CRM server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
