import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { mapColumnsWithAI } from '../lib/gemini';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { Upload, FileText, CheckCircle2, AlertCircle, ArrowRight, Loader2, Database, HelpCircle, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fuzzyMatch } from '../lib/utils';
import { analyzeAnomalies } from '../lib/gemini';
import Modal from './Modal';

export default function CsvUpload() {
  const { profile } = useAuth();
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [rawData, setRawData] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [mapping, setMapping] = useState({});
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importLogs, setImportLogs] = useState([]);
  const [validationRows, setValidationRows] = useState([]);
  const [results, setResults] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [workbook, setWorkbook] = useState(null);
  const [sheetNames, setSheetNames] = useState([]);
  const [selectedSheets, setSelectedSheets] = useState([]);
  const [scheduleInfo, setScheduleInfo] = useState('');
  const [showScheduleInput, setShowScheduleInput] = useState(false);
  const [overlapReport, setOverlapReport] = useState(null);

  // Fetch import logs on mount
  useEffect(() => {
    const fetchLogs = async () => {
      const { data } = await supabase.from('import_log').select('*').order('uploaded_at', { ascending: false });
      setImportLogs(data || []);
    };
    fetchLogs();
  }, []);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('File size exceeds the 5MB limit.');
      return;
    }
    setFile(file);

    const reader = new FileReader();
    reader.onload = (evt) => {
      if (file.name.endsWith('.csv')) {
        Papa.parse(evt.target.result, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => {
            setHeaders(Object.keys(results.data[0]));
            setRawData(results.data);
            setStep(2);
            runAiMapping(Object.keys(results.data[0]), results.data.slice(0, 3));
          }
        });
      } else {
        const wb = XLSX.read(evt.target.result, { type: 'binary' });
        setWorkbook(wb);
        setSheetNames(wb.SheetNames);
        
        if (wb.SheetNames.length > 1) {
          setStep(1.5); // New step for sheet selection
        } else {
          processSheet(wb, wb.SheetNames[0]);
        }
      }
    };
    if (file.name.endsWith('.csv')) reader.readAsText(file);
    else reader.readAsBinaryString(file);
  };

  const processSheet = (wb, sheetName) => {
    const ws = wb.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(ws);
    if (!data || data.length === 0) {
      alert(`Sheet "${sheetName}" is empty.`);
      return;
    }
    setHeaders(Object.keys(data[0]));
    setRawData(data);
    setStep(2);
    runAiMapping(Object.keys(data[0]), data.slice(0, 3));
  };

  const handleSheetSelection = () => {
    if (selectedSheets.length === 0) {
      alert("Please select at least one sheet.");
      return;
    }
    // For now, we process the first selected sheet. 
    // TODO: Support merging multiple sheets if needed.
    processSheet(workbook, selectedSheets[0]);
  };

  const runAiMapping = async (headers, sample) => {
    setValidating(true);
    try {
      if (!import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.VITE_GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY') {
        throw new Error("Gemini API Key is missing. Please configure it in .env.local.");
      }
      const analysis = await mapColumnsWithAI(headers, sample);
      setAiAnalysis(analysis);
      setMapping(analysis.mapping);
      
      if (analysis.missingDates) {
        setShowScheduleInput(true);
      }
    } catch (error) {
      console.error("AI Mapping failed:", error);
      alert("AI Mapping failed: " + error.message + "\n\nPlease map columns manually.");
      // Provide a fallback empty mapping
      const fallbackMapping = {};
      headers.forEach(h => fallbackMapping[h] = 'IGNORE');
      setMapping(fallbackMapping);
      setAiAnalysis({ isPivoted: true, dateFormat: 'DD/MM/YYYY' }); // Best guess fallback
    } finally {
      setValidating(false);
    }
  };

  const handleScheduleSubmit = async () => {
    if (!scheduleInfo) return;
    setValidating(true);
    try {
      const dateHeaders = Object.keys(mapping).filter(h => mapping[h] === 'date');
      const { dateMapping } = await suggestMissingDates(dateHeaders, scheduleInfo);
      
      // Update mapping with the suggested dates
      const newMapping = { ...mapping };
      Object.keys(dateMapping).forEach(header => {
        newMapping[header] = `date:${dateMapping[header]}`;
      });
      setMapping(newMapping);
      setShowScheduleInput(false);
    } catch (error) {
      console.error("Schedule suggestion failed:", error);
      alert("Failed to suggest dates. Please enter them manually.");
    } finally {
      setValidating(false);
    }
  };

  const handleValidate = async () => {
    setValidating(true);
    try {
      const { data: existingStudents } = await supabase.from('students').select('*');
      const { data: existingSessions } = await supabase.from('sessions').select('*');
      
      const usnHeader = Object.keys(mapping).find(h => mapping[h] === 'usn');
      const nameHeader = Object.keys(mapping).find(h => mapping[h] === 'student_name');
      const dateHeaders = Object.keys(mapping).filter(h => mapping[h] === 'date' || mapping[h].startsWith('date:'));

      // AI Deduplication Check
      const fileDates = dateHeaders.map(h => mapping[h].startsWith('date:') ? mapping[h].split(':')[1] : h);
      const overlapAnalysis = await detectOverlapAndReason(fileDates, existingSessions);
      setOverlapReport(overlapAnalysis);

      if (!usnHeader && !aiAnalysis.isPivoted) {
        throw new Error("Mapping must include USN.");
      }

      const rows = [];
      const warnings = [];

      rawData.forEach((rawRow, idx) => {
        const usn = rawRow[usnHeader];
        const name = rawRow[nameHeader];

        if (aiAnalysis.isPivoted) {
          dateHeaders.forEach(dateCol => {
            const val = rawRow[dateCol];
            if (val === undefined || val === '') return; // Skip empty cells per spec

            const status = val.toString().toUpperCase() === 'TRUE' || 
                           val.toString().toUpperCase() === 'P' || 
                           val.toString().toUpperCase() === '✓' ||
                           val.toString() === '1';
            
            const student = existingStudents.find(s => s.usn === usn);
            let validationStatus = 'clean';
            let reason = '';
            let suggestion = null;

            if (!student) {
              const bestMatch = fuzzyMatch(name, existingStudents);
              if (bestMatch) {
                validationStatus = 'warning';
                reason = `Fuzzy match: ${bestMatch.name}`;
                suggestion = bestMatch.usn;
              } else {
                validationStatus = 'error';
                reason = 'Student USN not found in database';
              }
            }

            // Check if this date is flagged for SKIP by AI
            const mappedDate = mapping[dateCol].startsWith('date:') ? mapping[dateCol].split(':')[1] : dateCol;
            const overlap = overlapAnalysis.overlaps.find(o => o.date === mappedDate && o.recommendation === 'SKIP');
            if (overlap) {
              validationStatus = 'warning';
              reason = `Already exists: ${overlap.reason}`;
              suggestion = 'IGNORE';
            }

            rows.push({
              index: idx,
              usn,
              name,
              date: mappedDate,
              present: status,
              status: validationStatus,
              reason,
              suggestion
            });
            
            if (validationStatus === 'warning') warnings.push(rows[rows.length - 1]);
          });
        } else {
          // Single session logic
          const dateHeader = Object.keys(mapping).find(h => mapping[h] === 'date' || mapping[h].startsWith('date:'));
          const statusHeader = Object.keys(mapping).find(h => mapping[h] === 'attendance_status');
          
          const val = rawRow[statusHeader];
          const status = val?.toString().toUpperCase() === 'P' || 
                         val?.toString().toUpperCase() === 'PRESENT' || 
                         val?.toString() === '1';
          
          const student = existingStudents.find(s => s.usn === usn);
          let validationStatus = 'clean';
          let reason = '';
          let suggestion = null;

          if (!student) {
            const bestMatch = fuzzyMatch(name, existingStudents);
            if (bestMatch) {
              validationStatus = 'warning';
              reason = `Fuzzy match: ${bestMatch.name}`;
              suggestion = bestMatch.usn;
            } else {
              validationStatus = 'error';
              reason = 'Student USN not found';
            }
          }

          const rawDate = rawRow[dateHeader] || (mapping[dateHeader].startsWith('date:') ? mapping[dateHeader].split(':')[1] : null);
          const mappedDate = formatDate(rawDate, aiAnalysis.dateFormat);
          
          const overlap = overlapAnalysis.overlaps.find(o => o.date === mappedDate && o.recommendation === 'SKIP');
          if (overlap) {
            validationStatus = 'warning';
            reason = `Already exists: ${overlap.reason}`;
            suggestion = 'IGNORE';
          }

          rows.push({
            index: idx,
            usn,
            name,
            date: mappedDate,
            present: status,
            status: validationStatus,
            reason,
            suggestion
          });
          
          if (validationStatus === 'warning') warnings.push(rows[rows.length - 1]);
        }
      });

      setValidationRows(rows);
      setStep(3);

      // Trigger AI Anomaly Pass for warnings
      if (warnings.length > 0) {
        setIsAnalyzing(true);
        const aiSuggestions = await analyzeAnomalies(warnings.slice(0, 20), existingStudents);
        setValidationRows(prev => prev.map(row => {
          const ai = aiSuggestions.find(s => s.rowIndex === row.index);
          if (ai) {
            return { ...row, reason: `${row.reason} • AI: ${ai.reason}`, suggestion: ai.suggestion === 'IGNORE' ? 'IGNORE' : ai.suggestion };
          }
          return row;
        }));
        setIsAnalyzing(false);
      }
    } catch (error) {
      alert(error.message);
    } finally {
      setValidating(false);
    }
  };

  const startImport = async () => {
    setImporting(true);
    try {
      const cleanRows = validationRows.filter(r => r.status !== 'error' && r.suggestion !== 'IGNORE');
      let importedCount = 0;
      let sessionCount = 0;

      // 1. Ensure students exist (upsert if needed, though Step 3 should handle resolution)
      // For this MVP, we'll assume the resolved USN/Student exists or we create it.
      
      const distinctDates = [...new Set(cleanRows.map(r => r.date))];
      const { data: students } = await supabase.from('students').select('id, usn');
      const studentMap = {};
      students.forEach(s => studentMap[s.usn] = s.id);

      for (const dateStr of distinctDates) {
        const { data: session, error: sessError } = await supabase
          .from('sessions')
          .upsert({ 
            date: formatDate(dateStr, aiAnalysis.dateFormat),
            topic: `Imported: ${dateStr}`,
            month_number: 4
          }, { onConflict: 'date' })
          .select()
          .single();
        
        if (sessError) throw sessError;
        sessionCount++;

        const sessionRows = cleanRows
          .filter(r => r.date === dateStr)
          .map(r => ({
            student_id: studentMap[r.suggestion || r.usn],
            session_id: session.id,
            present: r.present,
            marked_by: 'AI Import'
          }))
          .filter(r => r.student_id);

        if (sessionRows.length > 0) {
          // Batch upsert in 50s
          for (let i = 0; i < sessionRows.length; i += 50) {
            const batch = sessionRows.slice(i, i + 50);
            const { error: attError } = await supabase
              .from('attendance')
              .upsert(batch, { onConflict: 'student_id,session_id' });
            if (attError) throw attError;
            importedCount += batch.length;
          }
        }
      }

      await supabase.from('import_log').insert({
        filename: file.name,
        uploaded_by: profile?.display_name || 'System',
        total_rows: rawData.length,
        imported_rows: importedCount,
        skipped_rows: validationRows.length - importedCount,
        status: 'completed',
        column_mapping: JSON.stringify(mapping)
      });

      setResults({ importedCount, sessionCount });
      setStep(4);
    } catch (error) {
      alert(error.message);
    } finally {
      setImporting(false);
    }
  };

  const formatDate = (dateStr, format) => {
    if (!dateStr) return null;
    if (typeof dateStr !== 'string') dateStr = dateStr.toString();
    
    // If it's already YYYY-MM-DD, return as is
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

    // Handle DD/MM/YY or DD/MM/YYYY
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      let d = parts[0].padStart(2, '0');
      let m = parts[1].padStart(2, '0');
      let y = parts[2];
      
      if (y.length === 2) {
        y = parseInt(y) < 50 ? `20${y}` : `19${y}`;
      }
      return `${y}-${m}-${d}`;
    }
    
    // Handle YYYY-MM-DD (ISO) with time
    if (dateStr.includes('-')) {
      return dateStr.split('T')[0];
    }

    // Handle Excel Serial Dates (if they come as numbers/strings)
    if (!isNaN(dateStr) && dateStr.length > 4) {
      const date = new Date((dateStr - 25569) * 86400 * 1000);
      return date.toISOString().split('T')[0];
    }

    return dateStr;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-12">
      <header>
        <p className="text-label text-fg-tertiary mb-2">Data / Ingestion</p>
        <h1 className="text-display-lg text-fg-primary">Import Attendance</h1>
      </header>

      {/* Step Indicator */}
      <div className="flex items-center justify-between px-12">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="flex items-center gap-4">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${
              step >= i ? 'bg-accent-glow text-void shadow-[0_0_15px_rgba(99,102,241,0.4)]' : 'bg-surface-raised text-fg-tertiary'
            }`}>
              {step > i ? <CheckCircle2 size={20} /> : i}
            </div>
            {i < 4 && <div className={`w-24 h-0.5 ${step > i ? 'bg-accent-glow' : 'bg-border-subtle'}`} />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8">
        {step === 1 && (
          <div className="space-y-8">
            <div className="card p-20 border-dashed border-2 border-border-default hover:border-accent-glow hover:bg-accent-glow/5 transition-all text-center group cursor-pointer relative">
              <input 
                type="file" 
                accept=".csv,.xlsx"
                onChange={handleFileUpload}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <Upload size={48} className="mx-auto mb-6 text-fg-tertiary group-hover:text-accent-glow transition-colors" />
              <h3 className="text-h2 text-fg-primary mb-2">Upload CSV or Excel</h3>
              <p className="text-fg-secondary">Drag and drop your attendance sheet here</p>
              <p className="text-micro text-fg-tertiary mt-8">Supported: .CSV, .XLSX (Max 5MB)</p>
            </div>

            {importLogs.length > 0 && (
              <div className="card p-0 overflow-hidden mt-8">
                <div className="p-6 border-b border-border-subtle bg-surface/30">
                  <h3 className="text-h3 text-fg-primary">Import History</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[600px]">
                  <thead className="bg-surface/50 border-b border-border-subtle">
                    <tr>
                      <th className="px-6 py-4 text-label text-fg-tertiary">Date</th>
                      <th className="px-6 py-4 text-label text-fg-tertiary">Filename</th>
                      <th className="px-6 py-4 text-label text-fg-tertiary">Status</th>
                      <th className="px-6 py-4 text-label text-fg-tertiary">Imported</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {importLogs.map(log => (
                      <tr key={log.id} className="hover:bg-surface/30">
                        <td className="px-6 py-4 text-sm text-fg-secondary">{new Date(log.uploaded_at).toLocaleString('en-GB')}</td>
                        <td className="px-6 py-4 text-sm font-mono text-fg-primary">{log.filename}</td>
                        <td className="px-6 py-4 text-sm">
                          <span className={`pill ${log.status === 'completed' ? 'pill-success' : 'pill-warning'}`}>{log.status}</span>
                        </td>
                        <td className="px-6 py-4 text-sm text-fg-secondary">{log.imported_rows} / {log.total_rows}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 1.5 && (
          <div className="card p-12 space-y-8 animate-in fade-in zoom-in duration-300">
            <div className="text-center">
              <h3 className="text-h2 text-fg-primary mb-2">Select Sheets to Import</h3>
              <p className="text-fg-secondary">We detected multiple sheets in your spreadsheet. Choose which ones to process.</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {sheetNames.map(name => (
                <button
                  key={name}
                  onClick={() => setSelectedSheets(prev => 
                    prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]
                  )}
                  className={`p-4 rounded-xl border transition-all text-left flex items-center justify-between ${
                    selectedSheets.includes(name) 
                    ? 'border-accent-glow bg-accent-glow/5 text-fg-primary shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                    : 'border-border-default bg-surface hover:border-fg-tertiary text-fg-tertiary'
                  }`}
                >
                  <span className="truncate mr-2">{name}</span>
                  {selectedSheets.includes(name) && <CheckCircle2 size={16} className="text-accent-glow shrink-0" />}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-4 pt-8">
              <button onClick={() => setStep(1)} className="btn-secondary">Back</button>
              <button onClick={handleSheetSelection} className="btn-primary px-8">Continue</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="card p-8 bg-surface-raised flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-accent-glow/10 text-accent-glow flex items-center justify-center">
                  {validating ? <Loader2 className="animate-spin" /> : <Database />}
                </div>
                <div>
                  <h3 className="text-h3 text-fg-primary">{validating ? 'AI is analyzing your file...' : 'Column Mapping Detected'}</h3>
                  <p className="text-sm text-fg-secondary">Review how we mapped your source headers to ForgeTrack fields.</p>
                </div>
              </div>
              {!validating && (
                <button onClick={handleValidate} className="btn-primary flex items-center gap-2">
                  Continue to Validation <ArrowRight size={18} />
                </button>
              )}
            </div>

            <div className="card p-0 overflow-x-auto">
              {showScheduleInput && (
                <div className="p-8 bg-accent-glow/5 border-b border-accent-glow/20">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-accent-glow/10 text-accent-glow flex items-center justify-center shrink-0">
                      <HelpCircle size={20} />
                    </div>
                    <div className="flex-1 space-y-4">
                      <div>
                        <h4 className="text-sm font-medium text-fg-primary mb-1">Incomplete Date Headers Detected</h4>
                        <p className="text-xs text-fg-secondary">Tell us your typical class schedule, and AI will suggest the dates.</p>
                      </div>
                      <div className="flex gap-4">
                        <input 
                          type="text" 
                          placeholder="e.g., Every Monday and Thursday"
                          value={scheduleInfo}
                          onChange={(e) => setScheduleInfo(e.target.value)}
                          className="flex-1 bg-surface-inset border border-border-default rounded-lg px-4 py-2 text-sm focus:border-accent-glow outline-none"
                        />
                        <button 
                          onClick={handleScheduleSubmit}
                          disabled={validating}
                          className="btn-primary py-2 px-6 text-sm"
                        >
                          {validating ? 'Processing...' : 'Suggest Dates'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <table className="w-full text-left min-w-[800px]">
                <thead className="bg-surface/50 border-b border-border-subtle">
                  <tr>
                    <th className="px-6 py-4 text-label text-fg-tertiary">Source Header</th>
                    <th className="px-6 py-4 text-label text-fg-tertiary">ForgeTrack Field</th>
                    <th className="px-6 py-4 text-label text-fg-tertiary">Sample Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {headers.map(h => (
                    <tr key={h} className="group hover:bg-surface/30">
                      <td className="px-6 py-4 text-sm font-mono text-fg-secondary">{h}</td>
                      <td className="px-6 py-4">
                        <select 
                          value={mapping[h] || 'IGNORE'}
                          onChange={(e) => setMapping({...mapping, [h]: e.target.value})}
                          className="bg-surface-inset border border-border-default rounded px-3 py-1.5 text-xs text-fg-primary focus:border-accent-glow"
                        >
                          <option value="IGNORE">IGNORE</option>
                          <option value="student_name">Student Name</option>
                          <option value="usn">USN</option>
                          <option value="email">Email</option>
                          <option value="date">Date (Attendance)</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-xs text-fg-tertiary truncate max-w-[200px]">
                        {rawData[0]?.[h]?.toString() || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-8 animate-in fade-in duration-700">
            {overlapReport?.overlaps?.length > 0 && (
              <div className="card p-6 bg-warning/5 border-warning/20">
                <div className="flex items-start gap-4">
                  <AlertCircle className="text-warning shrink-0" size={24} />
                  <div>
                    <h3 className="text-h3 text-fg-primary mb-2">Duplicate Sessions Detected</h3>
                    <p className="text-sm text-fg-secondary mb-4">{overlapReport.summary}</p>
                    <div className="flex flex-wrap gap-3">
                      {overlapReport.overlaps.map((o, idx) => (
                        <div key={idx} className="pill bg-surface-raised border border-border-default text-xs flex items-center gap-2">
                          <span className="font-mono">{o.date}</span>
                          <span className={`font-bold ${o.recommendation === 'SKIP' ? 'text-danger' : 'text-success'}`}>
                            {o.recommendation}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div className="card p-8 bg-surface-raised flex items-center justify-between border-border-strong">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isAnalyzing ? 'bg-accent-glow/10 text-accent-glow' : 'bg-success/10 text-success'}`}>
                  {isAnalyzing ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
                </div>
                <div>
                  <h3 className="text-h3 text-fg-primary">{isAnalyzing ? 'AI Anomaly Check...' : 'Data Validation Results'}</h3>
                  <p className="text-sm text-fg-secondary">
                    {validationRows.filter(r => r.status === 'error').length > 0 
                      ? 'Critical errors found. Please resolve before importing.' 
                      : 'Data looks clean and ready for ingestion.'}
                  </p>
                </div>
              </div>
              <button 
                onClick={startImport} 
                disabled={importing || validationRows.filter(r => r.status === 'error').length > 0}
                className="btn-primary flex items-center gap-2 min-w-[140px] justify-center"
              >
                {importing ? <Loader2 className="animate-spin" /> : 'Confirm Import'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-6">
              <div className="card p-6 bg-surface-inset">
                <p className="text-label text-fg-tertiary mb-2 text-success">Ready to Import</p>
                <p className="text-display-sm tabular-nums text-fg-primary">
                  {validationRows.filter(r => r.status === 'clean').length}
                </p>
              </div>
              <div className="card p-6 bg-surface-inset border-warning/20">
                <p className="text-label text-fg-tertiary mb-2 text-warning">Warnings / Fuzzy</p>
                <p className="text-display-sm tabular-nums text-fg-primary">
                  {validationRows.filter(r => r.status === 'warning').length}
                </p>
              </div>
              <div className="card p-6 bg-surface-inset border-danger/20">
                <p className="text-label text-fg-tertiary mb-2 text-danger">Critical Errors</p>
                <p className="text-display-sm tabular-nums text-fg-primary">
                  {validationRows.filter(r => r.status === 'error').length}
                </p>
              </div>
            </div>

            <div className="card p-0 overflow-x-auto">
              <table className="w-full text-left min-w-[800px]">
                <thead className="bg-surface/50 border-b border-border-subtle">
                  <tr>
                    <th className="px-6 py-4 text-label text-fg-tertiary">Student Name / USN</th>
                    <th className="px-6 py-4 text-label text-fg-tertiary">Date</th>
                    <th className="px-6 py-4 text-label text-fg-tertiary">Status</th>
                    <th className="px-6 py-4 text-label text-fg-tertiary">Validation Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {validationRows.slice(0, 50).map((row, i) => (
                    <tr key={i} className={`hover:bg-surface/30 border-l-4 ${
                      row.status === 'clean' ? 'border-l-success' : 
                      row.status === 'warning' ? 'border-l-warning' : 'border-l-danger'
                    }`}>
                      <td className="px-6 py-4">
                        <p className="text-sm font-medium text-fg-primary">{row.name}</p>
                        <p className="text-xs font-mono text-fg-tertiary">{row.usn}</p>
                      </td>
                      <td className="px-6 py-4 text-sm font-mono text-fg-secondary">{row.date}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${row.present ? 'bg-success' : 'bg-danger'}`} />
                          <span className="text-xs text-fg-tertiary">{row.present ? 'Present' : 'Absent'}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-xs">
                          {row.status === 'clean' ? (
                            <span className="text-fg-tertiary">Valid record</span>
                          ) : (
                            <>
                              <AlertCircle size={14} className={row.status === 'error' ? 'text-danger' : 'text-warning'} />
                              <span className={row.status === 'error' ? 'text-danger' : 'text-warning'}>{row.reason}</span>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {validationRows.length > 50 && (
                <div className="p-4 text-center text-micro text-fg-tertiary bg-surface/20">
                  Showing first 50 of {validationRows.length} rows...
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="card p-20 text-center space-y-8 animate-in zoom-in duration-500">
            <div className="w-20 h-20 bg-success/10 text-success rounded-full flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(16,185,129,0.2)]">
              <CheckCircle2 size={40} />
            </div>
            <div>
              <h2 className="text-display-md text-fg-primary mb-2">Import Successful</h2>
              <p className="text-fg-secondary">
                Processed {results?.importedCount} records across {results?.sessionCount} sessions.
              </p>
            </div>
            <div className="flex justify-center gap-4">
              <button onClick={() => window.location.reload()} className="btn-secondary">Upload Another</button>
              <button onClick={() => window.location.href = '/'} className="btn-primary">View Dashboard</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
