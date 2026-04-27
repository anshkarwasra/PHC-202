import os
import io
import base64
import numpy as np
import librosa
import librosa.display
import soundfile as sf
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

def create_plot_base64(fig):
    buf = io.BytesIO()
    fig.savefig(buf, format='png', bbox_inches='tight', transparent=True)
    buf.seek(0)
    plt.close(fig)
    return base64.b64encode(buf.read()).decode('utf-8')

@app.route('/analyze', methods=['POST'])
def analyze():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    audio_bytes = file.read()
    
    y, sr = librosa.load(io.BytesIO(audio_bytes), sr=None)
    
    fig, ax = plt.subplots(figsize=(10, 3))
    ax.plot(np.linspace(0, len(y) / sr, num=len(y)), y, color='cyan', alpha=0.8)
    ax.set_title('Waveform', color='white')
    ax.set_facecolor('#1e1e2e')
    fig.patch.set_facecolor('#1e1e2e')
    ax.tick_params(colors='white')
    waveform_b64 = create_plot_base64(fig)
    
    D = librosa.stft(y)
    S_db = librosa.amplitude_to_db(np.abs(D), ref=np.max)
    
    fig, ax = plt.subplots(figsize=(10, 4))
    img = librosa.display.specshow(S_db, sr=sr, x_axis='time', y_axis='hz', ax=ax, cmap='magma')
    fig.colorbar(img, ax=ax, format="%+2.0f dB")
    ax.set_title('Spectrogram', color='white')
    ax.set_facecolor('#1e1e2e')
    fig.patch.set_facecolor('#1e1e2e')
    ax.tick_params(colors='white')
    spectrogram_b64 = create_plot_base64(fig)
    
    return jsonify({
        'waveform': f'data:image/png;base64,{waveform_b64}',
        'spectrogram': f'data:image/png;base64,{spectrogram_b64}',
        'sample_rate': sr,
        'duration': len(y) / sr
    })

@app.route('/process', methods=['POST'])
def process():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    target_freq = float(request.form.get('target_freq', 0))
    bandwidth = float(request.form.get('bandwidth', 50))
    
    audio_bytes = file.read()
    y, sr = librosa.load(io.BytesIO(audio_bytes), sr=None)
    
    D = librosa.stft(y)
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    
    mask = np.abs(freqs - target_freq) > (bandwidth / 2)
    D_modified = D.copy()
    D_modified[~mask, :] = 0
    
    y_reconstructed = librosa.istft(D_modified, length=len(y))
    
    error = np.mean(np.abs(y - y_reconstructed))
    
    fig, ax = plt.subplots(figsize=(10, 3))
    ax.plot(np.linspace(0, len(y_reconstructed) / sr, num=len(y_reconstructed)), y_reconstructed, color='#ff00ff', alpha=0.8)
    ax.set_title('Reconstructed Waveform', color='white')
    ax.set_facecolor('#1e1e2e')
    fig.patch.set_facecolor('#1e1e2e')
    ax.tick_params(colors='white')
    recon_waveform_b64 = create_plot_base64(fig)
    
    S_db_mod = librosa.amplitude_to_db(np.abs(D_modified), ref=np.max)
    fig, ax = plt.subplots(figsize=(10, 4))
    img = librosa.display.specshow(S_db_mod, sr=sr, x_axis='time', y_axis='hz', ax=ax, cmap='magma')
    fig.colorbar(img, ax=ax, format="%+2.0f dB")
    ax.set_title('Modified Spectrogram', color='white')
    ax.set_facecolor('#1e1e2e')
    fig.patch.set_facecolor('#1e1e2e')
    ax.tick_params(colors='white')
    recon_spectrogram_b64 = create_plot_base64(fig)
    
    out_io = io.BytesIO()
    sf.write(out_io, y_reconstructed, sr, format='wav')
    out_io.seek(0)
    audio_b64 = base64.b64encode(out_io.read()).decode('utf-8')
    
    return jsonify({
        'error': float(error),
        'recon_waveform': f'data:image/png;base64,{recon_waveform_b64}',
        'recon_spectrogram': f'data:image/png;base64,{recon_spectrogram_b64}',
        'audio': f'data:audio/wav;base64,{audio_b64}'
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
