import React, { useState, useRef, useEffect } from 'react';
import { Session, View, InputMode, RecordingStatus } from './types';
import { extractTextFromImage } from './services/geminiService';
import {
  LibraryIcon, BackIcon, NewIcon, SettingsIcon, PlayIcon, PauseIcon, StopIcon, RecordIcon, DeleteIcon
} from './components/icons';

const App: React.FC = () => {
  const [view, setView] = useState<View>('new');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // New Session State
  const [inputMode, setInputMode] = useState<InputMode>('text');
  const [textInput, setTextInput] = useState('');
  const [imageURL, setImageURL] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<string|null>(null);

  // Recording State
  const [recordingStatus, setRecordingStatus] = useState<RecordingStatus>('idle');
  const [audioURL, setAudioURL] = useState<string | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);


  useEffect(() => {
    if (recordingStatus === 'recording') {
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
  }, [recordingStatus]);
  
  const handleStartRecording = async () => {
    if (recordingStatus === 'recording') return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(audioBlob);
        setAudioURL(audioUrl);
        setRecordingStatus('recorded');
        stream.getTracks().forEach(track => track.stop()); // Stop microphone access
      };

      mediaRecorderRef.current.start();
      setRecordingStatus('recording');
      setRecordingTime(0);
    } catch (err) {
      console.error("Error starting recording:", err);
      // You could set an error state here to show in the UI
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && recordingStatus === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };
  
  const handlePlayback = () => {
    if (!audioURL) return;
    
    if (recordingStatus === 'playing') {
        audioPlayerRef.current?.pause();
        setRecordingStatus('paused');
    } else {
        if (!audioPlayerRef.current || audioPlayerRef.current.src !== audioURL) {
            audioPlayerRef.current = new Audio(audioURL);
            audioPlayerRef.current.onended = () => setRecordingStatus('recorded');
        }
        audioPlayerRef.current.play();
        setRecordingStatus('playing');
    }
  }

  const resetNewSession = () => {
    setTextInput('');
    setImageURL(null);
    setOcrResult(null);
    setAudioURL(null);
    setRecordingStatus('idle');
    setRecordingTime(0);
    if(audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
    }
  }

  const handleSaveSession = () => {
    const title = textInput.substring(0, 40) || ocrResult?.substring(0, 40) || `Session ${new Date().toLocaleDateString()}`;
    const newSession: Session = {
      id: new Date().toISOString(),
      title,
      rawText: textInput || null,
      imageUrl: imageURL,
      ocrText: ocrResult,
      audioUrl: audioURL,
      durationSec: recordingTime,
      createdAt: new Date().toISOString(),
    };
    setSessions(prev => [newSession, ...prev]);
    setView('library');
    resetNewSession();
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = async (event) => {
        const result = event.target?.result as string;
        setImageURL(result);
        setIsLoading(true);
        try {
          const base64Image = result.split(',')[1];
          const mimeType = result.split(':')[1].split(';')[0];
          const extractedText = await extractTextFromImage(base64Image, mimeType);
          setOcrResult(extractedText);
        } catch (err) {
            console.error(err);
            setOcrResult("OCR failed.");
        } finally {
            setIsLoading(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };
  
  const formatTime = (seconds: number) => new Intl.DateTimeFormat('en-GB', { minute: '2-digit', second: '2-digit', timeZone: 'UTC' }).format(new Date(seconds * 1000));

  const renderNewSession = () => (
    <div className="flex flex-col h-full bg-gray-50 text-gray-800">
      <header className="p-4">
        <h1 className="text-xl font-bold text-center text-gray-700">New Session</h1>
      </header>

      {recordingStatus !== 'recording' && (
        <div className="px-4">
          <div className="flex bg-gray-200 rounded-lg p-1">
            <button onClick={() => setInputMode('text')} className={`flex-1 p-2 rounded-md font-semibold text-sm ${inputMode === 'text' ? 'bg-white shadow' : 'text-gray-600'}`}>Paste Text</button>
            <button onClick={() => setInputMode('image')} className={`flex-1 p-2 rounded-md font-semibold text-sm ${inputMode === 'image' ? 'bg-white shadow' : 'text-gray-600'}`}>Upload Image</button>
          </div>
        </div>
      )}

      <main className="flex-1 p-4 overflow-y-auto flex flex-col">
        {recordingStatus === 'recording' ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <div className="relative w-24 h-24">
              <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-75"></div>
              <div className="relative flex items-center justify-center w-full h-full bg-red-500 rounded-full shadow-lg">
                <RecordIcon className="w-12 h-12 text-white" />
              </div>
            </div>
            <p className="mt-6 text-lg font-semibold text-gray-700 tracking-wider">Recording...</p>
          </div>
        ) : (
          <>
            {inputMode === 'text' && (
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Paste your text here..."
                className="w-full h-full p-3 bg-white rounded-lg border border-gray-200 resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            )}
            {inputMode === 'image' && (
              <div className="w-full h-full border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center bg-white p-4">
                {isLoading ? (
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                ) : imageURL ? (
                    <img src={imageURL} alt="Upload preview" className="max-h-full max-w-full object-contain rounded" />
                ) : (
                    <>
                    <p className="text-gray-500 mb-2">Upload an image for OCR</p>
                    <input type="file" id="imageUpload" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    <label htmlFor="imageUpload" className="cursor-pointer bg-gray-200 text-gray-700 font-bold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors">
                        Choose Image
                    </label>
                    </>
                )}
              </div>
            )}
          </>
        )}
      </main>
      
      {audioURL && recordingStatus !== 'recording' && (
        <div className="px-4 pb-4">
            <audio ref={audioPlayerRef} src={audioURL} className="w-full" controls/>
        </div>
      )}

      <footer className="p-4 space-y-3 border-t border-gray-200">
        <div className="flex items-center justify-center h-10">
            {recordingStatus === 'recording' && <div className="text-red-500 font-mono text-lg">{formatTime(recordingTime)}</div>}
        </div>
        {recordingStatus === 'recording' ? (
            <button onClick={handleStopRecording} className="w-full flex items-center justify-center gap-2 bg-red-500 text-white font-bold py-3 px-4 rounded-lg hover:bg-red-600 transition-colors">
                <StopIcon className="w-6 h-6" /> Stop Recording
            </button>
        ) : (
            <button onClick={handleStartRecording} disabled={!textInput && !imageURL} className="w-full bg-blue-500 text-white font-bold py-3 px-4 rounded-lg hover:bg-blue-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed">
                Start Recording
            </button>
        )}
        
        <button onClick={handlePlayback} disabled={!audioURL} className="w-full bg-white border border-gray-300 text-gray-700 font-bold py-3 px-4 rounded-lg hover:bg-gray-100 transition-colors disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed">
            {recordingStatus === 'playing' ? 'Pause Playback' : 'Start Playback'}
        </button>
         {recordingStatus === 'recorded' && <button onClick={handleSaveSession} className="w-full text-center text-blue-500 font-semibold py-2">Save Session</button>}
      </footer>
    </div>
  );

  const renderLibrary = () => (
    <div className="flex flex-col h-full bg-gray-50">
      <header className="p-4 border-b">
        <h1 className="text-xl font-bold text-center text-gray-700">Library</h1>
      </header>
      <main className="flex-1 p-4 overflow-y-auto">
        {sessions.length === 0 ? (
          <p className="text-center text-gray-500 mt-8">No saved sessions yet.</p>
        ) : (
          <ul className="space-y-3">
            {sessions.map(session => (
              <li key={session.id} onClick={() => { setSelectedSession(session); setView('detail'); }} className="p-4 bg-white rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:bg-blue-50 transition-all flex justify-between items-center">
                <div>
                    <h2 className="font-semibold text-gray-800">{session.title}</h2>
                    <p className="text-sm text-gray-500">{new Date(session.createdAt).toLocaleString()}</p>
                </div>
                {session.durationSec > 0 && <span className="text-sm font-mono text-gray-600 bg-gray-100 px-2 py-1 rounded">{formatTime(session.durationSec)}</span>}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
  
  const renderDetail = () => {
    if (!selectedSession) return null;
    return (
      <div className="flex flex-col h-full bg-gray-50">
        <header className="flex items-center p-4 border-b bg-white shadow-sm">
          <button onClick={() => { setView('library'); setSelectedSession(null); }} className="p-2 rounded-full hover:bg-gray-100 mr-2" title="Back to Library">
            <BackIcon className="w-6 h-6 text-gray-600" />
          </button>
          <h1 className="text-lg font-bold text-gray-700 truncate">{selectedSession.title}</h1>
        </header>
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6">
            {selectedSession.imageUrl && (
              <div>
                <h2 className="text-base font-semibold mb-2 text-gray-600">Original Image</h2>
                <img src={selectedSession.imageUrl} alt="Session content" className="w-full rounded-lg shadow-md border" />
              </div>
            )}
             {(selectedSession.rawText || selectedSession.ocrText) && (
              <div>
                <h2 className="text-base font-semibold mb-2 text-gray-600">{selectedSession.rawText ? "Pasted Text" : "Extracted Text"}</h2>
                <pre className="p-4 bg-white rounded-lg shadow-sm whitespace-pre-wrap font-sans text-gray-800 border">{selectedSession.rawText || selectedSession.ocrText}</pre>
              </div>
            )}
            {selectedSession.audioUrl && (
                <div>
                     <h2 className="text-base font-semibold mb-2 text-gray-600">Recorded Audio</h2>
                     <audio src={selectedSession.audioUrl} className="w-full" controls />
                </div>
            )}
        </main>
      </div>
    );
  };
  
  const renderSettings = () => (
     <div className="flex flex-col h-full bg-gray-50">
        <header className="p-4 border-b">
            <h1 className="text-xl font-bold text-center text-gray-700">Settings</h1>
        </header>
        <main className="flex-1 p-4 flex items-center justify-center">
            <p className="text-gray-500">Settings will be available soon.</p>
        </main>
    </div>
  );

  const renderView = () => {
    switch(view) {
      case 'new': return renderNewSession();
      case 'library': return renderLibrary();
      case 'settings': return renderSettings();
      case 'detail': return renderDetail();
      default: return renderNewSession();
    }
  };
  
  const BottomNav = () => (
    <nav className="flex justify-around p-2 bg-white border-t border-gray-200">
        <button onClick={() => { setView('new'); resetNewSession(); }} className={`flex flex-col items-center w-full p-2 rounded-lg ${view === 'new' ? 'text-blue-500' : 'text-gray-500'}`}>
            <NewIcon className="w-6 h-6 mb-1" />
            <span className="text-xs font-semibold">New</span>
        </button>
        <button onClick={() => setView('library')} className={`flex flex-col items-center w-full p-2 rounded-lg ${view === 'library' ? 'text-blue-500' : 'text-gray-500'}`}>
            <LibraryIcon className="w-6 h-6 mb-1" />
            <span className="text-xs font-semibold">Library</span>
        </button>
        <button onClick={() => setView('settings')} className={`flex flex-col items-center w-full p-2 rounded-lg ${view === 'settings' ? 'text-blue-500' : 'text-gray-500'}`}>
            <SettingsIcon className="w-6 h-6 mb-1" />
            <span className="text-xs font-semibold">Settings</span>
        </button>
    </nav>
  );

  return (
    <div className="max-w-sm mx-auto h-screen bg-white shadow-lg flex flex-col font-sans">
      <div className="flex-1 overflow-y-auto">
        {renderView()}
      </div>
      {view !== 'detail' && <BottomNav />}
    </div>
  );
}

export default App;
