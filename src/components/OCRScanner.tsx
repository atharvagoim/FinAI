import React, { useState, useRef } from 'react';
import { ExpenseCategory, CATEGORIES } from '../types';
import { Scan, Mic, MicOff, Key, Sparkles, UploadCloud, Check, HelpCircle, FileText, ArrowRight } from 'lucide-react';

interface OCRScannerProps {
  onCommitExpense: (expense: {
    amount: number;
    category: ExpenseCategory;
    paymentMethod: string;
    note: string;
    date: string;
  }) => Promise<void>;
  isDark: boolean;
}

export default function OCRScanner({ onCommitExpense, isDark }: OCRScannerProps) {
  // OCR Scanner State
  const [dragActive, setDragActive] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState('');
  const [ocrResult, setOcrResult] = useState<{
    amount: number;
    category: string;
    paymentMethod: string;
    note: string;
    date: string;
  } | null>(null);

  // File Input Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Voice State
  const [isRecording, setIsRecording] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceResult, setVoiceResult] = useState<{
    amount: number;
    category: string;
    paymentMethod: string;
    note: string;
    date: string;
  } | null>(null);

  const recognitionRef = useRef<any>(null);

  // --- Voice Web Speech API Setup & Triggers ---
  const startSpeechRecognition = () => {
    setVoiceError('');
    setVoiceResult(null);

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      setVoiceError('Webspeech recognition is not fully supported in your container browser. You can type manual inputs below instead.');
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsRecording(true);
        setVoiceText('Listening for transactions ... Say something like: "Spent 450 rupees on dinner using UPI yesterday"');
      };

      rec.onerror = (e: any) => {
        console.error('Speech recognition error', e);
        setIsRecording(false);
        setVoiceError('Mic intake timeout or permissions missing. Try the manual typing fallback below!');
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      rec.onresult = async (event: any) => {
        const transcript = event.results[0][0].transcript;
        setVoiceText(`Parsed transcript: "${transcript}"`);
        await parseVoiceInput(transcript);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (e) {
      setVoiceError('Failed to initialize microphone stream.');
      setIsRecording(false);
    }
  };

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  };

  // Submit voice transcript or custom manual voice string text to server for parsing
  const parseVoiceInput = async (transcriptText: string) => {
    if (!transcriptText.trim()) return;
    setVoiceLoading(true);
    setVoiceError('');
    try {
      const response = await fetch('/api/expenses/voice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('finai_token')}`,
        },
        body: JSON.stringify({ transcript: transcriptText }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Voice interpretation failed');

      setVoiceResult(data);
    } catch (err: any) {
      setVoiceError(err.message || 'Error parsing transcript text.');
    } finally {
      setVoiceLoading(false);
    }
  };

  // --- OCR Scanner Drag & Drop Handlers ---
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processImageReceipt(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processImageReceipt(e.target.files[0]);
    }
  };

  // Process selected receipt image file -> convert to base64 -> post to OCR scans
  const processImageReceipt = async (file: File) => {
    setOcrLoading(true);
    setOcrError('');
    setOcrResult(null);

    // Validate size (max 5mb)
    if (file.size > 5 * 1024 * 1024) {
      setOcrError('Selected receipt exceeds 5MB limit. Please compress.');
      setOcrLoading(false);
      return;
    }

    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = (reader.result as string).split(',')[1];
        
        // Call backend API scanner endpoint
        const response = await fetch('/api/expenses/scan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('finai_token')}`,
          },
          body: JSON.stringify({
            image: base64String,
            mimeType: file.type
          })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to parse receipt layout');

        setOcrResult(data);
      };
      reader.onerror = () => {
        throw new Error('File read failure inside file system.');
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setOcrError(err.message || 'Receipt OCR OCR failed to complete process.');
    } finally {
      setOcrLoading(false);
    }
  };

  // Submit OCR result to DB
  const handleCommitOCR = async () => {
    if (!ocrResult) return;
    try {
      await onCommitExpense({
        amount: ocrResult.amount,
        category: (ocrResult.category as ExpenseCategory) || 'Shopping',
        paymentMethod: ocrResult.paymentMethod || 'Card',
        note: ocrResult.note || 'OCR Scan Ref',
        date: ocrResult.date
      });
      setOcrResult(null);
      alert('OCR receipt expense successfully written to ledger logs!');
    } catch (err) {
      console.error(err);
    }
  };

  // Submit Voice result to DB
  const handleCommitVoice = async () => {
    if (!voiceResult) return;
    try {
      await onCommitExpense({
        amount: voiceResult.amount,
        category: (voiceResult.category as ExpenseCategory) || 'Food',
        paymentMethod: voiceResult.paymentMethod || 'Cash',
        note: voiceResult.note || 'Voice Log Parser',
        date: voiceResult.date
      });
      setVoiceResult(null);
      setVoiceText('');
      alert('Voice expense successfully written to ledger logs!');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className={`space-y-8 p-1 sm:p-6 font-sans ${isDark ? 'text-white' : 'text-neutral-900'}`}>
      
      {/* Top Header */}
      <h1 className="text-3xl font-bold tracking-tight mt-6 md:mt-0">Smart Scanners</h1>
      <p className={`text-xs mt-1 -translate-y-6 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
        Cognitive multimodal scan layers. Deploy receipts or speak financial transcripts.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Card 1: Receipt Scanner (OCR) */}
        <div className={`p-6 border rounded-2xl space-y-5 ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Scan className="w-5 h-5 text-neutral-400" />
              <h3 className="text-sm font-semibold tracking-tight uppercase font-mono text-neutral-400">OCR Receipt Scanner</h3>
            </div>
            <span className="px-2 py-0.5 text-[8px] font-mono tracking-wider border border-neutral-800 bg-neutral-950 text-neutral-400 rounded uppercase">Multimodal</span>
          </div>

          <p className="text-xs text-neutral-400 leading-relaxed font-sans">
            Snap your physical cash memo or drag-and-drop receipt screenshots below. FinAI extracts ledger categories, funding methods, transaction sums, and dates using intelligent computer vision.
          </p>

          {/* OCR Drag and Drop Input Area */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
              dragActive
                ? 'border-white bg-neutral-900/40'
                : 'border-neutral-800 hover:border-neutral-600'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
            <UploadCloud className="w-8 h-8 text-neutral-500 mb-3" />
            <span className="text-xs font-semibold text-white">Select Receipt Image</span>
            <span className="text-[10px] text-neutral-500 font-mono mt-1">PNG, JPG, or WEBP up to 5MB</span>
          </div>

          {ocrError && (
            <div className="p-3.5 bg-neutral-900 border border-red-950 text-red-400 text-[10px] font-mono rounded-lg">
              {ocrError}
            </div>
          )}

          {ocrLoading && (
            <div className="p-8 text-center bg-neutral-900/30 border border-neutral-800 rounded-xl space-y-3 animate-pulse">
              <div className="w-6 h-6 rounded-full border-t-2 border-r-2 border-white animate-spin mx-auto" />
              <p className="text-xs text-neutral-400 font-mono text-[10px] tracking-widest uppercase">Consulting Gemini Multimodal OCR...</p>
            </div>
          )}

          {/* OCR Result Preview Card */}
          {ocrResult && (
            <div className="p-4 bg-white text-black border border-white rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
                <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-wider font-extrabold flex items-center">
                  <FileText className="w-3.5 h-3.5 text-neutral-600 mr-1.5" />
                  Scanned Blueprint
                </span>
                <span className="text-xs font-mono font-bold">₹{ocrResult.amount.toLocaleString()}</span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs text-neutral-600">
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Vendor Note</span>
                  <span className="font-semibold text-black truncate block">{ocrResult.note}</span>
                </div>
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Category</span>
                  <span className="font-semibold text-black block">{ocrResult.category}</span>
                </div>
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Funding pipeline</span>
                  <span className="font-semibold text-black block">{ocrResult.paymentMethod}</span>
                </div>
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Calendar Date</span>
                  <span className="font-semibold text-black block">{ocrResult.date}</span>
                </div>
              </div>

              <button
                onClick={handleCommitOCR}
                className="w-full py-2.5 bg-neutral-950 hover:bg-neutral-800 text-white font-semibold text-xs rounded-lg transition-all flex items-center justify-center space-x-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 text-white" />
                <span>COMMIT SCANNED LOG</span>
              </button>
            </div>
          )}
        </div>

        {/* Card 2: Voice-Based Expense Entry */}
        <div className={`p-6 border rounded-2xl space-y-5 flex flex-col justify-between ${isDark ? 'bg-neutral-950 border-neutral-800' : 'bg-white border-neutral-200'}`}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Mic className="w-5 h-5 text-neutral-400" />
                <h3 className="text-sm font-semibold tracking-tight uppercase font-mono text-neutral-400">Voice Registry</h3>
              </div>
              <span className="px-2 py-0.5 text-[8px] font-mono tracking-wider border border-neutral-800 bg-neutral-950 text-neutral-400 rounded uppercase">Aural AI</span>
            </div>

            <p className="text-xs text-neutral-400 leading-relaxed font-sans">
              Press record and dictation your expenses in plain spoken English (or use manual translation input). Gemini parses context clues to formulate dynamic financial logs.
            </p>

            {/* Voice Dictation control element */}
            <div className="flex items-center justify-center py-6 border border-neutral-900 bg-neutral-950/40 rounded-xl relative overflow-hidden">
              {isRecording ? (
                <button
                  onClick={stopSpeechRecognition}
                  className="w-16 h-16 rounded-full bg-neutral-900 border border-neutral-750 flex items-center justify-center cursor-pointer transition-all animate-pulse"
                >
                  <MicOff className="w-6 h-6 text-red-400" />
                  <div className="absolute w-28 h-28 border border-neutral-800/40 rounded-full animate-ping" />
                </button>
              ) : (
                <button
                  onClick={startSpeechRecognition}
                  className="w-16 h-16 rounded-full bg-white hover:bg-neutral-200 flex items-center justify-center cursor-pointer transition-all shadow-md active:scale-95"
                >
                  <Mic className="w-6 h-6 text-black" />
                </button>
              )}
            </div>

            {voiceText && (
              <p className="text-[10px] text-center font-mono text-neutral-400 leading-relaxed italic bg-neutral-900/50 p-2.5 rounded-lg border border-neutral-900">
                {voiceText}
              </p>
            )}

            {voiceError && (
              <div className="p-3.5 bg-neutral-900 border border-red-950 text-red-400 text-[10px] font-mono rounded-lg">
                {voiceError}
              </div>
            )}

            {/* Keyboard Manual voice typing fallback */}
            <div className="space-y-1.5 pt-2">
              <label className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block">Dictation manual console text</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      parseVoiceInput((e.target as HTMLInputElement).value);
                    }
                  }}
                  placeholder='Try: "Spent 500 on Shopping with UPI just now"'
                  className="flex-1 px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 focus:border-neutral-600 text-xs text-white rounded-lg outline-none placeholder-neutral-600"
                />
                <button
                  onClick={(e) => {
                    const input = (e.currentTarget.previousSibling as HTMLInputElement);
                    if (input && input.value) parseVoiceInput(input.value);
                  }}
                  className="px-3 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 rounded-lg text-xs"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {voiceLoading && (
              <div className="p-6 text-center bg-neutral-900/40 border border-neutral-800 rounded-xl space-y-2 animate-pulse">
                <div className="w-5 h-5 rounded-full border-t-2 border-r-2 border-white animate-spin mx-auto" />
                <p className="text-xs text-neutral-400 font-mono text-[9px] tracking-widest uppercase">Deciphering context details...</p>
              </div>
            )}
          </div>

          {/* Voice result preview element */}
          {voiceResult && (
            <div className="p-4 bg-white text-black border border-white rounded-xl space-y-4 mt-4">
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2.5">
                <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-wider font-extrabold flex items-center">
                  <Mic className="w-3.5 h-3.5 text-neutral-600 mr-1.5" />
                  Spoken Blueprint
                </span>
                <span className="text-xs font-mono font-bold">₹{voiceResult.amount.toLocaleString()}</span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs text-neutral-600">
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Extracted note</span>
                  <span className="font-semibold text-black truncate block">{voiceResult.note}</span>
                </div>
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Category</span>
                  <span className="font-semibold text-black block">{voiceResult.category}</span>
                </div>
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Funding Pipeline</span>
                  <span className="font-semibold text-black block">{voiceResult.paymentMethod}</span>
                </div>
                <div>
                  <span className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Calendar Date</span>
                  <span className="font-semibold text-black block">{voiceResult.date}</span>
                </div>
              </div>

              <button
                onClick={handleCommitVoice}
                className="w-full py-2.5 bg-neutral-950 hover:bg-neutral-800 text-white font-semibold text-xs rounded-lg transition-all flex items-center justify-center space-x-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 text-white" />
                <span>COMMIT DECRYPTED LOG</span>
              </button>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
