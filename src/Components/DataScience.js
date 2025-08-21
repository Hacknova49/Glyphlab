import React, { useState, useCallback } from 'react';
import Papa from 'papaparse';
import { 
  LineChart, Line, BarChart, Bar, ScatterPlot, Scatter, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { Upload, FileText, BarChart3, PieChart as PieChartIcon, TrendingUp, Download } from 'lucide-react';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

export default function DataScience({ mode }) {
  const [csvData, setCsvData] = useState([]);
  const [columns, setColumns] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [selectedColumns, setSelectedColumns] = useState({ x: '', y: '' });
  const [chartType, setChartType] = useState('bar');
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState('');

  const handleFileUpload = useCallback((event) => {
    const file = event.target.files[0];
    if (!file) return;

    setLoading(true);
    setFileName(file.name);

    Papa.parse(file, {
      complete: (results) => {
        if (results.data && results.data.length > 0) {
          const headers = results.data[0];
          const data = results.data.slice(1).filter(row => 
            row.some(cell => cell && cell.toString().trim() !== '')
          );
          
          const processedData = data.map((row, index) => {
            const obj = { id: index };
            headers.forEach((header, i) => {
              const value = row[i];
              obj[header] = isNaN(value) ? value : parseFloat(value);
            });
            return obj;
          });

          setCsvData(processedData);
          setColumns(headers);
          performAnalysis(processedData, headers);
        }
        setLoading(false);
      },
      header: false,
      skipEmptyLines: true,
      error: (error) => {
        console.error('Error parsing CSV:', error);
        setLoading(false);
      }
    });
  }, []);

  const performAnalysis = (data, cols) => {
    const numericColumns = cols.filter(col => 
      data.some(row => typeof row[col] === 'number' && !isNaN(row[col]))
    );

    const analysisResult = {
      totalRows: data.length,
      totalColumns: cols.length,
      numericColumns: numericColumns.length,
      statistics: {}
    };

    numericColumns.forEach(col => {
      const values = data.map(row => row[col]).filter(val => 
        typeof val === 'number' && !isNaN(val)
      );
      
      if (values.length > 0) {
        const sorted = [...values].sort((a, b) => a - b);
        const sum = values.reduce((acc, val) => acc + val, 0);
        const mean = sum / values.length;
        const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / values.length;
        
        analysisResult.statistics[col] = {
          count: values.length,
          mean: mean.toFixed(2),
          median: sorted[Math.floor(sorted.length / 2)].toFixed(2),
          min: Math.min(...values).toFixed(2),
          max: Math.max(...values).toFixed(2),
          std: Math.sqrt(variance).toFixed(2)
        };
      }
    });

    setAnalysis(analysisResult);
    if (numericColumns.length >= 2) {
      setSelectedColumns({ x: numericColumns[0], y: numericColumns[1] });
    }
  };

  const getChartData = () => {
    if (!csvData.length || !selectedColumns.x) return [];
    
    if (chartType === 'pie') {
      const counts = {};
      csvData.forEach(row => {
        const value = row[selectedColumns.x];
        counts[value] = (counts[value] || 0) + 1;
      });
      return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }

    return csvData.slice(0, 50); // Limit for performance
  };

  const downloadAnalysis = () => {
    const analysisText = `
Data Analysis Report
====================
File: ${fileName}
Total Rows: ${analysis.totalRows}
Total Columns: ${analysis.totalColumns}
Numeric Columns: ${analysis.numericColumns}

Statistical Summary:
${Object.entries(analysis.statistics).map(([col, stats]) => `
${col}:
  Count: ${stats.count}
  Mean: ${stats.mean}
  Median: ${stats.median}
  Min: ${stats.min}
  Max: ${stats.max}
  Std Dev: ${stats.std}
`).join('')}
    `;

    const blob = new Blob([analysisText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data_analysis_report.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderChart = () => {
    const data = getChartData();
    if (!data.length) return null;

    const commonProps = {
      width: '100%',
      height: 300,
      data,
      margin: { top: 20, right: 30, left: 20, bottom: 5 }
    };

    switch (chartType) {
      case 'line':
        return (
          <ResponsiveContainer {...commonProps}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={selectedColumns.x} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey={selectedColumns.y} stroke="#8884d8" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        );
      
      case 'bar':
        return (
          <ResponsiveContainer {...commonProps}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={selectedColumns.x} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey={selectedColumns.y} fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        );
      
      case 'scatter':
        return (
          <ResponsiveContainer {...commonProps}>
            <ScatterPlot data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey={selectedColumns.x} />
              <YAxis dataKey={selectedColumns.y} />
              <Tooltip />
              <Scatter fill="#8884d8" />
            </ScatterPlot>
          </ResponsiveContainer>
        );
      
      case 'pie':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="container-fluid py-4">
      <div className="row">
        <div className="col-12">
          <div className="d-flex align-items-center mb-4">
            <BarChart3 className="me-2" size={28} />
            <h2 className="mb-0">Data Science Lab</h2>
          </div>
        </div>
      </div>

      {/* File Upload Section */}
      <div className="row mb-4">
        <div className="col-12">
          <div className={`card ${mode === 'dark' ? 'bg-dark text-light' : ''}`}>
            <div className="card-body">
              <h5 className="card-title d-flex align-items-center">
                <Upload className="me-2" size={20} />
                Upload CSV File
              </h5>
              <div className="mb-3">
                <input
                  type="file"
                  className="form-control"
                  accept=".csv"
                  onChange={handleFileUpload}
                  disabled={loading}
                />
              </div>
              {loading && (
                <div className="d-flex align-items-center">
                  <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                  <span>Processing file...</span>
                </div>
              )}
              {fileName && !loading && (
                <div className="alert alert-success d-flex align-items-center">
                  <FileText className="me-2" size={16} />
                  Successfully loaded: {fileName}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {analysis && (
        <>
          {/* Analysis Summary */}
          <div className="row mb-4">
            <div className="col-12">
              <div className={`card ${mode === 'dark' ? 'bg-dark text-light' : ''}`}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="card-title d-flex align-items-center mb-0">
                      <TrendingUp className="me-2" size={20} />
                      Dataset Overview
                    </h5>
                    <button 
                      className="btn btn-outline-primary btn-sm d-flex align-items-center"
                      onClick={downloadAnalysis}
                    >
                      <Download className="me-1" size={16} />
                      Export Report
                    </button>
                  </div>
                  <div className="row">
                    <div className="col-6 col-md-3 mb-2">
                      <div className="text-center">
                        <h6 className="text-primary mb-1">{analysis.totalRows}</h6>
                        <small className="text-muted">Total Rows</small>
                      </div>
                    </div>
                    <div className="col-6 col-md-3 mb-2">
                      <div className="text-center">
                        <h6 className="text-success mb-1">{analysis.totalColumns}</h6>
                        <small className="text-muted">Total Columns</small>
                      </div>
                    </div>
                    <div className="col-6 col-md-3 mb-2">
                      <div className="text-center">
                        <h6 className="text-info mb-1">{analysis.numericColumns}</h6>
                        <small className="text-muted">Numeric Columns</small>
                      </div>
                    </div>
                    <div className="col-6 col-md-3 mb-2">
                      <div className="text-center">
                        <h6 className="text-warning mb-1">{analysis.totalColumns - analysis.numericColumns}</h6>
                        <small className="text-muted">Text Columns</small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Statistical Summary */}
          <div className="row mb-4">
            <div className="col-12">
              <div className={`card ${mode === 'dark' ? 'bg-dark text-light' : ''}`}>
                <div className="card-body">
                  <h5 className="card-title">Statistical Summary</h5>
                  <div className="table-responsive">
                    <table className={`table table-sm ${mode === 'dark' ? 'table-dark' : ''}`}>
                      <thead>
                        <tr>
                          <th>Column</th>
                          <th>Count</th>
                          <th>Mean</th>
                          <th>Median</th>
                          <th>Min</th>
                          <th>Max</th>
                          <th>Std Dev</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(analysis.statistics).map(([col, stats]) => (
                          <tr key={col}>
                            <td><strong>{col}</strong></td>
                            <td>{stats.count}</td>
                            <td>{stats.mean}</td>
                            <td>{stats.median}</td>
                            <td>{stats.min}</td>
                            <td>{stats.max}</td>
                            <td>{stats.std}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Visualization Controls */}
          <div className="row mb-4">
            <div className="col-12">
              <div className={`card ${mode === 'dark' ? 'bg-dark text-light' : ''}`}>
                <div className="card-body">
                  <h5 className="card-title d-flex align-items-center">
                    <BarChart3 className="me-2" size={20} />
                    Data Visualization
                  </h5>
                  <div className="row g-3">
                    <div className="col-md-3">
                      <label className="form-label">Chart Type</label>
                      <select 
                        className="form-select"
                        value={chartType}
                        onChange={(e) => setChartType(e.target.value)}
                      >
                        <option value="bar">Bar Chart</option>
                        <option value="line">Line Chart</option>
                        <option value="scatter">Scatter Plot</option>
                        <option value="pie">Pie Chart</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label">X-Axis</label>
                      <select 
                        className="form-select"
                        value={selectedColumns.x}
                        onChange={(e) => setSelectedColumns({...selectedColumns, x: e.target.value})}
                      >
                        {columns.map(col => (
                          <option key={col} value={col}>{col}</option>
                        ))}
                      </select>
                    </div>
                    {chartType !== 'pie' && (
                      <div className="col-md-3">
                        <label className="form-label">Y-Axis</label>
                        <select 
                          className="form-select"
                          value={selectedColumns.y}
                          onChange={(e) => setSelectedColumns({...selectedColumns, y: e.target.value})}
                        >
                          {columns.filter(col => 
                            csvData.some(row => typeof row[col] === 'number')
                          ).map(col => (
                            <option key={col} value={col}>{col}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Chart Display */}
          <div className="row mb-4">
            <div className="col-12">
              <div className={`card ${mode === 'dark' ? 'bg-dark text-light' : ''}`}>
                <div className="card-body">
                  <h5 className="card-title">Visualization</h5>
                  <div className="chart-container">
                    {renderChart()}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Data Preview */}
          <div className="row">
            <div className="col-12">
              <div className={`card ${mode === 'dark' ? 'bg-dark text-light' : ''}`}>
                <div className="card-body">
                  <h5 className="card-title">Data Preview (First 10 rows)</h5>
                  <div className="table-responsive">
                    <table className={`table table-sm ${mode === 'dark' ? 'table-dark' : ''}`}>
                      <thead>
                        <tr>
                          {columns.map(col => (
                            <th key={col}>{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {csvData.slice(0, 10).map((row, index) => (
                          <tr key={index}>
                            {columns.map(col => (
                              <td key={col}>{row[col]}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}