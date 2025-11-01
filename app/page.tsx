// file: app/page.tsx (Translation Mode සමඟින් යාවත්කාලීන කරන ලදී)
"use client";

import { useState } from 'react';

export default function Home() {
  const [originalSrt, setOriginalSrt] = useState<string>('');
  const [translatedSrt, setTranslatedSrt] = useState<string>('');
  const [fileName, setFileName] = useState<string>('ගොනුවක් තෝරාගෙන නැත...');
  const [originalFileName, setOriginalFileName] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // --- NEW: Translation Mode State ---
  const [isGeneralMode, setIsGeneralMode] = useState<boolean>(false);

  // --- Alert Functions ---
  const showAlert = (message: string) => {
    setError(message);
    setTimeout(() => setError(null), 3000);
  };
  const showSuccess = (message: string) => {
    setSuccess(message);
    setTimeout(() => setSuccess(null), 3000);
  };

  // --- File Upload Handler ---
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.name.endsWith('.srt')) {
        showAlert("කරුණාකර .srt ගොනුවක් පමණක් තෝරන්න.");
        return;
      }
      setOriginalFileName(file.name.replace('.srt', ''));
      setFileName(file.name);

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setOriginalSrt(content);
        setTranslatedSrt(''); // Reset previous translation
      };
      // FIX: Read as UTF-8 to support all file types
      reader.readAsText(file, 'UTF-8'); 
    }
  };

  // --- Translation Function ---
  const handleTranslation = async () => {
    if (!originalSrt) {
      showAlert("කරුණාකර පළමුව .srt ගොනුවක් upload කරන්න.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        // NEW: Send the translation mode to the API
        body: JSON.stringify({ 
          srtContent: originalSrt,
          isGeneralMode: isGeneralMode 
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'පරිවර්තනය කිරීමේදී දෝෂයක් ඇතිවිය.');
      }

      const data = await response.json();
      setTranslatedSrt(data.translatedSrt);
      showSuccess("පරිවර්තනය සාර්ථකයි! දැන් Download කරගන්න.");

    } catch (error: any) {
      console.error("Error during translation:", error);
      showAlert(`දෝෂයක් ඇතිවිය: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // --- Download Function ---
  const handleDownload = () => {
    if (!translatedSrt) {
      showAlert("Download කිරීමට පරිවර්තනය කළ ගොනුවක් නැත.");
      return;
    }

    const blob = new Blob([translatedSrt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${originalFileName}_sinhala.srt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="text-gray-200 min-h-screen flex items-center justify-center p-4" style={{
      fontFamily: "'Inter', 'Noto Sans Sinhala', sans-serif",
      backgroundColor: "#0c0a18",
      backgroundImage: "radial-gradient(circle at 10% 20%, rgba(121, 9, 121, 0.2), transparent 50%), radial-gradient(circle at 80% 90%, rgba(59, 130, 246, 0.2), transparent 50%)",
      backgroundAttachment: "fixed"
    }}>
      
      {/* Custom Alert Box (Notifications) */}
      {error && (
        <div id="alert-box" className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-red-600 text-white py-3 px-5 rounded-lg shadow-lg z-50">
          <p>{error}</p>
        </div>
      )}
      {success && (
        <div id="success-box" className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-green-600 text-white py-3 px-5 rounded-lg shadow-lg z-50">
          <p>{success}</p>
        </div>
      )}

      <div className="w-full max-w-2xl">
        {/* Main Card */}
        <div className="glass-card rounded-2xl p-8 space-y-8">
          
          {/* Header */}
          <header className="text-center">
            <h1 className="text-3xl font-bold text-white">AI Subtitle Translator</h1>
            <h2 className="text-2xl font-bold gradient-text">සිංහල උපසිරැසි පරිවර්තකය</h2>
            <p className="text-indigo-300 mt-2">Ethical Hacking පාඩම් සහ චිත්‍රපට සිංහලෙන්.</p>
          </header>

          {/* Step 1: Upload */}
          <div className="flex flex-col items-center">
            <div className="file-input-wrapper w-full">
              <label htmlFor="srt-upload" className="file-input-label flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-600 rounded-lg hover:bg-gray-700/50 transition-colors duration-300">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-4-4V6a4 4 0 014-4h10a4 4 0 014 4v6a4 4 0 01-4 4H7z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-3-2v2m6-2v2M12 7l-2 2m2-2l2 2" />
                </svg>
                <span className="mt-2 font-semibold text-gray-300">ඉංග්‍රීසි .srt ගොනුව තෝරන්න</span>
                <span id="file-name" className="mt-1 text-sm text-indigo-300">{fileName}</span>
              </label>
              <input id="srt-upload" type="file" accept=".srt" className="file-input" onChange={handleFileChange} />
            </div>
          </div>

          {/* --- NEW: Translation Mode Checkbox --- */}
          <div className="flex items-center justify-center space-x-2 p-3 bg-gray-900/50 rounded-lg">
            <input
              type="checkbox"
              id="film-mode"
              name="film-mode"
              className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-indigo-600 focus:ring-indigo-500"
              checked={isGeneralMode}
              onChange={(e) => setIsGeneralMode(e.target.checked)}
            />
            <label htmlFor="film-mode" className="font-medium text-indigo-200 select-none">
              චිත්‍රපට / සාමාන්‍ය පරිවර්තන ප්‍රකාරය (Film/General Mode)
            </label>
          </div>

          {/* Step 2: Translate Button */}
          <div className="flex justify-center">
            <button 
              id="translate-button"
              className="bg-indigo-600 text-white font-bold py-3 px-8 rounded-lg hover:bg-indigo-700 transition-colors duration-300 flex items-center shadow-lg w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={isLoading || !originalSrt}
              onClick={handleTranslation}
            >
              {isLoading ? (
                <svg id="loading-spinner" className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg id="translate-icon" xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5h12M9 3v2m4 13l4-4M19 17v-2a4 4 0 00-4-4H9M5 11l4-4M11 5l-4 4" />
                </svg>
              )}
              <span id="translate-text">
                {isLoading ? 'පරිවර්තනය වෙමින් පවතී...' : 'සිංහලට පරිවර්තනය කරන්න'}
              </span>
            </button>
          </div>

          {/* Step 3: Download Button */}
          <div className="flex justify-center">
            <button 
              id="download-button"
              className="bg-green-600 text-white font-bold py-3 px-8 rounded-lg hover:bg-green-700 transition-colors duration-300 flex items-center shadow-lg w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={!translatedSrt}
              onClick={handleDownload}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              සිංහල .srt ගොනුව Download කරන්න
            </button>
          </div>
        </div>

        {/* How-to-use Guide */}
        <div className="mt-8 p-6 glass-card rounded-lg">
          <h2 className="text-xl font-bold text-white mb-3 text-center">භාවිතා කරන ආකාරය (How to Use)</h2>
          <ol className="list-decimal list-inside text-gray-300 space-y-2">
            <li>YouTube වීඩියෝවට අදාළ **ඉංග්‍රීසි .srt file** එකක් (`downsub.com` වැනි වෙබ් අඩවියකින්) download කරගන්න.</li>
            <li>චිත්‍රපටයක් පරිවර්තනය කරන්නේ නම්, "Film/General Mode" check box එක තෝරන්න.</li>
            <li>ඉහත "Upload" කොටසින් එම `.srt` file එක තෝරන්න.</li>
            <li>"Translate" button එක ඔබා, පරිවර්තනය අවසන් වන තෙක් රැඳී සිටින්න.</li>
            <li>"Download" button එක ඔබා, අලුතින් සෑදූ **සිංහල .srt file** එක download කරගන්න.</li>
          </ol>
        </div>
      </div>

      {/* CSS Styles */}
      <style jsx global>{`
        .glass-card {
          background: rgba(23, 23, 33, 0.6);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.3);
        }
        .file-input-wrapper { position: relative; overflow: hidden; display: inline-block; }
        .file-input-wrapper input[type=file] { font-size: 100px; position: absolute; left: 0; top: 0; opacity: 0; cursor: pointer; }
        .file-input-label { cursor: pointer; }
        .gradient-text {
          background: linear-gradient(to right, #a78bfa, #60a5fa);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #1e1b34; }
        ::-webkit-scrollbar-thumb { background: #4f46e5; border-radius: 10px; }
        ::-webkit-scrollbar-thumb:hover { background: #6366f1; }
      `}</style>
    </main>
  );
}