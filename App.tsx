import React, { useState, useEffect, useRef } from 'react';
import { FileUploader } from './components/FileUploader';
import { processImage, rgbToHex, hexToRgb } from './services/imageProcessing';
import { AnalysisResult, AnalysisConfig, RGB } from './types';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Settings2, RefreshCw, Eye, MoveLeft, Sparkles, AlertCircle } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

const COLORS = ['#3b82f6', '#e2e8f0', '#94a3b8']; // Blue (Target), Slate-200 (White), Slate-400 (Other)

const App: React.FC = () => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [config, setConfig] = useState<AnalysisConfig>({
    whiteThreshold: 220, // Default: pixels brighter than 220 are "white"
    colorTolerance: 20,  // Default: reasonably strict matching for target color
  });
  const [manualColor, setManualColor] = useState<string | null>(null);
  const [showMask, setShowMask] = useState(true);
  
  // Gemini State
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [isAiThinking, setIsAiThinking] = useState(false);

  // Re-run analysis when config changes
  useEffect(() => {
    if (imageSrc) {
      runAnalysis();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageSrc, config, manualColor]);

  const runAnalysis = async () => {
    if (!imageSrc) return;
    setIsProcessing(true);
    try {
        const targetRgb = manualColor ? hexToRgb(manualColor) : undefined;
        const res = await processImage(imageSrc, config, targetRgb);
        setResult(res);
    } catch (error) {
        console.error("Analysis failed", error);
    } finally {
        setIsProcessing(false);
    }
  };

  const handleManualColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setManualColor(e.target.value);
  };

  const resetApp = () => {
    setImageSrc(null);
    setResult(null);
    setManualColor(null);
    setAiAnalysis("");
  };

  const askGemini = async () => {
    if (!imageSrc || !process.env.API_KEY) return;
    setIsAiThinking(true);
    setAiAnalysis("");

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Fetch the image blob to convert to base64
      const imgResponse = await fetch(imageSrc);
      const blob = await imgResponse.blob();
      const reader = new FileReader();
      
      reader.onloadend = async () => {
        const base64data = (reader.result as string).split(',')[1];
        
        try {
            const response = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: blob.type,
                        data: base64data
                      }
                    },
                    {
                      text: "Analyze this image. Briefly describe the shape or object drawn in the foreground color. What does it look like? Keep it under 50 words."
                    }
                  ]
                }
            });
            setAiAnalysis(response.text || "No description available.");
        } catch (err) {
            console.error(err);
            setAiAnalysis("Error connecting to AI service.");
        } finally {
            setIsAiThinking(false);
        }
      };
      reader.readAsDataURL(blob);

    } catch (error) {
      console.error(error);
      setIsAiThinking(false);
    }
  };

  const chartData = result ? [
    { name: 'Target Color', value: result.targetPixels },
    { name: 'Background (White)', value: result.whitePixels },
    { name: 'Other/Noise', value: result.otherPixels },
  ] : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-6 md:p-12 font-sans">
      <div className="max-w-6xl mx-auto">
        
        {/* Header */}
        <header className="mb-10 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">ChromaScope</h1>
            <p className="text-slate-500 mt-1">Pixel Coverage & Density Analyzer</p>
          </div>
          {result && (
             <button 
                onClick={resetApp}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors shadow-sm text-sm font-medium"
             >
                <RefreshCw className="w-4 h-4" /> Start Over
             </button>
          )}
        </header>

        {!imageSrc ? (
          <FileUploader onImageSelected={setImageSrc} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Visuals */}
            <div className="lg:col-span-7 space-y-6">
                
                {/* Main Viewport */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative group">
                    <div className="absolute top-4 right-4 z-10 flex gap-2">
                        <button 
                            onClick={() => setShowMask(!showMask)}
                            className="bg-black/70 hover:bg-black/90 text-white text-xs px-3 py-1.5 rounded-full backdrop-blur-sm flex items-center transition-colors"
                        >
                            <Eye className="w-3 h-3 mr-1.5" />
                            {showMask ? "Hide Mask" : "Show Mask"}
                        </button>
                    </div>

                    <div className="relative aspect-video flex items-center justify-center bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-slate-50">
                       <img 
                          src={imageSrc} 
                          alt="Original" 
                          className="max-h-full max-w-full object-contain absolute inset-0 m-auto" 
                       />
                       {result && showMask && (
                           <img 
                             src={result.maskUrl} 
                             alt="Mask" 
                             className="max-h-full max-w-full object-contain absolute inset-0 m-auto mix-blend-multiply opacity-80 pointer-events-none" 
                           />
                       )}
                    </div>
                </div>

                {/* Gemini AI Analysis Section */}
                <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl p-5 border border-indigo-100">
                    <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-2 text-indigo-900 font-semibold">
                            <Sparkles className="w-5 h-5 text-indigo-600" />
                            <span>AI Shape Insight</span>
                        </div>
                        {!aiAnalysis && !isAiThinking && (
                            <button 
                                onClick={askGemini}
                                className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-md hover:bg-indigo-700 transition-colors"
                            >
                                Analyze Shape
                            </button>
                        )}
                    </div>
                    
                    {isAiThinking && (
                        <div className="flex items-center gap-2 text-indigo-600 text-sm animate-pulse">
                            <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce delay-75"></div>
                            <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce delay-150"></div>
                            Thinking...
                        </div>
                    )}

                    {aiAnalysis && (
                        <p className="text-sm text-indigo-800 leading-relaxed">
                            {aiAnalysis}
                        </p>
                    )}
                    
                    {!aiAnalysis && !isAiThinking && (
                        <p className="text-xs text-indigo-400">
                            Use AI to describe the shape or identify the object drawn.
                        </p>
                    )}
                </div>
            </div>

            {/* Right Column: Controls & Stats */}
            <div className="lg:col-span-5 space-y-6">
                
                {/* Primary Metric Card */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                    <h2 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2">Coverage Result</h2>
                    <div className="flex items-baseline gap-4">
                        <span className="text-6xl font-bold text-slate-900">
                            {result ? result.coveragePercentage.toFixed(2) : "0.00"}
                            <span className="text-2xl text-slate-400 ml-1">%</span>
                        </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                        Target pixels vs Total image area
                    </p>
                </div>

                {/* Settings Panel */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                     <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
                        <Settings2 className="w-5 h-5 text-slate-600" />
                        <h3 className="font-semibold text-slate-800">Analysis Configuration</h3>
                     </div>

                     <div className="space-y-6">
                        {/* Target Color Picker */}
                        <div>
                            <div className="flex justify-between mb-2">
                                <label className="text-sm font-medium text-slate-700">Target Color</label>
                                <span className="text-xs text-slate-400">
                                    {manualColor ? "Manual" : "Auto-Detected"}
                                </span>
                            </div>
                            <div className="flex gap-3">
                                <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-slate-200 shadow-sm flex-shrink-0">
                                    <input 
                                        type="color" 
                                        value={manualColor || (result ? rgbToHex(result.detectedColor) : "#000000")}
                                        onChange={handleManualColorChange}
                                        className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] p-0 border-0 cursor-pointer"
                                    />
                                </div>
                                <div className="flex-1">
                                    <input 
                                        type="text" 
                                        readOnly
                                        value={result ? rgbToHex(result.detectedColor) : "Scanning..."}
                                        className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 font-mono"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Sliders */}
                        <div>
                            <div className="flex justify-between mb-2">
                                <label className="text-sm font-medium text-slate-700">White Threshold</label>
                                <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-600">{config.whiteThreshold}</span>
                            </div>
                            <input 
                                type="range" 
                                min="100" 
                                max="255" 
                                value={config.whiteThreshold}
                                onChange={(e) => setConfig({...config, whiteThreshold: parseInt(e.target.value)})}
                                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            />
                            <p className="text-xs text-slate-400 mt-1">Lower value = stricter definition of white background.</p>
                        </div>

                        <div>
                            <div className="flex justify-between mb-2">
                                <label className="text-sm font-medium text-slate-700">Color Tolerance</label>
                                <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-600">{config.colorTolerance}%</span>
                            </div>
                            <input 
                                type="range" 
                                min="1" 
                                max="100" 
                                value={config.colorTolerance}
                                onChange={(e) => setConfig({...config, colorTolerance: parseInt(e.target.value)})}
                                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            />
                            <p className="text-xs text-slate-400 mt-1">Higher value = capture more variations of the target color.</p>
                        </div>
                     </div>
                </div>

                {/* Chart */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-64">
                    <h3 className="text-sm font-medium text-slate-700 mb-4">Pixel Distribution</h3>
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={chartData}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                            >
                                {chartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip formatter={(value: number) => value.toLocaleString()} />
                            <Legend verticalAlign="bottom" height={36}/>
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Footer Info */}
      <div className="max-w-6xl mx-auto mt-12 pt-8 border-t border-slate-200 text-center text-slate-400 text-sm">
        <p>Processed locally in your browser. No data uploaded unless AI analysis is requested.</p>
      </div>
    </div>
  );
};

export default App;