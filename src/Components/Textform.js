import React, { useState, useEffect } from 'react';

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
      <div className="container">
        <div className="mb-3">
          <h1>{props.Heading}</h1>
          <label htmlFor="Textbox" className="form-label">Enter your text below:</label>
          <textarea
            className="form-control"
            value={text}
            id="Textbox"
            onChange={handleOnChange}
            rows="8"
            placeholder="Type or paste your text here..."
          />
          <div className="my-2">
            <button className="btn btn-primary mx-1" onClick={handleUpClick} disabled={!text}>Uppercase</button>
            <button className="btn btn-primary mx-1" onClick={handleLoClick} disabled={!text}>Lowercase</button>
            <button className="btn btn-primary mx-1" onClick={handleTitleClick} disabled={!text}>Title Case</button>
            <button className="btn btn-secondary mx-1" onClick={handleClear} disabled={!text}>Clear</button>
            <button className="btn btn-success mx-1" onClick={handleCopy} disabled={!text}>Copy</button>
          </div>
          {alert && <div className="alert alert-info py-1 my-2">{alert}</div>}
        </div>
      </div>
      <div className="container my-3">
        <h2>Summary</h2>
        <ul>
          <li><strong>Words:</strong> {wordCount}</li>
          <li><strong>Characters:</strong> {charCount}</li>
          <li><strong>Vowels:</strong> {vowelCount}</li>
          <li><strong>Consonants:</strong> {consonantCount}</li>
          <li><strong>Estimated Reading Time:</strong> {readingTime} minutes</li>
        </ul>
      </div>
      <div className="container my-3">
        <h2>Preview</h2>
        <p>{text.length > 0 ? text : "Enter some text to get a preview."}</p>
      </div>
    </>
  );
}
