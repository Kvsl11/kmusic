import { GoogleGenAI, Type } from '@google/genai';

// Initialize Gemini API
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey });

export interface LyricsResponse {
  original: string;
  translation: string;
}

export const generateLyricsFromAudio = async (audioData: Blob | ArrayBuffer, mimeType?: string): Promise<LyricsResponse> => {
  try {
    let blob: Blob;
    if (audioData instanceof Blob) {
      blob = audioData;
    } else if (audioData instanceof ArrayBuffer) {
      blob = new Blob([audioData], { type: mimeType || 'audio/mp3' });
    } else {
      blob = new Blob([new Uint8Array(audioData as any)], { type: mimeType || 'audio/mp3' });
    }

    const base64Data = await blobToBase64(blob);
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          inlineData: {
            mimeType: blob.type || 'audio/mp3',
            data: base64Data.split(',')[1],
          }
        },
        `Ouça a música e transcreva a letra no formato LRC com timestamps muito precisos [mm:ss.xx].
        Mantenha a sincronia perfeita até o final da música.
        
        Tradução:
        - De Português para Inglês (EN-US).
        - De outros idiomas para Português (PT-BR).
        
        Retorne um JSON com:
        - original: string (letra original em LRC)
        - translation: string (letra traduzida em LRC)`
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            original: { type: Type.STRING },
            translation: { type: Type.STRING }
          },
          required: ["original", "translation"]
        }
      }
    });
    
    const result = JSON.parse(response.text || '{}');
    return {
      original: result.original || "Nenhuma letra gerada.",
      translation: result.translation || "Tradução não disponível."
    };
  } catch (error) {
    console.error("Erro ao gerar letra:", error);
    throw error;
  }
};

export const findYouTubeVideoId = async (title: string, artist: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Encontre o ID do vídeo oficial do YouTube para a música "${title}" do artista "${artist}". Retorne APENAS o ID de 11 caracteres (ex: dQw4w9WgXcQ). Se não encontrar, retorne "null".`,
      config: {
        tools: [{ googleSearch: {} }]
      }
    });

    const text = response.text?.trim();
    if (text && text.length === 11 && !text.includes(' ')) {
      return text;
    }
    
    // Fallback: try to extract ID from text if it's more than just the ID
    const match = text?.match(/[a-zA-Z0-9_-]{11}/);
    return match ? match[0] : null;
  } catch (error) {
    console.error("Erro ao buscar vídeo:", error);
    return null;
  }
};

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};
