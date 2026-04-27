import React, { useState, useRef } from 'react';
import './App.css';
import { Upload, Activity, Sliders, Play, Download, Zap, AlertCircle } from 'lucide-react';

interface AnalysisData {
  waveform: string;
  spectrogram: string;
  sample_rate: number;
  duration: number;
}

interface ProcessData {
  recon_waveform: string;
  recon_spectrogram: string;
  audio: string;
  error: number;
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [processed, setProcessed] = useState<ProcessData | null>(null);
  
  const [targetFreq, setTargetFreq] = useState<string>('1000');
  const [bandwidth, setBandwidth] = useState<string>('50');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        const selectedFile = e.target.files[0];
        setFile(selectedFile);
        analyzeAudio(selectedFile);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selectedFile = e.dataTransfer.files[0];
      setFile(selectedFile);
      analyzeAudio(selectedFile);
    }
  };

  const analyzeAudio = async (audioFile: File) => {
    setIsUploading(true);
    setErrorMsg(null);
    setAnalysis(null);
    setProcessed(null);
    
    const formData = new FormData();
    formData.append('file', audioFile);

    try {
      const response = await fetch('http://127.0.0.1:5000/analyze', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) throw new Error('Failed to analyze audio');
      
      const data = await response.json();
      setAnalysis(data);
    } catch (err) {
      console.error(err);
      setErrorMsg('Error connecting to the analysis server. Make sure the Flask backend is running.');
    } finally {
      setIsUploading(false);
    }
  };

  const processAudio = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('target_freq', targetFreq);
    formData.append('bandwidth', bandwidth);

    try {
      const response = await fetch('http://127.0.0.1:5000/process', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) throw new Error('Failed to process audio');
      
      const data = await response.json();
      setProcessed(data);
    } catch (err) {
      console.error(err);
      setErrorMsg('Error processing audio.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="app-container">
      <header>
        <h1>Fourier Audio Analysis</h1>
        <p>Decompose, analyze, and reconstruct real music using Continuous and Discrete Fourier Transforms.</p>
      </header>

      {errorMsg && (
        <div className="error-banner">
            <AlertCircle size={20} style={{ display: 'inline', marginRight: '8px', verticalAlign: 'middle' }} />
            {errorMsg}
        </div>
      )}

      {!analysis && (
        <div 
            className="upload-section" 
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            <Upload className="upload-icon" />
            <h2>Upload an Audio File</h2>
            <p>Drag and drop a .WAV, .MP3, or .AAC file, or click to browse</p>
            <input 
              type="file" 
              className="file-input" 
              ref={fileInputRef} 
              accept="audio/*" 
              onChange={handleFileChange}
            />
            {isUploading && <div className="loader" style={{ marginTop: '1rem' }} />}
        </div>
      )}

      {analysis && (
        <>
          <div className="stats-grid">
            <div className="stat-box">
                <div className="stat-value">{file?.name}</div>
                <div className="stat-label">File Name</div>
            </div>
            <div className="stat-box">
                <div className="stat-value">{analysis.sample_rate} Hz</div>
                <div className="stat-label">Sample Rate</div>
            </div>
            <div className="stat-box">
                <div className="stat-value">{analysis.duration.toFixed(2)}s</div>
                <div className="stat-label">Duration</div>
            </div>
          </div>

          <div className="card">
            <h3><Activity size={20} /> Original Waveform</h3>
            <div className="image-container">
                <img src={analysis.waveform} alt="Original Waveform" />
            </div>
            
            <h3 style={{ marginTop: '1.5rem' }}><Zap size={20} /> Frequency Spectrum (Spectrogram)</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1rem', fontSize: '0.9rem' }}>
              The Discrete Fourier Transform (DFT) is utilized to compute the Short-Time Fourier Transform (STFT), breaking down the continuous-like sampled data into constituent frequency bins over time.
            </p>
            <div className="image-container">
                <img src={analysis.spectrogram} alt="Original Spectrogram" />
            </div>
            
            <div style={{ marginTop: '1rem' }}>
                <audio controls className="audio-player" src={URL.createObjectURL(file!)}></audio>
            </div>
          </div>

          <div className="card">
            <h3><Sliders size={20} /> Filter Controls</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1rem', fontSize: '0.9rem' }}>
              Select a target frequency to remove from the signal. This modifies the frequency domain (Fourier coefficients) and then reconstructs the signal using Inverse STFT.
            </p>
            <div className="controls">
                <div className="input-group">
                    <label>Target Frequency (Hz)</label>
                    <input 
                      type="number" 
                      value={targetFreq} 
                      onChange={(e) => setTargetFreq(e.target.value)} 
                      min="0" max={analysis.sample_rate / 2}
                    />
                </div>
                <div className="input-group">
                    <label>Bandwidth to remove (Hz)</label>
                    <input 
                      type="number" 
                      value={bandwidth} 
                      onChange={(e) => setBandwidth(e.target.value)} 
                      min="1" max="5000"
                    />
                </div>
                <button className="btn" onClick={processAudio} disabled={isProcessing}>
                    {isProcessing ? <span className="loader" /> : <Sliders size={18} />}
                    Apply Filter & Reconstruct
                </button>
            </div>
          </div>

          {processed && (
            <div className="card" style={{ border: '1px solid var(--accent-primary)' }}>
              <h3><Play size={20} /> Reconstructed Analysis</h3>
              
              <div className="stats-grid" style={{ marginTop: '1rem' }}>
                <div className="stat-box" style={{ borderColor: 'var(--accent-primary)' }}>
                    <div className="stat-value">{processed.error.toExponential(2)}</div>
                    <div className="stat-label">Reconstruction Error (MAE)</div>
                </div>
              </div>

              <h3 style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Activity size={18} /> Modified Waveform
              </h3>
              <div className="image-container">
                  <img src={processed.recon_waveform} alt="Reconstructed Waveform" />
              </div>
              
              <h3 style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Zap size={18} /> Modified Spectrogram
              </h3>
              <div className="image-container">
                  <img src={processed.recon_spectrogram} alt="Reconstructed Spectrogram" />
              </div>

              <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <audio controls className="audio-player" src={processed.audio}></audio>
                  <a href={processed.audio} download="reconstructed.wav" style={{ textDecoration: 'none' }}>
                    <button className="btn btn-secondary">
                        <Download size={18} /> Download
                    </button>
                  </a>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default App;
