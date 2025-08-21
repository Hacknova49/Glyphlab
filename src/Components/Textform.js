import React, { useState, useEffect } from 'react';
import { Type, Copy, RotateCcw, FileText, Eye, Clock } from 'lucide-react';

export default function Textform(props) {
  const [text, setText] = useState('');
  const [vowelCount, setVowelCount] = useState(0);
  const [consonantCount, setConsonantCount] = useState(0);
  const [alert, setAlert] = useState('');

  // Update counts automatically when text changes
  useEffect(() => {
    const vowels = text.match(/[aeiou]/gi);
    setVowelCount(vowels ? vowels.length : 0);

    const consonants = text.match(/[bcdfghjklmnpqrstvwxyz]/gi);
    setConsonantCount(consonants ? consonants.length : 0);
  }, [text]);

  const handleUpClick = () => {
    setText(text.toUpperCase());
    showAlert('Converted to UPPERCASE!');
  };

  const handleLoClick = () => {
    setText(text.toLowerCase());
    showAlert('Converted to lowercase!');
  };

  const handleTitleClick = () => {
    setText(
      text
        .toLowerCase()
        .replace(/\b\w/g, (char) => char.toUpperCase())
    );
    showAlert('Converted to Title Case!');
  };

  const handleOnChange = (event) => {
    setText(event.target.value);
  };

  const handleClear = () => {
    setText('');
    showAlert('Text cleared!');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    showAlert('Copied to clipboard!');
  };

  const showAlert = (msg) => {
    setAlert(msg);
    setTimeout(() => setAlert(''), 1500);
  };

  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const charCount = text.length;
  const readingTime = (wordCount / 200).toFixed(2); // 200 wpm

  return (
    <>
      <div className="container-fluid py-4">
        <div className="row">
          <div className="col-12">
            <div className="d-flex align-items-center mb-4">
              <Type className="me-2" size={28} />
              <h2 className="mb-0">{props.Heading}</h2>
            </div>
          </div>
        </div>
        
        <div className="row">
          <div className="col-lg-8 mb-4">
            <div className={`card h-100 ${props.mode === 'dark' ? 'bg-dark text-light' : ''}`}>
              <div className="card-body">
                <h5 className="card-title d-flex align-items-center">
                  <FileText className="me-2" size={20} />
                  Text Input
                </h5>
                <textarea
                  className={`form-control ${props.mode === 'dark' ? 'bg-dark text-light border-secondary' : ''}`}
                  value={text}
                  id="Textbox"
                  onChange={handleOnChange}
                  rows="12"
                  placeholder="Type or paste your text here..."
                  style={{ resize: 'vertical', minHeight: '300px' }}
                />
                <div className="mt-3 d-flex flex-wrap gap-2">
                  <button 
                    className="btn btn-primary btn-sm d-flex align-items-center" 
                    onClick={handleUpClick} 
                    disabled={!text}
                  >
                    <Type className="me-1" size={14} />
                    UPPERCASE
                  </button>
                  <button 
                    className="btn btn-primary btn-sm d-flex align-items-center" 
                    onClick={handleLoClick} 
                    disabled={!text}
                  >
                    <Type className="me-1" size={14} />
                    lowercase
                  </button>
                  <button 
                    className="btn btn-primary btn-sm d-flex align-items-center" 
                    onClick={handleTitleClick} 
                    disabled={!text}
                  >
                    <Type className="me-1" size={14} />
                    Title Case
                  </button>
                  <button 
                    className="btn btn-outline-secondary btn-sm d-flex align-items-center" 
                    onClick={handleClear} 
                    disabled={!text}
                  >
                    <RotateCcw className="me-1" size={14} />
                    Clear
                  </button>
                  <button 
                    className="btn btn-success btn-sm d-flex align-items-center" 
                    onClick={handleCopy} 
                    disabled={!text}
                  >
                    <Copy className="me-1" size={14} />
                    Copy
                  </button>
                </div>
                {alert && (
                  <div className="alert alert-info py-2 mt-3 d-flex align-items-center">
                    <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                    {alert}
                  </div>
                )}
              </div>
            </div>
          </div>
          
          <div className="col-lg-4">
            <div className={`card mb-4 ${props.mode === 'dark' ? 'bg-dark text-light' : ''}`}>
              <div className="card-body">
                <h5 className="card-title d-flex align-items-center">
                  <FileText className="me-2" size={20} />
                  Text Analytics
                </h5>
                <div className="row g-3">
                  <div className="col-6">
                    <div className="text-center p-3 bg-primary bg-opacity-10 rounded">
                      <h4 className="text-primary mb-1">{wordCount}</h4>
                      <small className="text-muted">Words</small>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="text-center p-3 bg-success bg-opacity-10 rounded">
                      <h4 className="text-success mb-1">{charCount}</h4>
                      <small className="text-muted">Characters</small>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="text-center p-3 bg-info bg-opacity-10 rounded">
                      <h4 className="text-info mb-1">{vowelCount}</h4>
                      <small className="text-muted">Vowels</small>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="text-center p-3 bg-warning bg-opacity-10 rounded">
                      <h4 className="text-warning mb-1">{consonantCount}</h4>
                      <small className="text-muted">Consonants</small>
                    </div>
                  </div>
                </div>
                <div className="mt-3 p-3 bg-light bg-opacity-10 rounded d-flex align-items-center">
                  <Clock className="me-2 text-muted" size={16} />
                  <div>
                    <small className="text-muted">Reading Time</small>
                    <div className="fw-bold">{readingTime} minutes</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className={`card ${props.mode === 'dark' ? 'bg-dark text-light' : ''}`}>
              <div className="card-body">
                <h5 className="card-title d-flex align-items-center">
                  <Eye className="me-2" size={20} />
                  Live Preview
                </h5>
                <div 
                  className={`p-3 rounded border ${props.mode === 'dark' ? 'border-secondary bg-dark' : 'bg-light'}`}
                  style={{ minHeight: '150px', maxHeight: '300px', overflowY: 'auto' }}
                >
                  {text.length > 0 ? (
                    <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                      {text}
                    </div>
                  ) : (
                    <div className="text-muted fst-italic">
                      Enter some text to see a live preview...
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
