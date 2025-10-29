
import { GoogleGenAI } from "@google/genai";

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Extracts text from a given image using the Gemini API.
 * @param imageBase64 The base64 encoded image string.
 * @param mimeType The MIME type of the image (e.g., 'image/jpeg').
 * @returns The extracted text as a string.
 */
export const extractTextFromImage = async (imageBase64: string, mimeType: string): Promise<string> => {
  try {
    const imagePart = {
      inlineData: {
        mimeType,
        data: imageBase64,
      },
    };

    const textPart = {
      text: 'Extract all visible text from this image. Respond ONLY with the extracted text.',
    };
    
    // FIX: The `contents` property is an object with a `parts` array for multi-modal input.
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [imagePart, textPart] },
    });
    
    return response.text;
  } catch (error) {
    console.error("Error extracting text from image:", error);
    return "OCR failed. Please try again. // OCR विफल हुआ। कृपया पुनः प्रयास करें।";
  }
};
