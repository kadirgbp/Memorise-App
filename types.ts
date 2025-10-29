export interface Session {
  id: string;
  title: string;
  rawText: string | null;
  imageUrl: string | null;
  ocrText: string | null;
  audioUrl: string | null;
  durationSec: number;
  createdAt: string;
}

export type View = 'new' | 'library' | 'settings' | 'detail';

export type InputMode = 'text' | 'image';

export type RecordingStatus = 'idle' | 'recording' | 'recorded' | 'playing' | 'paused';